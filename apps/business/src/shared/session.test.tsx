import { describe, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useCurrentSession } from './session';

type SessionState = { data: object | null; isPending: boolean };

const session = { current: { data: null, isPending: true } as SessionState };

jest.mock('@mela/native/auth', () => ({
  createNativeAuth: () => ({ useSession: () => session.current }),
}));

type WrapperProps = { children: ReactNode };

function wrapper({ children }: WrapperProps) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

describe('the session this phone holds', () => {
  it('is restoring until Better Auth has first read the secure store', async () => {
    session.current = { data: null, isPending: true };
    const { result, rerender } = await renderHook(useCurrentSession, { wrapper });

    expect(result.current.isRestoring).toBe(true);

    session.current = { data: null, isPending: false };
    await rerender({});

    expect(result.current.isRestoring).toBe(false);
  });

  it('opens on the session the phone kept, while the API is still asked about it', async () => {
    session.current = { data: { user: { id: 'u' }, session: { id: 's' } }, isPending: true };
    const { result } = await renderHook(useCurrentSession, { wrapper });

    expect(result.current.isRestoring).toBe(false);
    expect(result.current.isSignedIn).toBe(true);
  });

  it('never restores again, so signing in or coming back to the app keeps every screen mounted', async () => {
    session.current = { data: null, isPending: false };
    const { result, rerender } = await renderHook(useCurrentSession, { wrapper });

    // Better Auth marks a refetch pending while no one is signed in, as when someone signs in.
    session.current = { data: null, isPending: true };
    await rerender({});

    expect(result.current.isRestoring).toBe(false);
    expect(result.current.isSignedIn).toBe(false);
  });
});
