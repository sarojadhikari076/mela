import { describe, expect, it, jest } from '@jest/globals';
import { MAX_SIGNED_IN_ACCOUNTS } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';
import type { SignedInAccount } from '../../shared/session';

import { AccountSheet, type AccountSheetProps } from './account-sheet';

const ADA = { name: 'Ada Admin', email: 'admin@mela.com' };

const account = (name: string, number: number): SignedInAccount => ({
  sessionToken: `token-${String(number)}`,
  userId: `user-${String(number)}`,
  name,
  email: `${name.toLowerCase().replace(' ', '.')}@mela.com`,
});

const MANI = account('Mani Manager', 2);

async function openSheet(props: Partial<AccountSheetProps> = {}) {
  const actions = {
    onSwitch: jest.fn(),
    onAdd: jest.fn(),
    onOpenSettings: jest.fn(),
    onSignOutOfThis: jest.fn(),
    onSignOutOfAll: jest.fn(),
  };

  await renderScreen(
    <AccountSheet
      current={ADA}
      isSigningOut={false}
      others={[]}
      switchingTo={null}
      {...actions}
      {...props}
    />,
  );

  return actions;
}

describe('the account sheet', () => {
  it('says who is signed in, and with no one else offers adding, settings and signing out', async () => {
    const actions = await openSheet();

    expect(screen.getByLabelText('Signed in as Ada Admin, admin@mela.com')).toBeTruthy();
    expect(screen.queryByText('Sign out of all accounts')).toBeNull();

    await fireEvent.press(screen.getByText('Sign out'));
    await fireEvent.press(screen.getByText('Add another account'));
    await fireEvent.press(screen.getByText('Settings'));

    expect(actions.onSignOutOfAll).toHaveBeenCalled();
    expect(actions.onAdd).toHaveBeenCalled();
    expect(actions.onOpenSettings).toHaveBeenCalled();
  });

  it('switches to another account on the phone, and signs out of this one or all', async () => {
    const actions = await openSheet({ others: [MANI] });

    await fireEvent.press(screen.getByLabelText('Switch to Mani Manager'));
    await fireEvent.press(screen.getByText('Sign out of this account'));
    await fireEvent.press(screen.getByText('Sign out of all accounts'));

    expect(actions.onSwitch).toHaveBeenCalledWith(MANI.sessionToken);
    expect(actions.onSignOutOfThis).toHaveBeenCalled();
    expect(actions.onSignOutOfAll).toHaveBeenCalled();
  });

  it('holds every other choice while a switch is on its way', async () => {
    const actions = await openSheet({
      others: [MANI],
      switchingTo: MANI.sessionToken,
    });

    await fireEvent.press(screen.getByText('Add another account'));
    await fireEvent.press(screen.getByText('Sign out of all accounts'));

    expect(actions.onAdd).not.toHaveBeenCalled();
    expect(actions.onSignOutOfAll).not.toHaveBeenCalled();
  });

  it(`stops offering to add one once the phone holds ${String(MAX_SIGNED_IN_ACCOUNTS)}`, async () => {
    const others = Array.from({ length: MAX_SIGNED_IN_ACCOUNTS - 1 }, (_, index) =>
      account(`Staff ${String(index)}`, index + 10),
    );
    await openSheet({ others });

    expect(screen.queryByText('Add another account')).toBeNull();
    expect(
      screen.getByText(
        'This phone holds 8 accounts, the most it can. Sign out of one to add another.',
      ),
    ).toBeTruthy();
  });

  it('reads in Nepali', async () => {
    await renderScreen(
      <AccountSheet
        current={ADA}
        isSigningOut={false}
        onAdd={jest.fn()}
        onOpenSettings={jest.fn()}
        onSignOutOfAll={jest.fn()}
        onSignOutOfThis={jest.fn()}
        onSwitch={jest.fn()}
        others={[MANI]}
        switchingTo={null}
      />,
      'ne',
    );

    expect(screen.getByText('अर्को खाता थप्नुहोस्')).toBeTruthy();
    expect(screen.getByLabelText('Mani Manager मा बदल्नुहोस्')).toBeTruthy();
  });
});
