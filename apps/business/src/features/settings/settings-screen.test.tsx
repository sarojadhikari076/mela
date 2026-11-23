import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { ActionSheetIOS } from 'react-native';

import { renderScreen } from '../../../test/render';

import { SettingsScreen, type SettingsScreenProps } from './settings-screen';

async function openSettings(
  overrides: Partial<SettingsScreenProps> = {},
  language: 'en' | 'ne' = 'en',
) {
  const props: SettingsScreenProps = {
    person: { name: 'Asha Admin', email: 'admin@mela.com' },
    onOpenProfile: jest.fn(),
    language: 'en',
    onLanguageChange: jest.fn(),
    startPage: null,
    onStartPageChange: jest.fn(),
    theme: 'system',
    onThemeChange: jest.fn(),
    lockMethodName: 'Face ID',
    isLockOn: false,
    onLockChange: jest.fn(),
    notificationsSummary: 'On',
    onOpenNotifications: jest.fn(),
    onOpenSecurity: jest.fn(),
    organisation: { name: 'Riverside Events', pages: ['team'] },
    onOpenOrganisationPage: jest.fn(),
    organisationCount: 5,
    onOpenOrganisations: jest.fn(),
    onDeleteAccount: jest.fn(),
    ...overrides,
  };

  await renderScreen(<SettingsScreen {...props} />, language);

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

  it("offers the tabs the account may open on, naming a venue's first tab Today", async () => {
    const menu = jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(({ options }, choose) => {
        choose(options.indexOf('Bookings'));
      });
    const { onStartPageChange } = await openSettings({
      startPage: { value: 'HOME', choices: ['HOME', 'CALENDAR', 'BOOKINGS'], firstTab: 'today' },
    });

    expect(screen.getByText('Today')).toBeTruthy();

    await fireEvent.press(screen.getByText('Open on'));

    expect(menu.mock.calls[0]?.[0].options).toEqual(['Calendar', 'Bookings', 'Cancel']);
    expect(onStartPageChange).toHaveBeenCalledWith('BOOKINGS');
    menu.mockRestore();
  });

  it('leaves out the start page where Home is the only one', async () => {
    await openSettings({ startPage: null });

    expect(screen.queryByText('Open on')).toBeNull();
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
    await openSettings({ language: 'ne' }, 'ne');

    expect(screen.getByText('भाषा')).toBeTruthy();
    expect(screen.getByLabelText('अँध्यारो')).toBeTruthy();
  });

  it('heads with who is signed in, and opens their profile and each page', async () => {
    const props = await openSettings();

    await fireEvent.press(screen.getByText('Asha Admin'));
    await fireEvent.press(screen.getByText('Notifications'));
    await fireEvent.press(screen.getByText('Security'));
    await fireEvent.press(screen.getByText('Organisations'));

    expect(screen.getByText('admin@mela.com')).toBeTruthy();
    expect(screen.getByText('5')).toBeTruthy();
    expect(props.onOpenProfile).toHaveBeenCalled();
    expect(props.onOpenNotifications).toHaveBeenCalled();
    expect(props.onOpenSecurity).toHaveBeenCalled();
    expect(props.onOpenOrganisations).toHaveBeenCalled();
  });

  it("lists the organisation's pages the role opens, under its name", async () => {
    const { onOpenOrganisationPage } = await openSettings();

    await fireEvent.press(screen.getByText('Team'));

    expect(screen.getByText('Riverside Events')).toBeTruthy();
    expect(onOpenOrganisationPage).toHaveBeenCalledWith('team');
  });

  it('shows no organisation section to a role that opens none of its pages', async () => {
    await openSettings({ organisation: { name: 'Riverside Events', pages: [] } });

    expect(screen.queryByText('Riverside Events')).toBeNull();
  });

  it('goes to deleting the account, which asks again there', async () => {
    const { onDeleteAccount } = await openSettings();

    await fireEvent.press(screen.getByText('Delete account'));

    expect(onDeleteAccount).toHaveBeenCalled();
  });
});
