import { describe, expect, it } from '@jest/globals';
import type { TakingsView } from '@mela/contracts';
import { screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { TakingsList } from './takings-list';

const none = { CASH: 0, QR: 0, BANK: 0, CHEQUE: 0, WALLET: 0 };

const TAKINGS: TakingsView = {
  currency: 'NPR',
  from: '2026-11-17',
  to: '2026-11-21',
  cashiers: [
    {
      cashierId: '019a0000-0000-7000-8000-0000000000f1',
      cashierName: 'Finn Finance',
      byMethod: { ...none, CASH: 50_070_600, QR: 22_580_400 },
      confirmedMinor: 72_651_000,
      confirmedCount: 3,
      waitingMinor: 10_000_000,
      waitingCount: 1,
      voidedMinor: 0,
      voidedCount: 0,
    },
  ],
  total: {
    byMethod: { ...none, CASH: 50_070_600, QR: 22_580_400 },
    confirmedMinor: 72_651_000,
    confirmedCount: 3,
    waitingMinor: 10_000_000,
    waitingCount: 1,
    voidedMinor: 0,
    voidedCount: 0,
  },
};

describe('takings by cashier (decision 999)', () => {
  it('says what each cashier saw arrive, how, and what waits, then every cashier added up', async () => {
    await renderScreen(<TakingsList range="month" takings={TAKINGS} />);

    expect(screen.getByText('1 Mangsir 2083 – 5 Mangsir 2083')).toBeTruthy();
    expect(screen.getByText('Finn Finance')).toBeTruthy();
    expect(screen.getAllByText('Rs 7,26,510')).toHaveLength(2);
    expect(screen.getAllByText('Cash Rs 5,00,706 · QR Rs 2,25,804')).toHaveLength(2);
    expect(screen.getAllByText('Waiting Rs 1,00,000')).toHaveLength(2);
    expect(screen.getByText('All cashiers')).toBeTruthy();
  });

  it('says when nothing was taken', async () => {
    await renderScreen(
      <TakingsList range="today" takings={{ ...TAKINGS, from: '2026-11-21', cashiers: [] }} />,
    );

    expect(screen.getByText('No money taken today.')).toBeTruthy();
  });
});
