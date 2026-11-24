import { describe, expect, it, jest } from '@jest/globals';
import type { RecordPaymentInput } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import { RecordPaymentForm, type QuickAmount } from './record-payment-form';

const KEY = '019a0000-0000-4000-8000-0000000000aa';

async function renderRecord(
  answers: (string | null)[],
  quickAmounts: QuickAmount[] = [],
  makeKey: () => string = () => KEY,
) {
  const onSend = jest.fn<(body: RecordPaymentInput) => Promise<string | null>>(() =>
    Promise.resolve(answers.shift() ?? null),
  );
  const makeKeyMock = jest.fn(makeKey);

  await renderScreen(
    <RecordPaymentForm
      currency="NPR"
      makeKey={makeKeyMock}
      onSend={onSend}
      payer="Ram Magar"
      quickAmounts={quickAmounts}
    />,
  );

  return { onSend, makeKey: makeKeyMock };
}

describe('recording a payment (decision 724)', () => {
  it('takes the amount in rupees and paisa without a float, the payer ready, not yet seen', async () => {
    const { onSend } = await renderRecord([null]);

    expect(screen.getByDisplayValue('Ram Magar')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Amount'), '137952.50');
    await fireEvent.press(screen.getByText('Record it'));

    expect(onSend).toHaveBeenCalledWith({
      key: KEY,
      amountMinor: 13_795_250,
      method: 'CASH',
      payer: 'Ram Magar',
      reference: null,
      venueBillNumber: null,
      seen: false,
    });
  });

  it('fills in the next instalment and its payer, or everything due, in one tap', async () => {
    const { onSend } = await renderRecord(
      [null],
      [
        { key: 'next', label: 'Advance · Rs 93,768', amountMinor: 9_376_800, payer: 'Sita Magar' },
        { key: 'all', label: 'All due · Rs 7,81,400', amountMinor: 78_140_000 },
      ],
    );

    await fireEvent.press(screen.getByText('Advance · Rs 93,768'));

    expect(screen.getByDisplayValue('93768')).toBeTruthy();
    expect(screen.getByDisplayValue('Sita Magar')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Fill in All due · Rs 7,81,400'));
    await fireEvent.press(screen.getByText('Record it'));

    expect(onSend).toHaveBeenCalledWith(
      expect.objectContaining({ amountMinor: 78_140_000, payer: 'Sita Magar' }),
    );
  });

  it('won’t record nothing, or money from nobody', async () => {
    const { onSend } = await renderRecord([null]);

    await fireEvent.changeText(screen.getByLabelText('Amount'), '0');
    await fireEvent.changeText(screen.getByLabelText('Who paid'), ' ');
    await fireEvent.press(screen.getByText('Record it'));

    expect(await screen.findByText('Enter the amount')).toBeTruthy();
    expect(screen.getByText('Say who paid')).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();
  });

  it('records a QR payment seen in the account, with its reference and bill number', async () => {
    const { onSend } = await renderRecord([null]);

    await fireEvent.changeText(screen.getByLabelText('Amount'), '50000');
    await pick('How they paid', 'QR');
    await fireEvent.changeText(screen.getByLabelText('Reference'), ' 0Q7XT2 ');
    await fireEvent.changeText(screen.getByLabelText('Your bill number'), '1043');
    await fireEvent(screen.getByLabelText('I have seen this money arrive'), 'selectedChange', true);
    await fireEvent.press(screen.getByText('Record it'));

    expect(onSend).toHaveBeenCalledWith(
      expect.objectContaining({
        amountMinor: 5_000_000,
        method: 'QR',
        reference: '0Q7XT2',
        venueBillNumber: '1043',
        seen: true,
      }),
    );
  });

  it('sends the same key when a failed attempt is tried again, so it is recorded once', async () => {
    const { onSend, makeKey } = await renderRecord([
      'We couldn’t reach the server. Nothing has changed.',
      null,
    ]);

    await fireEvent.changeText(screen.getByLabelText('Amount'), '1000');
    await fireEvent.press(screen.getByText('Record it'));

    expect(
      await screen.findByText('We couldn’t reach the server. Nothing has changed.'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('Record it'));

    expect(onSend).toHaveBeenCalledTimes(2);
    expect(onSend.mock.calls.map(([body]) => body.key)).toEqual([KEY, KEY]);
    expect(makeKey).toHaveBeenCalledTimes(1);
  });

  it('sends a new key for an edited amount, so the API can’t answer it with the first payment (decision 1057)', async () => {
    let made = 0;
    const { onSend } = await renderRecord(
      [
        'We couldn’t reach the server. Nothing has changed.',
        'We couldn’t reach the server. Nothing has changed.',
        null,
      ],
      [],
      () => {
        made += 1;

        return `payment-key-${String(made)}`;
      },
    );

    await fireEvent.changeText(screen.getByLabelText('Amount'), '1000');
    await fireEvent.press(screen.getByText('Record it'));
    await waitFor(() => {
      expect(onSend).toHaveBeenCalledTimes(1);
    });

    await fireEvent.changeText(screen.getByLabelText('Amount'), '1200');
    await fireEvent.press(screen.getByText('Record it'));
    await waitFor(() => {
      expect(onSend).toHaveBeenCalledTimes(2);
    });

    // Only a reference changes: still the payment already sent, so still its key.
    await fireEvent.changeText(screen.getByLabelText('Your bill number'), '1043');
    await fireEvent.press(screen.getByText('Record it'));
    await waitFor(() => {
      expect(onSend).toHaveBeenCalledTimes(3);
    });

    expect(onSend.mock.calls.map(([body]) => [body.key, body.amountMinor])).toEqual([
      ['payment-key-1', 100_000],
      ['payment-key-2', 120_000],
      ['payment-key-2', 120_000],
    ]);
  });
});
