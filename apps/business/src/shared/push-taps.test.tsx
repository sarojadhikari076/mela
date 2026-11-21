import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { FEATURES, type CurrentUser, type FeatureMap } from '@mela/contracts';
import { waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { fakeAuthClient, fakePhone, person, setUpPhone } from '../../test/fake-auth';
import type * as FakeAuth from '../../test/fake-auth';
import { renderAppHook, testQueryClient } from '../../test/render';

import { useOpenTappedPush } from './push-taps';
import { ME_QUERY } from './session';

jest.mock(
  '@mela/native/auth',
  () => jest.requireActual<typeof FakeAuth>('../../test/fake-auth').fakeAuthModule,
);

jest.mock('@mela/api-client', () =>
  jest.requireActual<typeof FakeAuth>('../../test/fake-auth').fakeApiModule(),
);

const mockPush = jest.fn();
const mockDismissAll = jest.fn();

// A sheet is open over the tabs, as the account sheet can be when a push is tapped.
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, canDismiss: () => true, dismissAll: mockDismissAll }),
}));

const UTSAV = '019a0000-0000-7000-8000-0000000000a1';
const DHUN = '019a0000-0000-7000-8000-0000000000a2';

/** Someone on these teams, as `GET /v1/me` lists them, working in the first. */
const withTeams = (someone: CurrentUser, ...organizations: string[]): CurrentUser => ({
  ...someone,
  activeOrganizationId: organizations[0] ?? null,
  memberships: organizations.map((id) => ({
    id,
    name: id === UTSAV ? 'Utsav Party Palace' : 'Dhun Live',
    slug: id,
    brandColor: 'RED',
    currency: 'NPR',
    offers: 'VENUE',
    country: 'NP',
    timeZone: 'Asia/Kathmandu',
    supportEmail: '',
    supportPhone: '',
    termsVersion: null,
    role: 'admin',
    suspension: null,
    features: Object.fromEntries(FEATURES.map((feature) => [feature, true])) as FeatureMap,
  })),
});

const ADA = withTeams(person('Ada Admin', 1), DHUN, UTSAV);
const MANI = withTeams(person('Mani Manager', 2, 'ne'), UTSAV);

/** The phone tells the app a push was tapped, carrying what the API put in it. */
function tapped(data: unknown): void {
  jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue({
    actionIdentifier: Notifications.DEFAULT_ACTION_IDENTIFIER,
    notification: { request: { content: { data } } },
  } as ReturnType<typeof Notifications.useLastNotificationResponse>);
}

async function openTapped(data: unknown) {
  const queryClient = testQueryClient();

  queryClient.setQueryData(ME_QUERY, fakePhone.inUse);
  tapped(data);
  await renderAppHook(useOpenTappedPush, queryClient);
}

beforeEach(() => {
  setUpPhone(ADA, MANI);
  mockPush.mockClear();
  mockDismissAll.mockClear();
  jest.mocked(Notifications.clearLastNotificationResponse).mockClear();
});

describe('a tapped push (decision 1001)', () => {
  it('opens its screen in the organisation it is about, once', async () => {
    await openTapped({ userId: ADA.id, organizationId: UTSAV, path: '/booking/abc-123' });

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/booking/abc-123');
    });
    expect(mockDismissAll).toHaveBeenCalled();
    expect(fakeAuthClient.organization.setActive).toHaveBeenCalledWith({ organizationId: UTSAV });
    expect(fakePhone.inUse?.activeOrganizationId).toBe(UTSAV);
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
  });

  it('switches first to the account on this phone it was sent to', async () => {
    await openTapped({ userId: MANI.id, organizationId: UTSAV, path: '/functions' });

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/functions');
    });
    expect(fakePhone.inUse?.id).toBe(MANI.id);
  });

  it('opens nothing for an account no longer signed in here', async () => {
    await openTapped({
      userId: person('Gone Away', 3).id,
      organizationId: UTSAV,
      path: '/functions',
    });

    await waitFor(() => {
      expect(fakeAuthClient.multiSession.listDeviceSessions).toHaveBeenCalled();
    });
    expect(fakePhone.inUse?.id).toBe(ADA.id);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('opens nothing for a team the account has left', async () => {
    await openTapped({ userId: MANI.id, organizationId: DHUN, path: '/money' });

    await waitFor(() => {
      expect(fakeAuthClient.organization.setActive).toHaveBeenCalled();
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('ignores anything that isn’t one of Mela’s, or a link out', async () => {
    await openTapped({ userId: ADA.id, organizationId: UTSAV, path: 'https://evil.example' });
    await openTapped({ hello: 'world' });

    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
    expect(fakeAuthClient.organization.setActive).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
