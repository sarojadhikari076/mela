import { describe, expect, it, jest } from '@jest/globals';
import type {
  CategoryView,
  EventView,
  PoolView,
  PromoCodeView,
  TicketTypeView,
} from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { EventSettingsScreen, type EventSettingsScreenProps } from './event-settings-screen';
import { EventSetupRows } from './event-setup-rows';
import { NewEventForm } from './new-event-form';
import { PoolForm } from './pool-form';
import { PromoCodeForm } from './promo-code-form';
import { checkTicket, newTicketValues, type TicketValues } from './ticket-values';
import { TicketsScreen, type TicketsScreenProps } from './tickets-screen';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const pounds = (amountMinor: number) => ({ amountMinor, currency: 'GBP' as const });

const EVENT = {
  id: id(1),
  slug: 'riverside-festival-2027',
  name: 'Riverside Festival 2027',
  status: 'DRAFT',
  eventType: 'FESTIVAL',
  summary: '',
  description: '',
  startsAt: '2027-07-03T11:00:00.000Z',
  endsAt: '2027-07-04T22:00:00.000Z',
  timezone: 'Europe/London',
  venueName: 'Riverside Park',
  venueAddress: '',
  city: 'London',
  currency: 'GBP',
  minimumAge: null,
  refundPolicy: 'UP_TO_7_DAYS',
  refundPolicyDetails: null,
  feeMode: 'PASS_ON',
  isListed: false,
  coverImageUrl: null,
  logoImageUrl: null,
  version: 3,
} as unknown as EventView;

const WEEKEND = {
  id: id(10),
  name: 'Weekend',
  description: null,
  version: 1,
} as unknown as CategoryView;

const PASS = {
  id: id(20),
  categoryId: WEEKEND.id,
  name: 'Weekend Pass',
  kind: 'PAID',
  price: pounds(15_000),
  saleMode: 'STANDALONE',
  salesState: 'ON_SALE',
  status: 'ACTIVE',
  stock: { available: 120, capacity: 500 },
} as TicketTypeView;

const CAMPING = {
  ...PASS,
  id: id(21),
  name: 'Camping',
  kind: 'FREE',
  saleMode: 'ADD_ON',
  salesState: 'SOLD_OUT',
  stock: { available: 0, capacity: 50 },
} as TicketTypeView;

function tickets(change: Partial<TicketsScreenProps> = {}): TicketsScreenProps {
  return {
    categories: [WEEKEND],
    tickets: [PASS, CAMPING],
    feeMode: 'PASS_ON',
    failed: false,
    onRetry: jest.fn(),
    onAddCategory: jest.fn(),
    onStarter: jest.fn(),
    onCategory: jest.fn(),
    onAddTicket: jest.fn(),
    onTicket: jest.fn(),
    menuOf: (ticket) => ({
      title: ticket.name,
      cancel: 'Keep',
      actions: [{ label: 'Edit', icon: 'edit', onPress: jest.fn() }],
    }),
    onMoveTicket: jest.fn(),
    onReorderCategories: jest.fn(),
    ...change,
  };
}

const PROMO_PROPS = { currency: 'GBP' as const, timeZone: 'Europe/London', tickets: [PASS] };

function settings(): EventSettingsScreenProps {
  return {
    event: EVENT,
    canList: false,
    onSave: jest.fn((_input: unknown) => Promise.resolve(null)),
    onPickArtwork: jest.fn(),
    onRemoveArtwork: jest.fn(),
    uploading: null,
  };
}

/** The first of several matches, which the test expects there to be. */
function firstOf<T>(matches: readonly T[]): T {
  const [first] = matches;

  if (first === undefined) {
    throw new Error('Nothing matched');
  }

  return first;
}

describe('setting an event up in Mela Business (M6, decision 1023)', () => {
  it('walks a new event through its three steps and creates it as a draft', async () => {
    const onCreate = jest.fn((_input: unknown) => Promise.resolve(null));

    await renderScreen(
      <NewEventForm canList={false} onCreate={onCreate} timeZone="Europe/London" />,
    );

    expect(screen.getByText('Step 1 of 3')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Event name'), 'Riverside Festival 2027');
    await fireEvent.press(screen.getByText('Next'));
    expect(await screen.findByText('Step 2 of 3')).toBeOnTheScreen();

    // Nothing to sell yet without a start: choosing one brings the end three hours after it.
    await fireEvent.press(screen.getByText('Next'));
    expect(await screen.findByText('Choose when the event starts')).toBeOnTheScreen();
    await fireEvent.press(firstOf(screen.getAllByText('Choose a day and time')));
    // The calendar's sheet opens on a week ahead at six in the evening; Done keeps it (1080).
    await fireEvent.press(screen.getByText('Done'));
    expect(screen.queryByText('Choose a day and time')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Venue'), 'Riverside Park');
    await fireEvent.changeText(screen.getByLabelText('Address'), '1 River Road');
    await fireEvent.changeText(screen.getByLabelText('City'), 'London');
    await fireEvent.press(screen.getByText('Next'));
    expect(await screen.findByText('Step 3 of 3')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Create draft'));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Riverside Festival 2027',
          timezone: 'Europe/London',
          refundPolicy: 'UP_TO_7_DAYS',
          feeMode: 'PASS_ON',
        }),
      );
    });
    // Three steps of fields render slowly under Jest: more than its usual five seconds.
  }, 20_000);

  it('lists each category’s tickets with how each stands, and opens their menus', async () => {
    const props = tickets();

    await renderScreen(<TicketsScreen {...props} />);

    // A state is a word leading the line (1080): on sale, the usual one, says nothing.
    expect(screen.getByText('Weekend Pass')).toBeOnTheScreen();
    expect(screen.getByText('£150.00 · 120 left of 500')).toBeOnTheScreen();
    expect(screen.getByText('Sold out · Free · Add-on · 0 left of 50')).toBeOnTheScreen();
    // Each ticket of a category that has more than one has a grip to drag it into place.
    expect(screen.getByLabelText('Move Weekend Pass')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Camping'));
    expect(props.onTicket).toHaveBeenCalledWith(CAMPING);
    await fireEvent.press(screen.getByLabelText('Weekend: category actions'));
    expect(props.onCategory).toHaveBeenCalledWith(WEEKEND);
    // A ticket is added from its category's heading, by the menu (1082).
    await fireEvent.press(screen.getByLabelText('Add ticket, Weekend'));
    expect(props.onAddTicket).toHaveBeenCalledWith(WEEKEND.id);
  });

  it('offers the dashboard’s starters to an event with no tickets yet', async () => {
    const props = tickets({ categories: [], tickets: [] });

    await renderScreen(<TicketsScreen {...props} />);
    await fireEvent.press(screen.getByText('Festival'));
    expect(props.onStarter).toHaveBeenCalledWith('FESTIVAL');
    await fireEvent.press(screen.getByText('Start from scratch'));
    expect(props.onAddCategory).toHaveBeenCalled();
  });

  it('checks a ticket by the API’s own rules, saying each refusal on its field', () => {
    const paid: TicketValues = {
      ...newTicketValues(WEEKEND.id),
      name: 'Day ticket',
      quantity: '200',
    };
    const blank = checkTicket(paid, { currency: 'GBP', ticket: undefined });

    expect(blank.ok).toBe(false);
    expect(blank.ok ? [] : blank.problems.map(({ field }) => field)).toContain('price');

    const priced = checkTicket({ ...paid, price: '45.50' }, { currency: 'GBP', ticket: undefined });

    expect(priced).toMatchObject({ ok: true, input: { priceMinor: 4550, ownCapacity: 200 } });

    // A standalone ticket sells alone, whatever an earlier add-on choice left behind.
    const alone = checkTicket(
      { ...paid, kind: 'FREE', parentIds: [PASS.id], maxPerParent: '2' },
      { currency: 'GBP', ticket: undefined },
    );

    expect(alone).toMatchObject({
      ok: true,
      input: { priceMinor: 0, parentIds: [], maxPerParent: null },
    });

    // A day pass's entry window, which must end after it opens.
    const day = { validFrom: '2027-07-03T08:00:00.000Z', validUntil: '2027-07-03T22:00:00.000Z' };
    const backwards = checkTicket(
      { ...paid, price: '45', validFrom: day.validUntil, validUntil: day.validFrom },
      { currency: 'GBP', ticket: undefined },
    );

    expect(backwards.ok ? [] : backwards.problems.map(({ field }) => field)).toEqual([
      'validUntil',
    ]);
    expect(
      checkTicket({ ...paid, price: '45', ...day }, { currency: 'GBP', ticket: undefined }),
    ).toMatchObject({ ok: true, input: day });
  });
});

describe('an event’s pools, codes and settings in Mela Business (decision 1023)', () => {
  it('won’t take a pool below what it has sold and held', async () => {
    const onSave = jest.fn((_input: unknown) => Promise.resolve(null));
    const pool = {
      id: id(30),
      name: 'Camping',
      capacity: 100,
      sold: 40,
      held: 5,
      allocated: 0,
      version: 2,
    } as PoolView;

    await renderScreen(<PoolForm onSave={onSave} pool={pool} />);
    await fireEvent.changeText(screen.getByLabelText('Capacity'), '30');
    await fireEvent.press(screen.getByText('Save changes'));

    expect(await screen.findByText(/go below the 45 already sold or held/)).toBeOnTheScreen();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('sends a percentage off in basis points', async () => {
    const onSave = jest.fn((_input: unknown) => Promise.resolve(null));

    await renderScreen(<PromoCodeForm {...PROMO_PROPS} code={undefined} onSave={onSave} />);
    await fireEvent.changeText(screen.getByLabelText('Code'), 'EARLY25');
    // The kind's choice and the field share the words: the field is the last.
    await fireEvent.changeText(firstOf(screen.getAllByLabelText('Percentage off').reverse()), '25');
    await fireEvent.press(screen.getByText('Add promo code'));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'EARLY25', discountType: 'PERCENT', value: 2500 }),
      );
    });
  });

  it('locks a used code’s name and discount, and says why', async () => {
    const used = {
      id: id(40),
      code: 'EARLY25',
      discountType: 'PERCENT',
      value: 2500,
      ticketTypeIds: [],
      startsAt: null,
      endsAt: null,
      maxUses: 100,
      maxPerCustomer: null,
      isActive: true,
      used: 12,
    } as unknown as PromoCodeView;

    await renderScreen(
      <PromoCodeForm {...PROMO_PROPS} code={used} onSave={() => Promise.resolve(null)} />,
    );
    expect(screen.getByText(/This code has been used/)).toBeOnTheScreen();
  });

  it('saves settings only once something changed, and chooses an image', async () => {
    const props = settings();

    await renderScreen(<EventSettingsScreen {...props} />);
    expect(screen.getByText('Save changes')).toBeDisabled();
    await fireEvent.press(firstOf(screen.getAllByText('Choose an image')));
    expect(props.onPickArtwork).toHaveBeenCalledWith('EVENT_COVER');
  });

  it('says a cancelled event’s settings can’t change', async () => {
    await renderScreen(
      <EventSettingsScreen {...settings()} event={{ ...EVENT, status: 'CANCELLED' }} />,
    );
    expect(
      screen.getByText('This event can’t be changed: it’s cancelled or archived.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Save changes')).toBeNull();
  });

  it('opens each setup page from the event, and its public page', async () => {
    const onPlace = jest.fn();

    await renderScreen(<EventSetupRows onPlace={onPlace} places={['tickets', 'preview']} />);
    expect(screen.queryByText('Promo codes')).toBeNull();
    await fireEvent.press(screen.getByText('Tickets'));
    await fireEvent.press(screen.getByText('See the event page'));
    expect(onPlace.mock.calls).toEqual([['tickets'], ['preview']]);
  });
});
