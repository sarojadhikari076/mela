import type { PaymentMethod } from '@mela/contracts';

import type { Payer } from '../modules/bookings/domain/instalment-schedule.js';

/**
 * Utsav's money as the seed writes it (doc 22, P1f and P1i): who pays what, how, when and who took
 * it, for each family's booking. `palace-payments.ts` writes it.
 */
export type SeedPayment = {
  /**
   * Rupees; or a share of the advance in basis points, for a booking whose accepted quote fixed
   * it; or what is left of the advance, or of the total, once the payments before it are seen.
   */
  amount: number | { advanceBp: number } | 'ADVANCE_LEFT' | 'REST';
  method: PaymentMethod;
  payer: string;
  /** Who took it: `finance@` unless said. */
  by?: 'finance' | 'admin';
  /** Days ago it was taken; 0 is today. */
  daysAgo: number;
  reference?: string;
  billNumber?: string;
  /** Recorded and not yet seen arrive, as a QR screenshot is. */
  waiting?: boolean;
  voidReason?: string;
};

export type SeedMoney = {
  familyName: string;
  /**
   * All in, VAT inside, in rupees, for a booking with no accepted quote (Gurung's, still open);
   * 0 where the accepted quote fixes it, as it does for every agreed booking (decision 911).
   */
  total: number;
  payers: Payer[];
  /** Days before seeding the schedule was agreed. */
  agreedDaysAgo: number;
  payments: SeedPayment[];
};

export const MONEY: readonly SeedMoney[] = [
  {
    familyName: 'Poudel family',
    total: 0,
    payers: [{ name: 'Ramesh Poudel', shareBp: 10_000 }],
    agreedDaysAgo: 40,
    payments: [
      {
        amount: { advanceBp: 10_000 },
        method: 'CASH',
        payer: 'Ramesh Poudel',
        daysAgo: 40,
        billNumber: '0988',
      },
      {
        amount: 'REST',
        method: 'BANK',
        payer: 'Ramesh Poudel',
        by: 'admin',
        daysAgo: 15,
        reference: 'NABIL-71204',
        billNumber: '1012',
      },
    ],
  },
  {
    familyName: 'Shrestha family',
    total: 0,
    payers: [
      { name: 'Hari Shrestha', shareBp: 6_000 },
      { name: 'Gopal Shrestha', shareBp: 4_000 },
    ],
    agreedDaysAgo: 2,
    payments: [
      {
        amount: { advanceBp: 6_000 },
        method: 'CASH',
        payer: 'Hari Shrestha',
        daysAgo: 2,
        billNumber: '1041',
      },
      {
        amount: 50_000,
        method: 'CASH',
        payer: 'Hari Shrestha',
        daysAgo: 2,
        voidReason: 'Entered twice by mistake',
      },
      {
        amount: 'ADVANCE_LEFT',
        method: 'QR',
        payer: 'Gopal Shrestha',
        daysAgo: 0,
        reference: 'FP-2611-889120',
        billNumber: '1047',
      },
    ],
  },
  {
    familyName: 'Karki family',
    total: 0,
    payers: [{ name: 'Sunita Karki', shareBp: 10_000 }],
    agreedDaysAgo: 6,
    payments: [
      {
        amount: { advanceBp: 10_000 },
        method: 'BANK',
        payer: 'Sunita Karki',
        by: 'admin',
        daysAgo: 6,
        reference: 'NIC-55302',
      },
      {
        amount: 1_00_000,
        method: 'QR',
        payer: 'Sunita Karki',
        daysAgo: 0,
        reference: 'Screenshot shown',
        waiting: true,
      },
    ],
  },
  {
    familyName: 'Bhattarai family',
    total: 0,
    payers: [{ name: 'Ramesh Bhattarai', shareBp: 10_000 }],
    agreedDaysAgo: 9,
    payments: [
      {
        amount: { advanceBp: 10_000 },
        method: 'CASH',
        payer: 'Ramesh Bhattarai',
        daysAgo: 0,
        billNumber: '1048',
      },
    ],
  },
  {
    familyName: 'Gurung family',
    total: 9_00_000,
    payers: [{ name: 'Maya Gurung', shareBp: 10_000 }],
    agreedDaysAgo: 0,
    payments: [],
  },
];
