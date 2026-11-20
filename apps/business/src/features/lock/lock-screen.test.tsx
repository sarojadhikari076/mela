import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { LockOffer } from './lock-offer';
import { LockScreen } from './lock-screen';

describe('the lock screen', () => {
  it('says how to unlock, and unlocks', async () => {
    const onUnlock = jest.fn();

    await renderScreen(
      <LockScreen methodName="Face ID" onSignOut={jest.fn()} onUnlock={onUnlock} />,
    );
    await fireEvent.press(screen.getByText('Unlock'));

    expect(screen.getByText('Mela Business is locked')).toBeTruthy();
    expect(screen.getByText('Unlock with Face ID to carry on.')).toBeTruthy();
    expect(onUnlock).toHaveBeenCalled();
  });

  it('lets the person sign out instead', async () => {
    const onSignOut = jest.fn();

    await renderScreen(
      <LockScreen methodName="Face ID" onSignOut={onSignOut} onUnlock={jest.fn()} />,
    );
    await fireEvent.press(screen.getByText('Sign out'));

    expect(onSignOut).toHaveBeenCalled();
  });

  it('leaves only signing out once the phone has no screen lock', async () => {
    await renderScreen(<LockScreen methodName={null} onSignOut={jest.fn()} onUnlock={jest.fn()} />);

    expect(screen.queryByText('Unlock')).toBeNull();
    expect(
      screen.getByText(
        'This phone no longer has a screen lock. Sign out, then sign in with your password.',
      ),
    ).toBeTruthy();
  });
});

describe('the offer of the app lock', () => {
  it('names the way the phone unlocks, and turns the lock on', async () => {
    const onTurnOn = jest.fn();

    await renderScreen(
      <LockOffer methodName="your fingerprint" onDismiss={jest.fn()} onTurnOn={onTurnOn} />,
    );
    await fireEvent.press(screen.getByText('Turn on'));

    expect(screen.getByText('Lock Mela Business with your fingerprint?')).toBeTruthy();
    expect(onTurnOn).toHaveBeenCalled();
  });

  it('can be put off', async () => {
    const onDismiss = jest.fn();

    await renderScreen(
      <LockOffer methodName="Face ID" onDismiss={onDismiss} onTurnOn={jest.fn()} />,
    );
    await fireEvent.press(screen.getByText('Not now'));

    expect(onDismiss).toHaveBeenCalled();
  });
});
