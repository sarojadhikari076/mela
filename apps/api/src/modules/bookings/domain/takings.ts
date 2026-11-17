import { PAYMENT_METHODS, type PaymentMethod, type PaymentStatus } from '@mela/contracts';

/**
 * A venue's takings by cashier (decision 724), over whatever payments the caller chose, such as a
 * day's or a function's: what each confirmed, by method, to count against the till and the
 * venue's account; what they recorded and haven't yet seen arrive; and what was voided. Pure, so
 * the page, a CSV and a test all add up the same way.
 */
export type TakenPayment = {
  cashierId: string;
  cashierName: string;
  method: PaymentMethod;
  amountMinor: number;
  status: PaymentStatus;
};

export type Takings = {
  byMethod: Record<PaymentMethod, number>;
  confirmedMinor: number;
  confirmedCount: number;
  /** Recorded, and not yet seen arrive, so not yet the venue's. */
  waitingMinor: number;
  waitingCount: number;
  voidedMinor: number;
  voidedCount: number;
};

export type CashierTakings = Takings & { cashierId: string; cashierName: string };

const nothing = (): Takings => ({
  byMethod: Object.fromEntries(PAYMENT_METHODS.map((method) => [method, 0])) as Record<
    PaymentMethod,
    number
  >,
  confirmedMinor: 0,
  confirmedCount: 0,
  waitingMinor: 0,
  waitingCount: 0,
  voidedMinor: 0,
  voidedCount: 0,
});

function add(takings: Takings, { method, amountMinor, status }: TakenPayment): void {
  if (status === 'CONFIRMED') {
    takings.byMethod[method] += amountMinor;
    takings.confirmedMinor += amountMinor;
    takings.confirmedCount += 1;
  } else if (status === 'RECORDED') {
    takings.waitingMinor += amountMinor;
    takings.waitingCount += 1;
  } else {
    takings.voidedMinor += amountMinor;
    takings.voidedCount += 1;
  }
}

/** One line a cashier, by name, and the venue's total. */
export function takingsByCashier(payments: TakenPayment[]): {
  cashiers: CashierTakings[];
  total: Takings;
} {
  const cashiers = new Map<string, CashierTakings>();
  const total = nothing();

  for (const payment of payments) {
    const { cashierId, cashierName } = payment;
    const cashier = cashiers.get(cashierId) ?? { cashierId, cashierName, ...nothing() };

    add(cashier, payment);
    add(total, payment);
    cashiers.set(cashierId, cashier);
  }

  return {
    cashiers: [...cashiers.values()].toSorted((a, b) => a.cashierName.localeCompare(b.cashierName)),
    total,
  };
}
