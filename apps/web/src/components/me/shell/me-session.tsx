'use client';

import { createContext, use, type ReactNode } from 'react';

import type { BuyerSession } from '../../../lib/buyer-auth';

export type MeValue = {
  session: BuyerSession;
  /** Reads who is signed in again, after the name changes. */
  reloadSession: () => void;
};

const MeContext = createContext<MeValue | null>(null);

export type MeProviderProps = MeValue & { children: ReactNode };

export function MeProvider({ session, reloadSession, children }: MeProviderProps) {
  return <MeContext value={{ session, reloadSession }}>{children}</MeContext>;
}

/** Who is signed in, for a page of `/me`, which renders only once the shell knows. */
export function useMe(): MeValue {
  const value = use(MeContext);

  if (!value) {
    throw new Error('useMe is for the pages inside /me.');
  }

  return value;
}
