'use client';

import { Button, Skeleton } from '@heroui/react';
import { Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useEffectEvent, useState, type ReactNode } from 'react';

import { usePathname, useRouter } from '../../../i18n/navigation';
import { readBuyerSession, type BuyerSession } from '../../../lib/buyer-auth';

import { MeNav, MePhoneBar } from './me-nav';
import { MeProvider } from './me-session';

type Session =
  | { state: 'loading' }
  | { state: 'signedOut' }
  | { state: 'unreachable' }
  | { state: 'ready'; session: BuyerSession };

/**
 * Who is signed in to the storefront, read in the browser and again when it changes. Only a read
 * made now sends someone to sign in: Next.js keeps a route's state after it is left, so a shell
 * shown again can still hold the "signed out" it read before the person signed in, and acting on
 * that sent a family who had just signed in back to the sign-in page.
 */
function useSession(onSignedOut: () => void) {
  const [session, setSession] = useState<Session>({ state: 'loading' });
  const [tries, setTries] = useState(0);
  const signedOut = useEffectEvent(onSignedOut);

  useEffect(() => {
    let isCurrent = true;

    void readBuyerSession()
      .then((read): Session =>
        read === null ? { state: 'signedOut' } : { state: 'ready', session: read },
      )
      .catch((): Session => ({ state: 'unreachable' }))
      .then((next) => {
        if (!isCurrent) {
          return;
        }

        setSession(next);

        if (next.state === 'signedOut') {
          signedOut();
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [tries]);

  // Read again only when asked, as after the name changes: signing out leaves `/me` by itself,
  // and closing the account keeps its last page to say what was erased.
  const reload = useCallback(() => {
    setTries((count) => count + 1);
  }, []);

  return { session, reload };
}

function PageSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-6">
      <Skeleton className="h-9 w-64 rounded-md" />
      <Skeleton className="h-36 w-full rounded-lg" />
      <Skeleton className="h-24 w-full rounded-lg" />
    </div>
  );
}

export type MeShellProps = { children: ReactNode };

/**
 * The storefront's signed-in area (ADR 0015): Home, Functions, Invitations, Contacts, Tickets and
 * Account, inside the site's own header and footer, so a family, a guest or a buyer is on one
 * Mela, as in the app. A nav down the side from `md`, a bar of tabs on a phone. The pages are the
 * same for everyone and filled in the browser; signed out, they ask to sign in and come back.
 */
export function MeShell({ children }: MeShellProps) {
  const t = useTranslations('me');
  const router = useRouter();
  const pathname = usePathname();
  const { session, reload } = useSession(() => {
    router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
  });

  return (
    <>
      <div className="mx-auto w-full max-w-site flex-1 px-4 py-6 sm:px-8 sm:py-10 md:grid md:grid-cols-[11rem_minmax(0,1fr)] md:gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <MeNav />
        <main className="flex min-w-0 flex-col gap-6">
          {session.state === 'ready' ? (
            <MeProvider reloadSession={reload} session={session.session}>
              {children}
            </MeProvider>
          ) : session.state === 'unreachable' ? (
            <div className="flex flex-col items-start gap-3">
              <Problem message={t('unreachable')} />
              <Button size="sm" variant="secondary" onPress={reload}>
                {t('retry')}
              </Button>
            </div>
          ) : (
            <PageSkeleton />
          )}
        </main>
      </div>
      <MePhoneBar />
    </>
  );
}
