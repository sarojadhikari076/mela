import { describe, expect, it, jest } from '@jest/globals';
import type { VenueSetup } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { HallForm, type HallFormProps } from './hall-form';
import { ShiftForm, type ShiftFormProps } from './shift-form';
import { VenueSetupScreen, type VenueSetupScreenProps } from './venue-setup-screen';

const MORNING = {
  id: '019a0000-0000-7000-8000-0000000000c1',
  name: 'Morning',
  startMinute: 600,
  endMinute: 900,
};
const LATE = {
  id: '019a0000-0000-7000-8000-0000000000c2',
  name: 'Late',
  startMinute: 1080,
  endMinute: 1500,
};
const HALL_A = {
  id: '019a0000-0000-7000-8000-0000000000d1',
  name: 'Hall A',
  seatedCapacity: 300,
  floatingCapacity: 450,
  partIds: [],
  rents: [{ shiftId: MORNING.id, amountMinor: 8_000_000 }],
};
const HALL_B = { ...HALL_A, id: '019a0000-0000-7000-8000-0000000000d2', name: 'Hall B', rents: [] };

const SETUP: VenueSetup = {
  currency: 'NPR',
  halls: [HALL_A, HALL_B],
  shifts: [MORNING, LATE],
  packages: [
    {
      id: '019a0000-0000-7000-8000-0000000000e1',
      name: 'Standard',
      pricePerPlateMinor: 195_000,
      minimumPlates: 250,
      includesHall: true,
      menu: ['Jeera rice', 'Paneer'],
    },
  ],
  addOns: [
    {
      id: '019a0000-0000-7000-8000-0000000000f1',
      name: 'Stage',
      priceMinor: 3_500_000,
      per: 'BOOKING',
    },
  ],
  peakPrices: [
    {
      id: '019a0000-0000-7000-8000-0000000000a9',
      name: 'Saait dates',
      appliesTo: 'SAAIT_DATES',
      months: [],
      upliftBp: 2500,
      minimumPlates: 300,
    },
  ],
  terms: {
    advanceBp: 3000,
    balanceDueDays: 7,
    holdDays: 3,
    guaranteeDays: 3,
    cancellation: [{ daysBefore: 30, keepBp: 1000 }],
    notes: '',
  },
};

const EMPTY: VenueSetup = {
  ...SETUP,
  halls: [],
  shifts: [],
  packages: [],
  addOns: [],
  peakPrices: [],
  terms: null,
};

async function openVenue(overrides: Partial<VenueSetupScreenProps> = {}) {
  const props: VenueSetupScreenProps = {
    setup: SETUP,
    failed: false,
    onRetry: jest.fn(),
    canEdit: true,
    onOpen: jest.fn(),
    onRemove: jest.fn(),
    onOpenTerms: jest.fn(),
    onAddUsualShifts: jest.fn(),
    ...overrides,
  };

  await renderScreen(<VenueSetupScreen {...props} />);

  return props;
}

describe('Settings › Halls and prices', () => {
  it('says what each hall, shift, package, add-on, peak price and the terms are', async () => {
    await openVenue();

    expect(screen.getByText('300 seated · 450 standing · Morning Rs 80,000')).toBeTruthy();
    expect(screen.getByText('18:00 to 01:00 the next day')).toBeTruthy();
    expect(
      screen.getByText('Rs 1,950 a plate · at least 250 plates · hall included · 2 dishes'),
    ).toBeTruthy();
    expect(screen.getByText('Rs 35,000 a booking')).toBeTruthy();
    expect(screen.getByText('25% more on saait dates · at least 300 plates')).toBeTruthy();
    expect(
      screen.getByText('30% advance · balance 7 days before · a hold lasts 3 days'),
    ).toBeTruthy();
    expect(screen.getByText('30 days or more: 10%')).toBeTruthy();
  });

  it('changes or removes a thing from its row’s long-press actions', async () => {
    const { onOpen, onRemove } = await openVenue();
    const row = screen.getByRole('button', { name: /Hall B/ });
    const names = (row.props.accessibilityActions as { name: string }[]).map(({ name }) => name);

    expect(names).toEqual(['Change', 'Remove']);
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'Change' } });
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'Remove' } });

    expect(onOpen).toHaveBeenCalledWith('hall', HALL_B.id);
    expect(onRemove).toHaveBeenCalledWith(
      'hall',
      expect.objectContaining({ id: HALL_B.id, name: 'Hall B' }),
      expect.stringContaining('price card'),
    );
  });

  it('opens a thing to change it, a new one from its section, and the terms', async () => {
    const { onOpen, onOpenTerms } = await openVenue();

    await fireEvent.press(screen.getByText('Hall B'));
    await fireEvent.press(screen.getByText('Add an add-on'));
    await fireEvent.press(screen.getByText('Payments and dates'));

    expect(onOpen).toHaveBeenCalledWith('hall', HALL_B.id);
    expect(onOpen).toHaveBeenCalledWith('addOn');
    expect(onOpenTerms).toHaveBeenCalled();
  });

  it('lets a role that can’t change it read it, with no way to add or open anything', async () => {
    const { onOpen } = await openVenue({ canEdit: false });

    await fireEvent.press(screen.getByText('Hall A'));

    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.queryByText('Add hall')).toBeNull();
    expect(
      screen.getByText(
        'Your halls, shifts, price card and booking terms. The owner and admins change them.',
      ),
    ).toBeTruthy();
  });

  it('starts a new venue with its steps, empty parts and the usual shifts in one press', async () => {
    const { onAddUsualShifts } = await openVenue({ setup: EMPTY });

    await fireEvent.press(screen.getByText('Add Morning, Whole day and Evening'));

    expect(screen.getByText('Set up your venue · 0 of 3')).toBeTruthy();
    expect(screen.getByText('No halls yet')).toBeTruthy();
    expect(screen.getByText('Suggested terms, not saved yet')).toBeTruthy();
    expect(onAddUsualShifts).toHaveBeenCalled();
  });

  it('offers to read it again when it couldn’t load', async () => {
    const { onRetry } = await openVenue({ setup: undefined, failed: true });

    await fireEvent.press(screen.getByText('Try again'));

    expect(onRetry).toHaveBeenCalled();
  });
});

describe('a hall', () => {
  it('sends its capacity and a rent in minor units for each shift that has one', async () => {
    const onSave = jest.fn<HallFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(
      <HallForm
        currency="NPR"
        hall={undefined}
        halls={[HALL_A, HALL_B]}
        onSave={onSave}
        shifts={[MORNING, LATE]}
      />,
    );
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Garden');
    await fireEvent.changeText(screen.getByLabelText('Seated'), '200');
    await fireEvent.changeText(screen.getByLabelText('Standing'), '350');
    await fireEvent.changeText(screen.getByLabelText('Late'), '65000.50');
    await fireEvent.press(screen.getByText('Add hall'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        name: 'Garden',
        seatedCapacity: 200,
        floatingCapacity: 350,
        partIds: [],
        rents: [{ shiftId: LATE.id, amountMinor: 6_500_050 }],
      });
    });
  });

  it('won’t combine one hall alone', async () => {
    const onSave = jest.fn<HallFormProps['onSave']>(() => Promise.resolve(null));
    const third = { ...HALL_B, id: '019a0000-0000-7000-8000-0000000000d3', name: 'Hall C' };

    await renderScreen(
      <HallForm
        currency="NPR"
        hall={third}
        halls={[HALL_A, HALL_B, third]}
        onSave={onSave}
        shifts={[]}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Joins these halls, None'));
    await fireEvent.press(await screen.findByText('Hall A'));
    await fireEvent.press(screen.getByText('Done'));
    await fireEvent.press(screen.getByText('Save hall'));

    expect(await screen.findByText('Choose two halls or more, or none')).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('a shift', () => {
  it('runs past midnight when it ends before it starts, and has nothing to remove yet', async () => {
    const onSave = jest.fn<ShiftFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<ShiftForm onSave={onSave} shift={undefined} />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Night');
    await fireEvent(screen.getByLabelText('Starts'), 'valueChange', {}, new Date(18 * 3_600_000));
    await fireEvent(screen.getByLabelText('Ends'), 'valueChange', {}, new Date(3_600_000));
    await fireEvent.press(screen.getByText('Add shift'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ name: 'Night', startMinute: 1080, endMinute: 1500 });
    });
    expect(screen.queryByText('Remove')).toBeNull();
  });

  it('says why the API refused a change, and removes one that exists', async () => {
    const onSave = jest.fn<ShiftFormProps['onSave']>(() =>
      Promise.resolve('A shift by that name exists'),
    );
    const onRemove = jest.fn();

    await renderScreen(<ShiftForm onRemove={onRemove} onSave={onSave} shift={LATE} />);
    await fireEvent.press(screen.getByText('Save shift'));
    await fireEvent.press(screen.getByText('Remove'));

    expect(await screen.findByText('A shift by that name exists')).toBeTruthy();
    expect(onSave).toHaveBeenCalledWith({ name: 'Late', startMinute: 1080, endMinute: 1500 });
    expect(onRemove).toHaveBeenCalled();
  });
});
