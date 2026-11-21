import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { VoidPaymentForm } from './void-payment-form';

describe('voiding a payment (decision 724)', () => {
  it('asks why, and keeps the payment with its reason', async () => {
    const onSend = jest.fn<(reason: string) => Promise<string | null>>(() => Promise.resolve(null));

    await renderScreen(<VoidPaymentForm onSend={onSend} title="Rs 50,000 from Ram Magar" />);

    expect(screen.getByText(/^Nothing is deleted\./)).toBeTruthy();

    await fireEvent.press(screen.getByText('Void it'));

    expect(await screen.findByText('Say why, in a few words')).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Why'), '  Entered twice ');
    await fireEvent.press(screen.getByText('Void it'));

    expect(onSend).toHaveBeenCalledWith('Entered twice');
  });
});
