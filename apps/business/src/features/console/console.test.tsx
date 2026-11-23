import { describe, expect, it, jest } from '@jest/globals';
import type {
  PlatformComplaintDetail,
  PlatformOverview,
  StaffOrganizerCheck,
} from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { CheckPage } from './check-page';
import { ComplaintPage } from './complaint-page';
import { ACTIONS } from './console-actions';
import { ConsoleHome } from './console-home';
import { attentionHref, consoleGroups } from './console-pages';
import { ReasonForm } from './reason-form';

const money = (amountMinor: number) => ({ amountMinor, currency: 'GBP' as const });
const totals = (gross: number, fee: number, orders: number) => ({
  gross: money(gross),
  platformFee: money(fee),
  orders,
});

const OVERVIEW = {
  currency: 'GBP',
  currencies: ['GBP', 'NPR'],
  counts: {
    organizations: 7,
    activeOrganizations: 3,
    suspendedOrganizations: 0,
    users: 40,
    newUsers: 4,
    publishedEvents: 9,
    upcomingEvents: 6,
    ticketsIssued: 500,
  },
  last30Days: totals(5_579_050, 98_550, 182),
  previous30Days: totals(3_099_000, 55_000, 105),
  allTime: totals(9_000_000, 160_000, 300),
  trend: [],
  attention: [
    { kind: 'DISCOVERY_PENDING', count: 3 },
    { kind: 'WORKER_STOPPED', count: 1 },
  ],
  topOrganizations: [],
} satisfies PlatformOverview;

const ORGANISATION = {
  id: '0f5c8a2e-6c4b-4f1e-9a3d-2b7c1e4d5f60',
  name: 'Dhun Live',
  slug: 'dhun-live',
};

const CHECK = {
  organization: ORGANISATION,
  status: 'SUBMITTED',
  kind: 'INDIVIDUAL',
  legalName: 'Pemba Lama',
  panNumber: '301234567',
  registrationNumber: '',
  address: 'Jhamsikhel Road, Lalitpur 3',
  phone: '+9779812345678',
  bankName: 'Nabil Bank',
  bankBranch: 'Pulchowk',
  accountName: 'Pemba Lama',
  accountNumberLast4: '7890',
  documents: [],
  missing: [],
  reviewNote: '',
  submittedAt: '2026-11-18T09:00:00.000Z',
  reviewedAt: null,
  approvedAt: null,
  canBePaid: false,
  version: 2,
} satisfies StaffOrganizerCheck;

const COMPLAINT = {
  id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  reference: 'CMP-R3WD8H',
  name: 'Daniel Price',
  email: 'daniel.price@example.com',
  phone: '',
  category: 'PAYMENT',
  status: 'OPEN',
  orderCode: null,
  organizationName: null,
  assigneeName: null,
  assigneeId: null,
  dueAt: '2026-11-16T09:00:00.000Z',
  isOverdue: true,
  createdAt: '2026-11-01T09:00:00.000Z',
  resolvedAt: null,
  message: 'My card shows two payments.',
  language: 'en',
  replies: [
    {
      id: '2a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
      authorName: 'Sam Support',
      body: 'We have asked Stripe to confirm.',
      createdAt: '2026-11-04T09:00:00.000Z',
    },
  ],
} satisfies PlatformComplaintDetail;

describe('Mela’s console in Mela Business (decision 1029)', () => {
  it('leads with the last 30 days, then what needs someone, then its pages', async () => {
    const onOpen = jest.fn();

    await renderScreen(
      <ConsoleHome
        failed={false}
        onCurrency={jest.fn()}
        onOpen={onOpen}
        onRetry={jest.fn()}
        overview={OVERVIEW}
      />,
    );

    expect(screen.getByText('£55,790.50')).toBeTruthy();
    expect(screen.getByText('182')).toBeTruthy();
    expect(screen.getByText('NPR')).toBeTruthy();

    await fireEvent.press(screen.getByText('3 events wait for review before listing'));
    expect(onOpen).toHaveBeenCalledWith('/console-events');

    await fireEvent.press(screen.getByText('Refunds to send'));
    expect(onOpen).toHaveBeenCalledWith('/console-refunds');
  });

  it('opens where each thing that needs someone is dealt with', () => {
    expect(attentionHref('DISCOVERY_PENDING')).toBe('/console-events');
    expect(attentionHref('WORKER_STOPPED')).toBe('/console-system');
  });

  it('keeps the sidebar’s sections and pages in order', () => {
    const groups = consoleGroups();

    expect(groups.map(({ title }) => title)).toEqual(['Review', 'Money', 'Directory', 'Platform']);
    expect(groups[0]?.pages.map(({ id }) => id)).toEqual([
      'events',
      'discovery',
      'checks',
      'complaints',
    ]);
    expect(groups[1]?.pages.map(({ id }) => id)).toEqual([
      'payouts',
      'refunds',
      'doorFees',
      'orders',
    ]);
  });

  it('asks a reason by the API’s rule before a listing is declined', async () => {
    const copy = ACTIONS.unlist;
    const onSend = jest.fn((_reason: string) => Promise.resolve(null));

    if (copy.reason === undefined) {
      throw new Error('Declining a listing asks why');
    }

    await renderScreen(<ReasonForm copy={{ ...copy, reason: copy.reason }} onSend={onSend} />);

    await fireEvent.press(screen.getByText('Don’t list'));
    expect(await screen.findByText('Say why, in at least 10 characters')).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Why'), 'Duplicate of another listing');
    await fireEvent.press(screen.getByText('Don’t list'));
    await waitFor(() => {
      expect(onSend).toHaveBeenCalledWith('Duplicate of another listing');
    });
  });

  it('takes a bank’s reference as given, and a plain yes for approving', () => {
    expect(ACTIONS.payoutPaid.reason?.isReference).toBe(true);
    expect(ACTIONS.payoutPaid.reason?.rule.safeParse('AB').success).toBe(false);
    expect(ACTIONS.payoutPaid.reason?.rule.safeParse('NBL-2026-0042').success).toBe(true);
    expect(ACTIONS.payoutApprove.reason).toBeUndefined();
    expect(ACTIONS.takeDown.isDestructive).toBe(true);
  });
});

describe('the console’s checks and complaints in Mela Business (decision 1030)', () => {
  it('decides a waiting check only for an admin, and opens the number after a yes', async () => {
    const onDecide = jest.fn();
    const onReveal = jest.fn();
    const page = {
      check: CHECK,
      accountNumber: null,
      onReveal,
      onDocument: jest.fn(),
      onDecide,
    };

    await renderScreen(<CheckPage {...page} isAdmin={false} />);
    expect(screen.queryByText('Approve')).toBeNull();
    expect(screen.getByText('••••7890')).toBeTruthy();

    await renderScreen(<CheckPage {...page} isAdmin />);
    await fireEvent.press(screen.getByText('Ask for changes'));
    expect(onDecide).toHaveBeenCalledWith('checkChanges');
    await fireEvent.press(screen.getByText('Account number'));
    expect(onReveal).toHaveBeenCalled();
    expect(screen.getByText('+977 981-2345678')).toBeTruthy();
  });

  it('shows the whole conversation, and won’t send an empty reply', async () => {
    const onReply = jest.fn((_body: string) => Promise.resolve(null));

    await renderScreen(
      <ComplaintPage
        complaint={COMPLAINT}
        isMine={false}
        onAssign={jest.fn()}
        onReply={onReply}
        onResolve={jest.fn()}
      />,
    );

    expect(screen.getByText('My card shows two payments.')).toBeTruthy();
    expect(screen.getByText('We have asked Stripe to confirm.')).toBeTruthy();
    expect(screen.getByText('Take it')).toBeTruthy();

    await fireEvent.press(screen.getByText('Send reply'));
    expect(await screen.findByText('Write the reply')).toBeTruthy();
    expect(onReply).not.toHaveBeenCalled();
  });
});
