import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { SettingsScreen, type SettingsScreenProps } from './settings-screen';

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
