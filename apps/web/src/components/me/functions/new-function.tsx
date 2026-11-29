'use client';

import { accountControllerListContacts } from '@mela/api-client';
import { accountContactListSchema } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import { browserApi } from '../../../lib/browser-api';
import { PageHeader } from '../ui/page-header';
import { ReadStates } from '../ui/read-states';
import { useRead } from '../use-read';

import { AddMobile } from './add-mobile';
import { StartFunction } from './function-start';

/**
 * Starting a function. Its host is a mobile (decision 1124), so an account with none proves one
 * first, on this page, and then sees the function's form.
 */
export function NewFunction() {
  const t = useTranslations('functions');
  const mobiles = useRead(
    'account-contacts',
    () => accountControllerListContacts({ client: browserApi }),
    (data) =>
      accountContactListSchema
        .parse(data)
        .items.filter(({ kind }) => kind === 'PHONE')
        .map(({ value }) => value),
  );

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title={t('start')} />
      <ReadStates read={mobiles}>
        {(proved) =>
          proved.length === 0 ? <AddMobile onAdded={mobiles.reload} /> : <StartFunction />
        }
      </ReadStates>
    </div>
  );
}
