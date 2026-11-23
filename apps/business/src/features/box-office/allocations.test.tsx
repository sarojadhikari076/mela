import { describe, expect, it, jest } from '@jest/globals';
import type { AllocationView, BoxOfficeReport } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import { AllocationForm, type AllocationFormProps } from './allocation-form';
import { AllocationsScreen, type AllocationsScreenProps } from './allocations-screen';
import { bySeller, changesOf } from './holdings';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const rupees = (amountMinor: number) => ({ amountMinor, currency: 'NPR' as const });

const TICKETS = [
  { id: id(11), name: 'General', available: 80 },
  { id: id(12), name: 'VIP', available: 5 },
];

const HELD: AllocationView[] = [
  {
    id: id(31),
    userId: 'seller-user',
    sellerName: 'Thamel Outlet',
    sellerEmail: 'seller@mela.com',
    ticketTypeId: id(11),
    ticketName: 'General',
    quantity: 20,
    sold: 6,
    left: 14,
    updatedAt: '2026-11-20T10:00:00.000Z',
  },
];

const CANDIDATES = [
  {
    userId: 'seller-user',
    name: 'Thamel Outlet',
    email: 'seller@mela.com',
    role: 'seller' as const,
  },
  { userId: 'door-user', name: 'Asha Door', email: 'door@mela.com', role: 'door_staff' as const },
];

const REPORT: BoxOfficeReport = {
  sellers: [
    {
      userId: 'seller-user',
      name: 'Thamel Outlet',
      orders: 4,
      tickets: 6,
      cash: rupees(300_000),
      qr: rupees(150_000),
      card: rupees(0),
      total: rupees(450_000),
      feeOwed: rupees(13_500),
    },
  ],
  total: rupees(450_000),
  feeOwed: rupees(13_500),
};

describe('what sellers hold at an event', () => {
  it('groups each seller’s tickets, and sends only the numbers that changed', () => {
    expect(bySeller(HELD)).toEqual([
      { userId: 'seller-user', name: 'Thamel Outlet', email: 'seller@mela.com', items: HELD },
    ]);
    expect(changesOf(TICKETS, HELD, { [id(11)]: 20, [id(12)]: 3 })).toEqual([
      { ticketTypeId: id(12), quantity: 3 },
    ]);
  });
});

describe('an event’s box office in Mela Business (M5)', () => {
  it('shows what each seller holds and has taken, and opens a seller to change', async () => {
    const props: AllocationsScreenProps = {
      holdings: bySeller(HELD),
      canAllocate: true,
      report: REPORT,
      failed: false,
      onRetry: jest.fn(),
      isRefreshing: false,
      onRefresh: jest.fn(),
      onAdd: jest.fn(),
      onSeller: jest.fn(),
    };

    await renderScreen(<AllocationsScreen {...props} />);

    expect(screen.getByText('General: 6 of 20 sold · 14 left')).toBeTruthy();
    expect(screen.getAllByText(formatMoney(rupees(450_000)))).toHaveLength(2);
    expect(screen.getByText(formatMoney(rupees(13_500)))).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Change what is set aside for Thamel Outlet'));
    expect(props.onSeller).toHaveBeenCalledWith(expect.objectContaining({ userId: 'seller-user' }));
  });

  it('shows only the takings to a role that can’t set tickets aside', async () => {
    await renderScreen(
      <AllocationsScreen
        canAllocate={false}
        failed={false}
        holdings={undefined}
        isRefreshing={false}
        onAdd={jest.fn()}
        onRefresh={jest.fn()}
        onRetry={jest.fn()}
        onSeller={jest.fn()}
        report={REPORT}
      />,
    );

    expect(screen.queryByText('Set tickets aside')).toBeNull();
    expect(screen.getByText('Takings')).toBeTruthy();
  });
});

describe('a seller’s sheet', () => {
  it('fills in what the seller holds, and saves only what changed', async () => {
    const onSave = jest.fn<AllocationFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(
      <AllocationForm
        allocations={HELD}
        candidates={CANDIDATES}
        onSave={onSave}
        seller={{ userId: 'seller-user', name: 'Thamel Outlet' }}
        tickets={TICKETS}
      />,
    );

    expect(screen.getByLabelText('General').props.value).toBe('20');

    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('Nothing has changed.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('VIP'), 'two');
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('Enter a whole number')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('VIP'), '2');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        userId: 'seller-user',
        items: [{ ticketTypeId: id(12), quantity: 2 }],
      });
    });
  });

  it('asks who sells them first, and fills in what they already hold', async () => {
    await renderScreen(
      <AllocationForm
        allocations={HELD}
        candidates={CANDIDATES}
        onSave={jest.fn(() => Promise.resolve(null))}
        seller={null}
        tickets={TICKETS}
      />,
    );

    expect(screen.queryByLabelText('General')).toBeNull();

    await pick('Seller', 'Thamel Outlet');
    expect(screen.getByLabelText('General').props.value).toBe('20');
  });
});
