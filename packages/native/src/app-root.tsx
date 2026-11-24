import type { NativeApp } from '@mela/contracts';
import type { DehydratedState, QueryClient, QueryKey } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';

import type { NativeAuth } from './auth';
import { AccountQueryProvider } from './cache';
import { Providers } from './providers';
import { MenuHost } from './ui/menu-host';

/** What an app's root needs to keep each account's answers in its own database (decision 994). */
export type AppRootSetup = {
  app: NativeApp;
  auth: NativeAuth;
  client: QueryClient;
  /** Whether an answer may be kept. */
  keeps: (queryKey: QueryKey) => boolean;
  /** Whose answers a cache holds. */
  ownerOf: (state: DehydratedState) => string | null;
  /** This build's version, which retires every kept answer when it changes. */
  version: string;
  /** How long kept answers last unopened, if not `CACHE_MAX_AGE` (decision 1063). */
  keptFor?: number;
  /** Whose database keeps answers while nobody is signed in, if the app keeps any then. */
  signedOutOwner?: string;
};

type AppRootProps = {
  setup: AppRootSetup;
  /** A reinstall's leftover session names an account until it's cleared; its database stays shut. */
  isClearing: boolean;
  children: ReactNode;
};

/**
 * Both apps' root (decision 994): the shared providers, and the query cache kept in the account in
 * use's encrypted database. Read from the session itself, which Better Auth restores from the
 * secure store with no signal, so an app opens offline with what it last knew.
 */
export function AppRoot({ setup, isClearing, children }: AppRootProps) {
  const { data: session } = setup.auth.useSession();

  return (
    <Providers>
      <AccountQueryProvider
        app={setup.app}
        client={setup.client}
        keeps={setup.keeps}
        ownerOf={setup.ownerOf}
        signedOutOwner={setup.signedOutOwner}
        userId={isClearing ? null : (session?.user.id ?? null)}
        keptFor={setup.keptFor}
        version={setup.version}
      >
        {children}
      </AccountQueryProvider>
      {/* Android's menus as Material's bottom sheet, mounted once for every screen (1081). */}
      {Platform.OS === 'android' && <MenuHost />}
    </Providers>
  );
}
