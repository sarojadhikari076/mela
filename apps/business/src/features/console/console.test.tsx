import { describe, expect, it, jest } from '@jest/globals';
import type { PlatformOverview } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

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

  it('opens what needs someone only where the app has its page', () => {
    expect(attentionHref('DISCOVERY_PENDING')).toBe('/console-events');
    expect(attentionHref('WORKER_STOPPED')).toBeNull();
  });

  it('keeps the sidebar’s sections in order, leaving out one with nothing built', () => {
    const groups = consoleGroups();

    expect(groups.map(({ title }) => title)).toEqual(['Review', 'Money']);
    expect(groups[1]?.pages.map(({ id }) => id)).toEqual(['payouts', 'refunds']);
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
