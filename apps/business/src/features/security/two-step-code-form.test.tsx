import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { TwoStepCodeForm, type TwoStepCodeFormProps } from './two-step-code-form';

describe('the authenticator’s code for this session (ADR 0015)', () => {
  it('sends the digits as the app shows them, spaces gone', async () => {
    const onVerify = jest.fn<TwoStepCodeFormProps['onVerify']>(() => Promise.resolve(null));

    await renderScreen(<TwoStepCodeForm onVerify={onVerify} />);
    await fireEvent.changeText(
      screen.getByLabelText('Code from your authenticator app'),
      '123 456',
    );
    await fireEvent.press(screen.getByText('Verify'));

    await waitFor(() => {
      expect(onVerify).toHaveBeenCalledWith('123456');
    });
  });

  it('takes a backup code too, and says why a code was refused', async () => {
    const onVerify = jest.fn<TwoStepCodeFormProps['onVerify']>(() =>
      Promise.resolve('That code isn’t right.'),
    );

    await renderScreen(<TwoStepCodeForm onVerify={onVerify} />);
    await fireEvent.changeText(
      screen.getByLabelText('Code from your authenticator app'),
      'abcde-12345',
    );
    await fireEvent.press(screen.getByText('Verify'));

    expect(await screen.findByText('That code isn’t right.')).toBeTruthy();
    expect(onVerify).toHaveBeenCalledWith('abcde-12345');
  });

  it('asks for nothing it can tell is missing', async () => {
    const onVerify = jest.fn<TwoStepCodeFormProps['onVerify']>(() => Promise.resolve(null));

    await renderScreen(<TwoStepCodeForm onVerify={onVerify} />);
    await fireEvent.press(screen.getByText('Verify'));

    expect(onVerify).not.toHaveBeenCalled();
  });
});
