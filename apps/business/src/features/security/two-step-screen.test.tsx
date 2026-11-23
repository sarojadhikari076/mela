import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { TwoStepScreen, type TwoStepScreenProps } from './two-step-screen';

// The backup codes hold the screen until they're saved (decision 1063).
const mockLetGo = jest.fn();
const mockHolds: boolean[] = [];

jest.mock('expo-router', () => ({
  usePreventRemove: (isHeld: boolean) => {
    mockHolds.push(isHeld);

    return mockLetGo;
  },
}));

const SETUP = {
  totpURI: 'otpauth://totp/Mela:admin%40mela.com?secret=JBSWY3DPEHPK3PXP&issuer=Mela',
  backupCodes: ['aaaa-1111', 'bbbb-2222'],
};

async function openTwoStep(overrides: Partial<TwoStepScreenProps> = {}) {
  const props: TwoStepScreenProps = {
    isEnabled: false,
    isRequired: false,
    onEnable: jest.fn(() => Promise.resolve({ value: SETUP })),
    onVerify: jest.fn(() => Promise.resolve(null)),
    onDisable: jest.fn(() => Promise.resolve(null)),
    onNewCodes: jest.fn(() => Promise.resolve({ value: ['cccc-3333'] })),
    onOpenAuthenticator: jest.fn(),
    onShareCodes: jest.fn(),
    onDone: jest.fn(),
    ...overrides,
  };

  await renderScreen(<TwoStepScreen {...props} />);

  return props;
}

async function confirmPassword(button: string) {
  await fireEvent.changeText(screen.getByLabelText('Your password'), 'Admin@123');
  await fireEvent.press(screen.getByText(button));
}

describe('Settings › Security › Two-step verification', () => {
  it('turns it on: the password, the authenticator by its link or key, the code, then the codes', async () => {
    const props = await openTwoStep();

    await fireEvent.press(screen.getByText('Set up'));
    await confirmPassword('Continue');
    await fireEvent.press(await screen.findByText('Open in my authenticator app'));

    expect(props.onEnable).toHaveBeenCalledWith('Admin@123');
    expect(props.onOpenAuthenticator).toHaveBeenCalledWith(SETUP.totpURI);
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Code from your authenticator app'), '123456');
    await fireEvent.press(screen.getByText('Turn on'));
    await fireEvent.press(await screen.findByText('Share or save the codes'));
    await fireEvent.press(screen.getByText('I’ve saved them'));

    expect(props.onVerify).toHaveBeenCalledWith('123456');
    expect(screen.getByText('aaaa-1111')).toBeTruthy();
    expect(props.onShareCodes).toHaveBeenCalledWith(SETUP.backupCodes);
    // Held while the codes showed, let go by saving them, before leaving (decision 1063).
    expect(mockHolds).toContain(true);
    expect(mockLetGo).toHaveBeenCalled();
    expect(props.onDone).toHaveBeenCalled();
  });

  it('stays on the code when the authenticator’s digits are wrong, saying so', async () => {
    await openTwoStep({ onVerify: jest.fn(() => Promise.resolve('That code isn’t right.')) });

    await fireEvent.press(screen.getByText('Set up'));
    await confirmPassword('Continue');
    await fireEvent.changeText(
      await screen.findByLabelText('Code from your authenticator app'),
      '000000',
    );
    await fireEvent.press(screen.getByText('Turn on'));

    expect(await screen.findByText('That code isn’t right.')).toBeTruthy();
    expect(screen.queryByText('Share or save the codes')).toBeNull();
  });

  it('asks the password again on a wrong one, and goes no further', async () => {
    const onEnable = jest.fn(() => Promise.resolve({ problem: 'That password isn’t right.' }));

    await openTwoStep({ onEnable });
    await fireEvent.press(screen.getByText('Set up'));
    await confirmPassword('Continue');

    expect(await screen.findByText('That password isn’t right.')).toBeTruthy();
    expect(screen.queryByText('Open in my authenticator app')).toBeNull();
  });

  it('makes new backup codes, or turns it off, once on', async () => {
    const props = await openTwoStep({ isEnabled: true, isRequired: true });

    expect(
      screen.getByText('Your role needs it, so turning it off asks you to set it up again.'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('New backup codes'));
    await confirmPassword('Make new codes');

    expect(await screen.findByText('cccc-3333')).toBeTruthy();
    expect(props.onNewCodes).toHaveBeenCalledWith('Admin@123');
  });

  it('turns it off after the password, and leaves', async () => {
    const props = await openTwoStep({ isEnabled: true });

    await fireEvent.press(screen.getByText('Turn off'));
    await confirmPassword('Turn off');

    await waitFor(() => {
      expect(props.onDone).toHaveBeenCalled();
    });
    expect(props.onDisable).toHaveBeenCalledWith('Admin@123');
  });
});
