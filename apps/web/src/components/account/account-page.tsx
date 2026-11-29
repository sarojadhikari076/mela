'use client';

import { ArrowRightFromSquare } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import { accountControllerListContacts } from '@mela/api-client';
import { accountContactListSchema, type AccountDeletion } from '@mela/contracts';
import { PageTitle } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Link, useRouter } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';
import { signOutBuyer } from '../../lib/buyer-auth';
import { forgetFamilySession } from '../family/family-session';
import { useMe } from '../me/shell/me-session';
import { ReadStates } from '../me/ui/read-states';
import { useRead } from '../me/use-read';

import { AccountContacts } from './account-contacts';
import { YourData } from './account-data';
import { AccountName } from './account-name';

type DeletedProps = { result: AccountDeletion };

/** The account is gone (decision 1048): what no longer carries the buyer's name, and the way out. */
function Deleted({ result }: DeletedProps) {
  const t = useTranslations('account.data');

  return (
    <div className="flex flex-col gap-4">
      <PageTitle density="public">{t('deleted')}</PageTitle>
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

/**
 * The account's own settings in `/me` (decision 1046, ADR 0015): its name, the emails and mobiles
 * it proved, which reach its tickets, functions and invitations, its data, and signing out.
 */
export function AccountPage() {
  const t = useTranslations('account.page');
  const router = useRouter();
  const { session, reloadSession } = useMe();
  const [deleted, setDeleted] = useState<AccountDeletion | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const read = useRead(
    'account-contacts',
    () => accountControllerListContacts({ client: browserApi }),
    (data) => accountContactListSchema.parse(data).items,
  );

  if (deleted !== null) {
    return <Deleted result={deleted} />;
  }

  return (
    <div className="flex max-w-2xl flex-col gap-10">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <PageTitle density="public">{t('title')}</PageTitle>
          <Paragraph className="text-muted">
            {t('signedInAs', { who: read.data?.[0]?.value ?? session.user.email })}
          </Paragraph>
        </div>
        <AccountName name={session.user.name} onSaved={reloadSession} />
      </div>
      <ReadStates read={read}>
        {(contacts) => {
          const signsInWith = contacts.find(({ id }) => id === null);

          return (
            <>
              <AccountContacts contacts={contacts} onChanged={read.reload} />
              {signsInWith && (
                <YourData
                  signsInWith={signsInWith}
                  onDeleted={(result) => {
                    setDeleted(result);
                    // The account and its sessions are gone; this clears the browser's cookies
                    // and the family proof it opened, so nothing here still looks signed in.
                    forgetFamilySession();
                    void signOutBuyer().catch(() => null);
                  }}
                />
              )}
            </>
          );
        }}
      </ReadStates>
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
