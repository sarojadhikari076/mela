'use client';

import { ArrowRightFromSquare, ChevronRight, House } from '@gravity-ui/icons';
import { Button, Heading, Paragraph, Skeleton } from '@heroui/react';
import type { AccountDeletion, AccountFamilySessions } from '@mela/contracts';
import { EmptyState, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Link, useRouter } from '../../i18n/navigation';
import { signOutBuyer } from '../../lib/buyer-auth';
import { forgetFamilySession, saveFamilySession } from '../family/family-session';
import { Orders } from '../found-orders';

import { AccountContacts } from './account-contacts';
import { YourData } from './account-data';
import { AccountName } from './account-name';
import { useAccount, type AccountData } from './use-account';

const SECTION_TITLE = 'text-lg font-semibold';

type TicketsProps = { orders: AccountData['orders'] };

/** Every order on the account's proved contacts, newest first, each opening its tickets. */
function MyTickets({ orders }: TicketsProps) {
  const t = useTranslations('account.page');

  return (
    <section aria-labelledby="account-tickets" className="flex flex-col gap-3">
      <Heading className={SECTION_TITLE} id="account-tickets" level={2}>
        {t('tickets')}
      </Heading>
      {orders.length > 0 ? (
        <Orders orders={orders} />
      ) : (
        <EmptyState
          action={
            <Link className="font-medium underline underline-offset-2" href="/events">
              {t('browse')}
            </Link>
          }
          title={t('noTickets')}
        >
          {t('noTicketsBody')}
        </EmptyState>
      )}
    </section>
  );
}

type FunctionsProps = { families: AccountFamilySessions['items'] };

/**
 * A family page for each proved mobile a palace booking knows (decision 923): its session is kept
 * as a texted code would keep it, and the family's own page opens with no code of its own.
 */
function MyFunctions({ families }: FunctionsProps) {
  const t = useTranslations('account.page');
  const router = useRouter();

  return (
    <section aria-labelledby="account-functions" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Heading className={SECTION_TITLE} id="account-functions" level={2}>
          {t('functions')}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {t('functionsNote')}
        </Paragraph>
      </div>
      <ul className="flex flex-col divide-y divide-separator overflow-hidden rounded-lg border border-border bg-surface">
        {families.map(({ phone, token, expiresAt }) => (
          <li key={phone}>
            <button
              className="flex w-full items-center gap-3 p-4 text-start transition-colors hover:bg-surface-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
              type="button"
              onClick={() => {
                saveFamilySession({ token, expiresAt });
                router.push('/f');
              }}
            >
              <House aria-hidden className="shrink-0 text-muted" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold">{t('openFunctions')}</span>
                <span className="text-sm text-muted">{t('bookedWith', { phone })}</span>
              </span>
              <ChevronRight aria-hidden className="shrink-0 text-muted" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

type ReadyProps = {
  data: AccountData;
  onChanged: () => void;
  onDeleted: (result: AccountDeletion) => void;
};

function Ready({ data, onChanged, onDeleted }: ReadyProps) {
  const t = useTranslations('account.page');
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const { session, contacts, orders, families } = data;
  const signsInWith = contacts.find(({ id }) => id === null);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Heading className="text-2xl font-bold" level={1}>
            {t('title')}
          </Heading>
          <Paragraph className="text-muted">
            {t('signedInAs', { who: contacts[0]?.value ?? session.user.email })}
          </Paragraph>
        </div>
        <AccountName name={session.user.name} onSaved={onChanged} />
      </div>
      <MyTickets orders={orders} />
      {families.length > 0 && <MyFunctions families={families} />}
      <AccountContacts contacts={contacts} onChanged={onChanged} />
      {signsInWith && <YourData signsInWith={signsInWith} onDeleted={onDeleted} />}
      <Button
        className="self-start"
        isPending={isSigningOut}
        variant="secondary"
        onPress={() => {
          setIsSigningOut(true);
          // A family's proof this account opened goes too, so the next person here finds nothing.
          forgetFamilySession();
          void signOutBuyer()
            .catch(() => null)
            .then(() => {
              router.replace('/');
              router.refresh();
            });
        }}
      >
        <ArrowRightFromSquare aria-hidden />
        {t('signOut')}
      </Button>
    </div>
  );
}

type DeletedProps = { result: AccountDeletion };

/** The account is gone (decision 1048): what no longer carries the buyer's name, and the way out. */
function Deleted({ result }: DeletedProps) {
  const t = useTranslations('account.data');

  return (
    <div className="flex flex-col gap-4">
      <Heading className="text-2xl font-bold" level={1}>
        {t('deleted')}
      </Heading>
      <Paragraph className="text-muted">
        {result.orders === 0
          ? t('deletedNothing')
          : t('deletedBody', {
              orders: t('orders', { count: result.orders }),
              tickets: t('tickets', { count: result.tickets }),
            })}
      </Paragraph>
      <Link className="self-start font-medium underline underline-offset-2" href="/">
        {t('home')}
      </Link>
    </div>
  );
}

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-6">
      <Skeleton className="h-8 w-48 rounded-md" />
      <Skeleton className="h-5 w-64 rounded-md" />
      <Skeleton className="h-40 w-full rounded-lg" />
      <Skeleton className="h-28 w-full rounded-lg" />
    </div>
  );
}

/**
 * The signed-in buyer's account on the storefront (decision 1046): their tickets, their family's
 * functions, the contacts that reach them, their name, and signing out. Signed out, it's sign-in.
 */
export function AccountPage() {
  const t = useTranslations('account.page');
  const router = useRouter();
  const { loaded, reload } = useAccount();
  const [deleted, setDeleted] = useState<AccountDeletion | null>(null);

  useEffect(() => {
    if (loaded.state === 'signedOut') {
      router.replace('/sign-in?next=/account');
    }
  }, [loaded.state, router]);

  if (deleted !== null) {
    return <Deleted result={deleted} />;
  }

  if (loaded.state === 'ready') {
    return (
      <Ready
        data={loaded.data}
        onChanged={reload}
        onDeleted={(result) => {
          setDeleted(result);
          // The account and its sessions are gone; this clears the browser's cookies and the
          // family proof it opened, so nothing here still looks signed in.
          forgetFamilySession();
          void signOutBuyer().catch(() => null);
        }}
      />
    );
  }

  if (loaded.state === 'unreachable') {
    return (
      <div className="flex flex-col gap-4">
        <Heading className="text-2xl font-bold" level={1}>
          {t('title')}
        </Heading>
        <Problem message={t('loadFailed')} />
        <Button className="self-start" variant="secondary" onPress={reload}>
          {t('retry')}
        </Button>
      </div>
    );
  }

  return <Loading />;
}
