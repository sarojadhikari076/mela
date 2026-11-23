import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { myDevicesControllerRegister } from '@mela/api-client';
import { usePushOffer } from '@mela/native/push';
import { act, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { person, setUpPhone } from '../../test/fake-auth';
import type * as FakeAuth from '../../test/fake-auth';
import { renderAppHook, testQueryClient } from '../../test/render';

import { PHONE } from './phone';
import { pushKindsFor, useRegisterThisPhone } from './push';
import { ME_QUERY } from './session';

jest.mock(
  '@mela/native/auth',
  () => jest.requireActual<typeof FakeAuth>('../../test/fake-auth').fakeAuthModule,
);

jest.mock('@mela/api-client', () => ({
  ...jest.requireActual<typeof FakeAuth>('../../test/fake-auth').fakeApiModule(),
  myDevicesControllerRegister: jest.fn(() => Promise.resolve({ data: { id: 'a-device' } })),
}));

// A build with its EAS project, as a release build is; a development build has none (doc 20).
jest.mock('expo-constants', () => ({
  expoConfig: { extra: { eas: { projectId: 'eas-project' } } },
}));

// The phone's own store, in memory: what the push offer remembers.
jest.mock('./phone', () => {
  const kept = new Map<string, string>();

  return {
    PHONE: {
      read: (name: string) => kept.get(name) ?? null,
      write: (name: string, value: string) => kept.set(name, value),
      forget: (name: string) => Promise.resolve(kept.delete(name)),
    },
  };
});

const MANI = person('Mani Manager', 2, 'ne');

const permission = (granted: boolean, canAskAgain = true) =>
  ({ granted, canAskAgain }) as Awaited<ReturnType<typeof Notifications.getPermissionsAsync>>;

async function signedInAs() {
  const queryClient = testQueryClient();

  queryClient.setQueryData(ME_QUERY, MANI);
  await renderAppHook(useRegisterThisPhone, queryClient);
}

beforeEach(async () => {
  await PHONE.forget('push-offered');
  setUpPhone(MANI);
  jest.mocked(myDevicesControllerRegister).mockClear();
  jest.mocked(Notifications.getExpoPushTokenAsync).mockClear();
});

describe('registering this phone for push (decision 1001)', () => {
  it('registers the account in use once the phone allows pushes, in its language', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));

    await signedInAs();

    await waitFor(() => {
      expect(myDevicesControllerRegister).toHaveBeenCalledWith(
        expect.objectContaining({
          body: {
            app: 'business',
            platform: 'ios',
            pushToken: 'ExponentPushToken[on-this-phone]',
            language: 'ne',
          },
        }),
      );
    });
    expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'eas-project' });
  });

  it('registers nothing on a phone that hasn’t allowed pushes', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(false));

    await signedInAs();

    await waitFor(() => {
      expect(Notifications.getPermissionsAsync).toHaveBeenCalled();
    });
    expect(Notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(myDevicesControllerRegister).not.toHaveBeenCalled();
  });
});

describe('the pushes someone is sent', () => {
  type Role = 'owner' | 'finance' | 'door_staff' | 'event_manager';
  type Offers = 'TICKETS' | 'VENUE' | 'BOTH';
  const on = (offers: Offers, ...roles: Role[]) =>
    pushKindsFor({
      memberships: roles.map((role) => ({ role, offers })) as Parameters<
        typeof pushKindsFor
      >[0]['memberships'],
    });

  it('follow their roles on every team they are on', () => {
    expect(on('VENUE', 'door_staff')).toEqual(['MORNING_FUNCTIONS']);
    expect(on('VENUE', 'finance')).toEqual(['PAYMENT_DUE', 'MORNING_FUNCTIONS']);
    expect(on('VENUE', 'door_staff', 'event_manager')).toEqual([
      'NEW_ENQUIRY',
      'MORNING_FUNCTIONS',
    ]);
    expect(on('VENUE', 'owner')).toEqual(['NEW_ENQUIRY', 'PAYMENT_DUE', 'MORNING_FUNCTIONS']);
    expect(on('VENUE')).toEqual([]);
  });

  it('follow the lines their organisation offers (decision 1016)', () => {
    // A ticket seller's owner hears of sales, sell-outs and issues, never a venue's dues.
    expect(on('TICKETS', 'owner')).toEqual(['FIRST_SALE', 'SOLD_OUT', 'NEW_ISSUE']);
    // Finance reads orders but changes no tickets and works no issues.
    expect(on('TICKETS', 'finance')).toEqual(['FIRST_SALE']);
    expect(on('BOTH', 'owner')).toHaveLength(6);
  });
});

describe('the push offer on Today', () => {
  it('waits for the lock’s offer, asks once, and is not made again', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(false));
    const queryClient = testQueryClient();
    const lockOffered = await renderAppHook(() => usePushOffer(PHONE, true), queryClient);

    await waitFor(() => {
      expect(Notifications.getPermissionsAsync).toHaveBeenCalled();
    });
    expect(lockOffered.result.current.isShown).toBe(false);

    const { result } = await renderAppHook(() => usePushOffer(PHONE, false), queryClient);

    await waitFor(() => {
      expect(result.current.isShown).toBe(true);
    });
    await act(() => {
      result.current.turnOn();
    });

    expect(result.current.isShown).toBe(false);
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
    expect((await renderAppHook(() => usePushOffer(PHONE, false))).result.current.isShown).toBe(
      false,
    );
  });

  it('isn’t made on a phone that refused, which only its Settings can change', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(false, false));
    const { result } = await renderAppHook(() => usePushOffer(PHONE, false));

    await waitFor(() => {
      expect(Notifications.getPermissionsAsync).toHaveBeenCalled();
    });
    expect(result.current.isShown).toBe(false);
  });
});
