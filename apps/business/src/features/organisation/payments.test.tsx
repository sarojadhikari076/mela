import { describe, expect, it, jest } from '@jest/globals';
import type { PayoutAccount } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { PaymentsScreen, type PaymentsScreenProps } from './payments-screen';

const ACCOUNT: PayoutAccount = {
  status: 'NOT_CONNECTED',
  detailsDue: false,
  isAvailable: true,
  isOffered: true,
};

async function openPayments(overrides: Partial<PaymentsScreenProps> = {}) {
  const props: PaymentsScreenProps = {
    payouts: ACCOUNT,
    currency: 'GBP',
    canEdit: true,
    collectsRupees: false,
    failed: false,
    onRetry: jest.fn(),
    isOpening: false,
    problem: null,
    onConnect: jest.fn(),
    onOpenCheck: jest.fn(),
    check: undefined,
    ...overrides,
  };

  await renderScreen(<PaymentsScreen {...props} />);

  return props;
}

describe('Settings › Organisation › Payments', () => {
  it('offers the owner to connect Stripe, saying what it means', async () => {
    const { onConnect } = await openPayments();

    await fireEvent.press(screen.getByText('Connect Stripe'));

    expect(screen.getByText('Not connected')).toBeTruthy();
    expect(onConnect).toHaveBeenCalled();
  });

  it('asks an active account for its details only when Stripe wants them', async () => {
    await openPayments({ payouts: { ...ACCOUNT, status: 'ACTIVE' } });

    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.queryByText('Update your details')).toBeNull();
  });

  it('keeps connecting to the owner, saying so to anyone else', async () => {
    await openPayments({ canEdit: false });

    expect(screen.queryByText('Connect Stripe')).toBeNull();
    expect(screen.getByText(/Only the organisation’s owner can change this\./)).toBeTruthy();
  });

  it('says why Stripe couldn’t be opened', async () => {
    await openPayments({ problem: 'We couldn’t reach Stripe. Try again in a moment.' });

    expect(screen.getByText('We couldn’t reach Stripe. Try again in a moment.')).toBeTruthy();
  });

  it('opens Mela’s own check for rupee organisers, saying where it stands', async () => {
    const { onOpenCheck } = await openPayments({
      collectsRupees: true,
      payouts: { ...ACCOUNT, isOffered: false },
      check: { label: 'Not sent', description: 'Fill this in and send it.', tone: 'muted' },
    });

    await fireEvent.press(screen.getByText('Identity and bank account'));

    expect(screen.getByText('Not sent')).toBeTruthy();
    expect(onOpenCheck).toHaveBeenCalled();
    expect(screen.queryByText('Connect Stripe')).toBeNull();
  });
});
