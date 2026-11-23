import { describe, expect, it, jest } from '@jest/globals';
import type { BoxOfficeEvent, BoxOfficeReport, BoxOfficeSale } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { File } from 'expo-file-system';
import { printAsync } from 'expo-print';

import { renderScreen } from '../../../test/render';

import { SellScreen, type SellScreenProps } from './sell-screen';

jest.mock('../../shared/session', () => ({
  auth: { getCookie: () => Promise.resolve('session=ada') },
  IDENTITY: { app: 'business', version: '0.0.0' },
}));

jest.mock('expo-file-system', () => {
  class Directory {
    create = jest.fn();
  }

  return {
    Directory,
    Paths: { cache: 'cache' },
    File: Object.assign(jest.fn(), {
      downloadFileAsync: jest.fn(() => Promise.resolve({ uri: 'file:///cache/ticket.pdf' })),
    }),
  };
});

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const [GENERAL, VIP, ADA] = [id(1), id(2), 'ada'];
const rupees = (amountMinor: number) => ({ amountMinor, currency: 'NPR' as const });

const EVENT: BoxOfficeEvent = {
  id: id(100),
  name: 'Dhun Live: Monsoon Session',
  startsAt: '2026-12-05T13:00:00.000Z',
  timezone: 'Asia/Kathmandu',
  tickets: [
    {
      ticketTypeId: GENERAL,
      name: 'General',
      price: rupees(150_000),
      available: 40,
      isAllocated: false,
    },
    { ticketTypeId: VIP, name: 'VIP', price: rupees(500_000), available: 1, isAllocated: true },
  ],
  smsCountries: ['NP', 'GB'],
  smsFeeAtHome: rupees(500),
  smsFeeAbroad: rupees(2_000),
  homeCountry: 'NP',
};

const SALE: BoxOfficeSale = {
  orderId: id(200),
  orderCode: 'ML-DHUN42',
  orderToken: 'order-token',
  total: rupees(300_000),
  payment: 'CASH',
  tickets: [
    { id: id(301), name: 'General', doorCode: 'GEN00001', qrSvg: '<svg viewBox="0 0 1 1"></svg>' },
    { id: id(302), name: 'General', doorCode: 'GEN00002', qrSvg: '<svg viewBox="0 0 1 1"></svg>' },
  ],
  isEmailed: false,
  isTexted: true,
};

const TAKINGS: BoxOfficeReport = {
  sellers: [
    {
      userId: ADA,
      name: 'Ada',
      orders: 1,
      tickets: 2,
      cash: rupees(300_000),
      qr: rupees(0),
      card: rupees(0),
      total: rupees(300_000),
      feeOwed: rupees(6_000),
    },
  ],
  total: rupees(300_000),
  feeOwed: rupees(6_000),
};

async function openSale(change: Partial<SellScreenProps> = {}) {
  const onSell = jest.fn<SellScreenProps['onSell']>(() => Promise.resolve(SALE));

  await renderScreen(
    <SellScreen
      event={EVENT}
      isOnline
      makeKey={() => 'sale-key-1'}
      onSell={onSell}
      takings={TAKINGS}
      userId={ADA}
      {...change}
    />,
  );

  return onSell;
}

const money = (amountMinor: number) => formatMoney(rupees(amountMinor));

describe('the box office in Mela Business (M4)', () => {
  it('sells two tickets for cash, saying what to take, and shows their QR codes', async () => {
    const onSell = await openSale();

    expect(screen.getByText('Choose tickets')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('One more General'));
    await fireEvent.press(screen.getByLabelText('One more General'));
    await fireEvent.press(screen.getByText(`Take ${money(300_000)} cash`));

    await waitFor(() => {
      expect(screen.getByText('Sold · ML-DHUN42')).toBeTruthy();
    });
    expect(onSell).toHaveBeenCalledWith({
      key: 'sale-key-1',
      lines: [{ ticketTypeId: GENERAL, quantity: 2 }],
      payment: 'CASH',
      buyer: { firstName: '', lastName: '', email: '', phone: '', phoneCountry: 'NP' },
      language: 'en',
    });
    expect(screen.getByText(`${money(300_000)} in cash`)).toBeTruthy();
    expect(screen.getByLabelText('QR code for General, door code GEN00002')).toBeTruthy();
    expect(screen.getByText('The tickets are on their way by SMS too.')).toBeTruthy();
  });

  it('sends the same key again after a refusal, so a retry can never sell twice', async () => {
    const onSell = jest
      .fn<SellScreenProps['onSell']>()
      .mockResolvedValueOnce('We couldn’t reach Mela. Nothing was sold; try again.')
      .mockResolvedValueOnce(SALE);

    await openSale({ onSell });
    await fireEvent.press(screen.getByLabelText('One more VIP'));
    await fireEvent.press(screen.getByText(`Take ${money(500_000)} cash`));

    await waitFor(() => {
      expect(screen.getByText('We couldn’t reach Mela. Nothing was sold; try again.')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText(`Take ${money(500_000)} cash`));

    await waitFor(() => {
      expect(onSell).toHaveBeenCalledTimes(2);
    });
    expect(onSell.mock.calls.map(([sale]) => sale.key)).toEqual(['sale-key-1', 'sale-key-1']);
  });

  it('sends a new key for an edited cart, so it is never answered with the first receipt (decision 1057)', async () => {
    const onSell = jest
      .fn<SellScreenProps['onSell']>()
      .mockResolvedValueOnce('We couldn’t reach Mela. Nothing was sold; try again.')
      .mockResolvedValueOnce('We couldn’t reach Mela. Nothing was sold; try again.')
      .mockResolvedValueOnce(SALE);
    let made = 0;

    await openSale({
      onSell,
      makeKey: () => {
        made += 1;

        return `sale-key-${String(made)}`;
      },
    });
    await fireEvent.press(screen.getByLabelText('One more General'));
    await fireEvent.press(screen.getByText(`Take ${money(150_000)} cash`));
    await waitFor(() => {
      expect(onSell).toHaveBeenCalledTimes(1);
    });

    // The cart is edited after the send the phone lost the answer to.
    await fireEvent.press(screen.getByLabelText('One more General'));
    await fireEvent.press(screen.getByText(`Take ${money(300_000)} cash`));
    await waitFor(() => {
      expect(onSell).toHaveBeenCalledTimes(2);
    });

    // Back to the first cart: its first key, which the API may already hold.
    await fireEvent.press(screen.getByLabelText('One fewer General'));
    await fireEvent.press(screen.getByText(`Take ${money(150_000)} cash`));
    await waitFor(() => {
      expect(onSell).toHaveBeenCalledTimes(3);
    });
    expect(onSell.mock.calls.map(([sale]) => sale.key)).toEqual([
      'sale-key-1',
      'sale-key-2',
      'sale-key-1',
    ]);
  });

  it('caps a ticket at what is left to sell, and says how it was paid by card', async () => {
    await openSale();

    expect(screen.getByText(/· 1 of yours left$/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('One more VIP'));

    expect(screen.getByLabelText('One more VIP')).toBeDisabled();
    await fireEvent.press(screen.getByText('Card'));
    expect(screen.getByText(`Complete sale · ${money(500_000)}`)).toBeTruthy();
  });

  it('adds the SMS fee when the tickets are texted, and refuses a number that isn’t one', async () => {
    const onSell = await openSale();

    await fireEvent.press(screen.getByLabelText('One more General'));
    await fireEvent.press(screen.getByText('Send tickets to the buyer'));
    await fireEvent.changeText(
      screen.getByLabelText(`Text the tickets to, for ${money(500)}`),
      'abc',
    );

    expect(screen.getByText(`Take ${money(150_500)} cash`)).toBeTruthy();
    await fireEvent.press(screen.getByText(`Take ${money(150_500)} cash`));

    await waitFor(() => {
      expect(
        screen.getByText('Enter a phone number like 9841234567, or leave it out'),
      ).toBeTruthy();
    });
    expect(onSell).not.toHaveBeenCalled();
  });

  it('sells nothing without signal, and says scanning still works', async () => {
    const onSell = await openSale({ isOnline: false });

    await fireEvent.press(screen.getByLabelText('One more General'));

    expect(
      screen.getByText('No signal. A sale needs a connection; scanning still works.'),
    ).toBeTruthy();
    expect(screen.getByText(`Take ${money(150_000)} cash`)).toBeDisabled();
    expect(onSell).not.toHaveBeenCalled();
  });

  it('prints the sale at receipt width with its order’s token, then starts the next sale', async () => {
    await openSale();
    await fireEvent.press(screen.getByLabelText('One more General'));
    await fireEvent.press(screen.getByText(`Take ${money(150_000)} cash`));
    await waitFor(() => {
      expect(screen.getByText('Print receipt')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Print receipt'));

    await waitFor(() => {
      expect(printAsync).toHaveBeenCalledWith({ uri: 'file:///cache/ticket.pdf' });
    });
    expect(File.downloadFileAsync).toHaveBeenCalledWith(
      expect.stringContaining('/v1/orders/ML-DHUN42/tickets.pdf?format=receipt'),
      expect.anything(),
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-order-token': 'order-token' }),
      }),
    );
    expect(screen.getByText(`You’ve sold 2 tickets, ${money(300_000)} in all`)).toBeTruthy();

    await fireEvent.press(screen.getByText('Next sale'));
    expect(screen.getByText('Choose tickets')).toBeTruthy();
  });
});
