import { jest } from '@jest/globals';
import type { CurrentUser, Language } from '@mela/contracts';

/*
 * Better Auth's client on a phone, as far as the account hooks use it, over a phone whose sessions
 * a test sets up and the fake calls move as the API does (decision 991). A test mocks
 * `@mela/native/auth` with `fakeAuthClient` and `@mela/api-client`'s `meControllerMe` with `me`.
 */

type Failure = { status: number; statusText: string; message?: string };
type Answer = { data?: unknown; error: Failure | null };
type Call = (body: Record<string, string>) => Promise<Answer>;

/** Someone with an account, as `GET /v1/me` describes them. */
export function person(name: string, number: number, language: Language = 'en'): CurrentUser {
  return {
    id: `019a0000-0000-7000-8000-${String(number).padStart(12, '0')}`,
    name,
    email: `${(name.split(' ')[0] ?? name).toLowerCase()}@mela.com`,
    activeOrganizationId: null,
    hasPassword: true,
    twoFactor: { enabled: false, enforced: false },
    platformRole: null,
    language,
    memberships: [],
    viewing: null,
  };
}

export const tokenOf = (someone: CurrentUser) => `token-${someone.id}`;

const sessionOf = (someone: CurrentUser) => ({
  session: { token: tokenOf(someone) },
  user: someone,
});

const UNAUTHORIZED: Failure = { status: 401, statusText: 'Unauthorized' };

/**
 * The accounts signed in on the phone, the one in use (null between two steps), and those whose
 * sessions the API has stopped taking, as after a sign-out from the dashboard's devices.
 */
export const fakePhone = {
  inUse: null as CurrentUser | null,
  signedIn: [] as CurrentUser[],
  refused: new Set<string>(),
};

export const fakeAuthClient = {
  useSession: () => ({ data: fakePhone.inUse && sessionOf(fakePhone.inUse), isPending: false }),
  signIn: { email: jest.fn<Call>() },
  twoFactor: { verifyTotp: jest.fn<Call>(), verifyBackupCode: jest.fn<Call>() },
  multiSession: {
    listDeviceSessions: jest.fn(() =>
      Promise.resolve<Answer>({ data: fakePhone.signedIn.map(sessionOf), error: null }),
    ),
    setActive: jest.fn<Call>(),
    revoke: jest.fn<Call>(),
  },
  organization: { setActive: jest.fn<Call>() },
  signOut: jest.fn(() => {
    fakePhone.inUse = null;
    fakePhone.signedIn = [];

    return Promise.resolve<Answer>({ data: { success: true }, error: null });
  }),
};

/** Who `GET /v1/me` says the phone is signed in as, or its refusal with nobody in use. */
export function me(): Promise<{ data?: CurrentUser; response: { ok: boolean; status: number } }> {
  return Promise.resolve(
    fakePhone.inUse && !fakePhone.refused.has(fakePhone.inUse.id)
      ? { data: fakePhone.inUse, response: { ok: true, status: 200 } }
      : { response: { ok: false, status: 401 } },
  );
}

/** Signs `inUse` and the others in on the phone, and has the calls behave as the API does. */
export function setUpPhone(inUse: CurrentUser | null, ...others: CurrentUser[]): void {
  fakePhone.inUse = inUse;
  fakePhone.signedIn = [...(inUse ? [inUse] : []), ...others];
  fakePhone.refused.clear();

  fakeAuthClient.signIn.email.mockReset();
  fakeAuthClient.twoFactor.verifyTotp.mockReset();
  fakeAuthClient.multiSession.listDeviceSessions.mockClear();
  fakeAuthClient.multiSession.setActive.mockReset().mockImplementation(({ sessionToken }) => {
    const found = fakePhone.signedIn.find((someone) => tokenOf(someone) === sessionToken);

    fakePhone.inUse = found ?? fakePhone.inUse;

    return Promise.resolve(found ? { data: {}, error: null } : { error: UNAUTHORIZED });
  });
  fakeAuthClient.organization.setActive.mockReset().mockImplementation(({ organizationId }) => {
    const member = fakePhone.inUse?.memberships.some(({ id }) => id === organizationId);

    if (fakePhone.inUse && member && organizationId) {
      fakePhone.inUse = { ...fakePhone.inUse, activeOrganizationId: organizationId };
    }

    return Promise.resolve(member ? { data: {}, error: null } : { error: UNAUTHORIZED });
  });
  fakeAuthClient.multiSession.revoke.mockReset().mockImplementation(({ sessionToken }) => {
    fakePhone.signedIn = fakePhone.signedIn.filter((someone) => tokenOf(someone) !== sessionToken);
    fakePhone.inUse = fakePhone.signedIn[0] ?? null;

    return Promise.resolve({ data: { status: true }, error: null });
  });
}

/** The password signs `someone` in beside the others, as the API does without two-step. */
export function signsInAs(someone: CurrentUser): void {
  fakeAuthClient.signIn.email.mockImplementationOnce(() => {
    fakePhone.signedIn = [...fakePhone.signedIn, someone];
    fakePhone.inUse = someone;

    return Promise.resolve({ data: { user: someone }, error: null });
  });
}

/** The password is right and two-step asks for a code, putting the account in use aside. */
export function asksForACode(): void {
  fakeAuthClient.signIn.email.mockImplementationOnce(() => {
    fakePhone.inUse = null;

    return Promise.resolve({ data: { twoFactorRedirect: true }, error: null });
  });
}

/** `@mela/native/auth` for a test's `jest.mock`, its client this fake. */
export const fakeAuthModule = { createNativeAuth: () => fakeAuthClient };

/** `@mela/api-client` for a test's `jest.mock`, its `GET /v1/me` answered by this fake phone. */
export function fakeApiModule(): object {
  return { ...jest.requireActual<object>('@mela/api-client'), meControllerMe: me };
}
