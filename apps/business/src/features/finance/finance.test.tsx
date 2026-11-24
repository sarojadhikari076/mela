import { describe, expect, it, jest } from '@jest/globals';
import type {
  BankPayout,
  EntertainmentTaxReport,
  LedgerBalance,
  LedgerEntry,
  SalesSummary,
} from '@mela/contracts';
import { addDays, formatMoney } from '@mela/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { BankPayouts, type BankPayoutsProps } from './bank-payouts';
import { FinanceScreen, type FinanceScreenProps } from './finance-screen';
import { PayoutForm, type PayoutFormProps } from './payout-form';
import { StatementScreen } from './statement-screen';
import { recentTaxPeriods } from './tax-periods';
import { TaxScreen, type TaxScreenProps } from './tax-screen';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const rupees = (amountMinor: number) => ({ amountMinor, currency: 'NPR' as const });

const SALES: SalesSummary = {
  currency: 'NPR',
  currencies: ['NPR'],
  orderCount: 100,
  itemCount: 246,
  gross: rupees(61_741_000),
  organiserReceives: rupees(58_800_000),
  byTicket: [],
};

const BALANCE: LedgerBalance = {
  currency: 'NPR',
  balance: rupees(5_000_000),
  available: rupees(3_000_000),
  held: rupees(2_000_000),
  nextReleaseAt: '2026-12-01T00:00:00.000Z',
  collected: rupees(9_000_000),
  boxOfficeFeesOwed: rupees(60_000),
};

function finance(change: Partial<FinanceScreenProps> = {}): FinanceScreenProps {
  return {
    header: null,
    sales: SALES,
    balance: BALANCE,
    hold: { basis: 'EVENT_END', days: 7 },
    bank: null,
    currencies: ['NPR'],
    currency: 'NPR',
    onCurrency: jest.fn(),
    showsTax: true,
    timeZone: 'Asia/Kathmandu',
    failed: false,
    onRetry: jest.fn(),
    isRefreshing: false,
    onRefresh: jest.fn(),
    onStatement: jest.fn(),
    onTax: jest.fn(),
    ...change,
  };
}

describe('an organiser’s money in Mela Business (M5)', () => {
  it('shows what buyers paid, what the organisation receives, and Mela’s fees', async () => {
    await renderScreen(<FinanceScreen {...finance({ balance: undefined })} />);

    expect(screen.getByText(formatMoney(rupees(61_741_000)))).toBeTruthy();
    expect(screen.getByText(formatMoney(rupees(58_800_000)))).toBeTruthy();
    expect(screen.getByText(formatMoney(rupees(2_941_000)))).toBeTruthy();
    expect(screen.queryByText('Statement')).toBeNull();
  });

  it('shows what’s available and held, and opens the statement and the tax', async () => {
    const props = finance();

    await renderScreen(<FinanceScreen {...props} />);

    expect(screen.getByText(formatMoney(rupees(3_000_000)))).toBeTruthy();
    expect(screen.getByText('Held 7 days after the event, for refunds.')).toBeTruthy();

    await fireEvent.press(screen.getByText('Statement'));
    await fireEvent.press(screen.getByText('Entertainment tax'));

    expect(props.onStatement).toHaveBeenCalled();
    expect(props.onTax).toHaveBeenCalled();
  });
});

const PAYOUT: BankPayout = {
  id: id(1),
  status: 'REQUESTED',
  amount: rupees(1_000_000),
  bankName: 'Nabil Bank',
  accountNumberLast4: '4321',
  requestedAt: '2026-11-20T06:00:00.000Z',
  requestedByName: 'Admin',
  approvedAt: null,
  sentAt: null,
  paidAt: null,
  bankReference: null,
  failureReason: null,
};

function bank(change: Partial<BankPayoutsProps> = {}): BankPayoutsProps {
  return {
    payouts: [
      PAYOUT,
      { ...PAYOUT, id: id(2), status: 'PAID', amount: rupees(2_000_000), bankReference: 'NB-778' },
    ],
    blocked: null,
    canTakeBack: true,
    timeZone: 'Asia/Kathmandu',
    onAsk: jest.fn(),
    onTakeBack: jest.fn(),
    ...change,
  };
}

const PAYOUT_KEY = '019a0000-0000-4000-8000-0000000000bb';

describe('payouts to the bank', () => {
  it('lists each payout with where it is, and takes back one still waiting', async () => {
    const props = bank();

    await renderScreen(<BankPayouts {...props} />);

    // Where each payout is leads its second line, in its colour.
    expect(screen.getByText(/^Asked for · /)).toBeTruthy();
    expect(screen.getByText(/^Paid · /)).toBeTruthy();

    await fireEvent.press(screen.getByText(formatMoney(rupees(1_000_000))));
    await fireEvent.press(screen.getByText('Ask for a payout'));

    expect(props.onTakeBack).toHaveBeenCalledWith(PAYOUT);
    expect(props.onAsk).toHaveBeenCalled();
  });

  it('says why a payout can’t be asked for', async () => {
    await renderScreen(<BankPayouts {...bank({ blocked: 'needsCheck', canTakeBack: false })} />);

    expect(screen.queryByText('Ask for a payout')).toBeNull();
    expect(
      screen.getByText('Mela pays out once it has checked your identity and bank account.'),
    ).toBeTruthy();
  });

  it('asks for no more than is available', async () => {
    const onAsk = jest.fn<PayoutFormProps['onAsk']>(() => Promise.resolve(null));

    await renderScreen(
      <PayoutForm
        accountNumberLast4="4321"
        available={rupees(3_000_000)}
        bankName="Nabil Bank"
        makeKey={() => PAYOUT_KEY}
        onAsk={onAsk}
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Amount'), '40000');
    expect(screen.getByText(`Ask for ${formatMoney(rupees(0))}`)).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Amount'), '10000');
    await fireEvent.press(screen.getByText(`Ask for ${formatMoney(rupees(1_000_000))}`));

    await waitFor(() => {
      expect(onAsk).toHaveBeenCalledWith({
        clientKey: PAYOUT_KEY,
        currency: 'NPR',
        amountMinor: 1_000_000,
      });
    });
  });
});

describe('asking for a payout twice (decision 1057)', () => {
  it('sends the same key for the same amount and a new one for an edited amount', async () => {
    let made = 0;
    const onAsk = jest
      .fn<PayoutFormProps['onAsk']>()
      .mockResolvedValueOnce('We couldn’t reach the server. Nothing has changed.')
      .mockResolvedValueOnce('We couldn’t reach the server. Nothing has changed.')
      .mockResolvedValueOnce(null);

    await renderScreen(
      <PayoutForm
        accountNumberLast4="4321"
        available={rupees(3_000_000)}
        bankName="Nabil Bank"
        makeKey={() => {
          made += 1;

          return `payout-key-${String(made)}`;
        }}
        onAsk={onAsk}
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Amount'), '10000');
    await fireEvent.press(screen.getByText(`Ask for ${formatMoney(rupees(1_000_000))}`));
    await waitFor(() => {
      expect(onAsk).toHaveBeenCalledTimes(1);
    });
    // A retry after a lost answer asks the same.
    await fireEvent.press(screen.getByText(`Ask for ${formatMoney(rupees(1_000_000))}`));
    await waitFor(() => {
      expect(onAsk).toHaveBeenCalledTimes(2);
    });
    await fireEvent.changeText(screen.getByLabelText('Amount'), '12000');
    await fireEvent.press(screen.getByText(`Ask for ${formatMoney(rupees(1_200_000))}`));
    await waitFor(() => {
      expect(onAsk).toHaveBeenCalledTimes(3);
    });

    expect(onAsk.mock.calls.map(([request]) => [request.clientKey, request.amountMinor])).toEqual([
      ['payout-key-1', 1_000_000],
      ['payout-key-1', 1_000_000],
      ['payout-key-2', 1_200_000],
    ]);
  });
});

const REPORT: EntertainmentTaxReport = {
  currency: 'NPR',
  rateBp: 500,
  lines: [
    {
      event: { id: id(5), name: 'Dhun Nights: Kathmandu', startsAt: '2026-11-07T12:15:00.000Z' },
      tickets: 120,
      admissions: rupees(30_000_000),
      tax: rupees(1_500_000),
    },
  ],
  total: { tickets: 120, admissions: rupees(30_000_000), tax: rupees(1_500_000) },
};

describe('entertainment tax', () => {
  it('covers Nepali months up to today, the current one ending today', () => {
    const [current, last] = recentTaxPeriods('2026-11-21', 2);

    expect(current?.to).toBe('2026-11-21');
    expect(last?.to).toBe(addDays(current?.from ?? '', -1));
  });

  it('shows the tax due by event, and shares the report', async () => {
    const props: TaxScreenProps = {
      periods: recentTaxPeriods('2026-11-21', 4),
      period: recentTaxPeriods('2026-11-21', 1)[0]?.key ?? '',
      onPeriod: jest.fn(),
      rate: '',
      onRate: jest.fn(),
      isRateValid: true,
      report: REPORT,
      failed: false,
      onRetry: jest.fn(),
      isSharing: false,
      onShare: jest.fn(),
      isRefreshing: false,
      onRefresh: jest.fn(),
    };

    await renderScreen(<TaxScreen {...props} />);

    expect(screen.getAllByText(formatMoney(rupees(1_500_000)))).toHaveLength(2);
    expect(screen.getByText('Dhun Nights: Kathmandu')).toBeTruthy();

    await fireEvent.press(screen.getByText('Share the report (CSV)'));
    expect(props.onShare).toHaveBeenCalled();
  });
});

describe('the statement’s lines (decision 1082)', () => {
  it('counts the entries, and opens the order behind a sale from its long press', async () => {
    const onOpenOrder = jest.fn();
    const entry = (n: number, order: { id: string; code: string } | null): LedgerEntry => ({
      id: id(n),
      kind: 'SALE_PROCEEDS',
      amount: rupees(100_000),
      occurredAt: '2026-11-20T10:00:00.000Z',
      availableAt: null,
      order,
      event: null,
      memo: '',
    });

    await renderScreen(
      <StatementScreen
        currencies={['NPR']}
        currency="NPR"
        entries={[entry(1, { id: id(9), code: 'ML-SALE1' }), entry(2, null)]}
        failed={false}
        hasMore={false}
        isRefreshing={false}
        isSharing={false}
        now={0}
        onCurrency={jest.fn()}
        onMore={jest.fn()}
        onOpenOrder={onOpenOrder}
        onRefresh={jest.fn()}
        onRetry={jest.fn()}
        onShareDoorFees={jest.fn()}
        onShareStatement={jest.fn()}
        timeZone="Asia/Kathmandu"
        total={{ total: 10_000, isTotalCapped: true }}
      />,
    );

    expect(screen.getByText('10,000+ entries')).toBeTruthy();
    // A line that isn't pressed has no label of its own: the row is the text's nearest parent with actions.
    let row = screen.getByText(/ML-SALE1/).parent;

    while (row && row.props.accessibilityActions === undefined) {
      row = row.parent;
    }

    expect(row).toBeTruthy();
    if (!row) {
      return;
    }

    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'Open order' } });
    expect(onOpenOrder).toHaveBeenCalledWith(id(9));
  });
});
