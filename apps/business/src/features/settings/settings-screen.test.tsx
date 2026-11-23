import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import type { PushSettingsProps } from './push-settings';
import { SettingsScreen, type SettingsScreenProps } from './settings-screen';

/** Settings for someone sent no pushes, so the lock's is the screen's only switch. */
const NO_PUSHES: PushSettingsProps = {
  permission: 'granted',
  canTakePushes: true,
  kinds: [],
  pushes: undefined,
  onAsk: jest.fn(),
  onOpenPhoneSettings: jest.fn(),
  onChange: jest.fn(),
};

async function openSettings(overrides: Partial<SettingsScreenProps> = {}) {
  const props: SettingsScreenProps = {
    language: 'en',
    onLanguageChange: jest.fn(),
    theme: 'system',
    onThemeChange: jest.fn(),
    lockMethodName: 'Face ID',
    isLockOn: false,
    onLockChange: jest.fn(),
    onDeleteAccount: jest.fn(),
    pushes: NO_PUSHES,
    ...overrides,
  };

  await renderScreen(<SettingsScreen {...props} />);

  return props;
}

describe('the settings screen', () => {
  it('names each language in itself and saves the one chosen', async () => {
    const { onLanguageChange } = await openSettings();

    await fireEvent.press(screen.getByLabelText('नेपाली'));

    expect(screen.getByLabelText('English')).toBeTruthy();
    expect(onLanguageChange).toHaveBeenCalledWith('ne');
  });

  it("doesn't save the language already in use again", async () => {
    const { onLanguageChange } = await openSettings();

    await fireEvent.press(screen.getByLabelText('English'));

    expect(onLanguageChange).not.toHaveBeenCalled();
  });

  it('chooses a theme for this phone', async () => {
    const { onThemeChange } = await openSettings();

    await fireEvent.press(screen.getByLabelText('Dark'));

    expect(screen.getByText('For this phone.')).toBeTruthy();
    expect(onThemeChange).toHaveBeenCalledWith('dark');
  });

  it("turns on the app lock, naming the phone's way of unlocking", async () => {
    const { onLockChange } = await openSettings();

    await fireEvent(screen.getByRole('switch'), 'press');

    expect(
      screen.getByText(
        'Asks for Face ID when the app opens and after five minutes away. For this phone.',
      ),
    ).toBeTruthy();
    expect(onLockChange).toHaveBeenCalledWith(true);
  });

  it('offers no lock on a phone without a screen lock, and says why', async () => {
    const { onLockChange } = await openSettings({ lockMethodName: null });

    await fireEvent(screen.getByRole('switch'), 'press');

    expect(screen.getByText('Set a screen lock on this phone first.')).toBeTruthy();
    expect(onLockChange).not.toHaveBeenCalled();
  });

  it('reads in Nepali', async () => {
    await renderScreen(
      <SettingsScreen
        isLockOn={false}
        language="ne"
        lockMethodName="Face ID"
        onDeleteAccount={jest.fn()}
        onLanguageChange={jest.fn()}
        onLockChange={jest.fn()}
        onThemeChange={jest.fn()}
        pushes={NO_PUSHES}
        theme="system"
      />,
      'ne',
    );

    expect(screen.getByText('भाषा')).toBeTruthy();
    expect(screen.getByLabelText('अँध्यारो')).toBeTruthy();
  });

  it('goes to deleting the account, which asks again there', async () => {
    const { onDeleteAccount } = await openSettings();

    await fireEvent.press(screen.getByText('Delete account'));

    expect(onDeleteAccount).toHaveBeenCalled();
  });
});

describe('the notifications in settings', () => {
  const EVERY_PUSH_ON = {
    NEW_ENQUIRY: true,
    PAYMENT_DUE: true,
    MORNING_FUNCTIONS: true,
    FIRST_SALE: true,
    SOLD_OUT: true,
    NEW_ISSUE: true,
  };

  it('lists the pushes your roles are sent, and switches one off for the account', async () => {
    const onChange = jest.fn();

    await openSettings({
      pushes: {
        ...NO_PUSHES,
        kinds: ['NEW_ENQUIRY', 'MORNING_FUNCTIONS'],
        pushes: EVERY_PUSH_ON,
        onChange,
      },
    });

    await fireEvent(screen.getByLabelText('New enquiries'), 'press');

    expect(screen.getByText('When someone else on the team logs one.')).toBeTruthy();
    expect(screen.queryByText('Payments due tomorrow')).toBeNull();
    expect(onChange).toHaveBeenCalledWith('NEW_ENQUIRY', false);
  });

  it('asks the phone, which only its own Settings can answer again once refused', async () => {
    const asked = { ...NO_PUSHES, kinds: ['NEW_ENQUIRY' as const] };
    const { pushes } = await openSettings({ pushes: { ...asked, permission: 'undetermined' } });

    await fireEvent.press(screen.getByText('Turn on'));

    expect(screen.getByText('Notifications are off on this phone')).toBeTruthy();
    expect(pushes.onAsk).toHaveBeenCalled();
  });

  it('sends you to the phone’s Settings once pushes were refused there', async () => {
    const asked = { ...NO_PUSHES, kinds: ['NEW_ENQUIRY' as const], onOpenPhoneSettings: jest.fn() };
    const { pushes } = await openSettings({ pushes: { ...asked, permission: 'denied' } });

    await fireEvent.press(screen.getByText('Open Settings'));

    expect(pushes.onOpenPhoneSettings).toHaveBeenCalled();
    expect(screen.getByLabelText('New enquiries').props).toMatchObject({
      accessibilityState: expect.objectContaining({ disabled: true }) as unknown,
    });
  });

  it('says when this build of the app can’t receive pushes', async () => {
    await openSettings({ pushes: { ...NO_PUSHES, canTakePushes: false } });

    expect(
      screen.getByText(
        'This build of the app can’t receive pushes. The App Store and Play Store builds can.',
      ),
    ).toBeTruthy();
  });
});
