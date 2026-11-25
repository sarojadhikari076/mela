'use client';

import { Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Paragraph, toast } from '@heroui/react';
import { attempt, contactsControllerRemove } from '@mela/api-client';
import { languageOf, type ContactDetail, type ContactInvitation } from '@mela/contracts';
import { adDay, bsDate, digitsIn } from '@mela/i18n';
import { ConfirmSheet } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { Panel } from '../../shared/panel';
import { PageHeader } from '../../shared/shell/page-header';
import { TextLink } from '../../shared/text-link';

import { ContactSheet } from './contact-sheet';

type InvitationRowProps = { invitation: ContactInvitation };

/** One function: its name and day, and how many of those invited said they are coming. */
function InvitationRow({ invitation }: InvitationRowProps) {
  const t = useTranslations('contacts.detail');
  const functions = useTranslations('functions');
  const language = languageOf(useLocale());
  const { occasionId, title, kind, date, invited, coming } = invitation;

  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
      <span className="flex min-w-0 flex-col gap-0.5">
        <TextLink className="font-medium" href={`/mine/functions/${occasionId}` as Route}>
          {title || functions(`kind.${kind}`)}
        </TextLink>
        <span className="text-sm text-muted">
          {date === null ? t('noDay') : `${bsDate(date, language)} · ${adDay(date, language)}`}
        </span>
      </span>
      <span className="text-sm">
        {coming === null
          ? t('noAnswer')
          : t('of', {
              coming: t('coming', { count: coming, shown: digitsIn(coming, language) }),
              invited: digitsIn(invited, language),
            })}
      </span>
    </li>
  );
}

export type ContactViewProps = { detail: ContactDetail };

/**
 * One contact (ADR 0014, A4): how many it usually invites, its mobile and tags, changing or
 * removing it, and every function of the account's it was invited to, with the answer.
 */
export function ContactView({ detail: { contact, invitations } }: ContactViewProps) {
  const t = useTranslations('contacts');
  const language = languageOf(useLocale());
  const router = useRouter();
  const sayProblem = useProblem();
  const [sheet, setSheet] = useState<'edit' | 'remove' | null>(null);
  const [isRemoving, setRemoving] = useState(false);
  const facts = [
    t('detail.facts', {
      people: t('people', { count: contact.invited, shown: digitsIn(contact.invited, language) }),
    }),
    contact.phone,
    contact.tags.join(', ') || null,
  ]
    .filter((part) => part !== null)
    .join(' · ');

  const remove = async () => {
    setRemoving(true);

    const result = await attempt(() =>
      contactsControllerRemove({ client: browserApi, path: { contactId: contact.id } }),
    );

    setRemoving(false);

    if (!result.ok) {
      toast.danger(sayProblem(result));
      return;
    }

    router.push('/mine/contacts');
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        actions={
          <>
            <Button
              variant="secondary"
              onPress={() => {
                setSheet('edit');
              }}
            >
              <Pencil aria-hidden />
              {t('detail.edit')}
            </Button>
            <Button
              variant="danger-soft"
              onPress={() => {
                setSheet('remove');
              }}
            >
              <TrashBin aria-hidden />
              {t('detail.remove')}
            </Button>
          </>
        }
        description={facts}
        title={contact.name}
      />
      <Panel className="max-w-3xl" title={t('detail.invitedTo')}>
        {invitations.length === 0 ? (
          <Paragraph className="text-muted" size="sm">
            {t('detail.notInvited')}
          </Paragraph>
        ) : (
          <ul className="flex flex-col divide-y divide-separator">
            {invitations.map((invitation) => (
              <InvitationRow key={invitation.occasionId} invitation={invitation} />
            ))}
          </ul>
        )}
      </Panel>
      {sheet === 'edit' && (
        <ContactSheet
          contact={contact}
          onClose={() => {
            setSheet(null);
          }}
        />
      )}
      {sheet === 'remove' && (
        <ConfirmSheet
          cancel={t('detail.keep')}
          confirm={t('detail.remove')}
          isPending={isRemoving}
          status="danger"
          title={t('detail.removeTitle', { name: contact.name })}
          onClose={() => {
            setSheet(null);
          }}
          onConfirm={() => void remove()}
        >
          <Paragraph>{t('detail.removeBody')}</Paragraph>
        </ConfirmSheet>
      )}
    </div>
  );
}
