import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';
import type { ReachedFunction } from '../../shared/family/reach';

import { FunctionsScreen, type FunctionsScreenProps } from './functions-screen';

const TODAY = '2026-11-23';

const fn = (familyName: string, date: string): ReachedFunction => ({
  id: familyName,
  venueName: 'Utsav Party Palace',
  familyName,
  occasion: 'WEDDING',
  status: 'CONFIRMED',
  date,
  hallName: 'Grand Hall',
  shiftName: 'Evening',
  startMinute: 1_020,
  endMinute: 1_320,
  access: { role: 'HOST', name: null, permissions: [] },
  proof: { phone: '+9779841000001', token: 'proof', expiresAt: '2026-11-30T00:00:00Z' },
});

function show(props: Partial<FunctionsScreenProps>) {
  const handlers = {
    onOpen: jest.fn(),
    onProve: jest.fn(),
    onSignIn: jest.fn(),
    onAddMobile: jest.fn(),
    onForget: jest.fn(),
    onRetry: jest.fn(),
  };

  return {
    handlers,
    render: () =>
      renderScreen(
        <FunctionsScreen
          functions={[]}
          hasKeptProofs={false}
          isReading={false}
          isSignedIn={false}
          isUnreachable={false}
          today={TODAY}
          {...handlers}
          {...props}
        />,
      ),
  };
}

describe('the Functions tab (doc 23’s B5)', () => {
  it('offers a code to the venue’s number, and signing in, on a phone with no numbers', async () => {
    const { handlers, render } = show({});

    await render();
    await fireEvent.press(screen.getByText('Open with my mobile'));
    await fireEvent.press(screen.getByText('Sign in'));

    expect(handlers.onProve).toHaveBeenCalled();
    expect(handlers.onSignIn).toHaveBeenCalled();
  });

  it('lists what the numbers reach, coming up before past, each a tap from its page', async () => {
    const { handlers, render } = show({
      hasKeptProofs: true,
      functions: [fn('Karki family', '2026-10-01'), fn('Shrestha family', '2026-11-30')],
    });

    await render();

    expect(screen.getByText('Coming up')).toBeTruthy();
    expect(screen.getByText('Past')).toBeTruthy();

    await fireEvent.press(screen.getByText('Shrestha family'));

    expect(handlers.onOpen).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'Shrestha family' }),
    );
    expect(screen.getByText('Forget the numbers on this phone')).toBeTruthy();
  });

  it('asks a signed-in account with no functions to add the venue’s number', async () => {
    const { handlers, render } = show({ isSignedIn: true });

    await render();
    await fireEvent.press(screen.getByText('Add a mobile'));

    expect(handlers.onAddMobile).toHaveBeenCalled();
  });
});
