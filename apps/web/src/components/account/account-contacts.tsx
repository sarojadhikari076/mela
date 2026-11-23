'use client';

import { Envelope, Smartphone } from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import { accountControllerRemoveContact, attempt } from '@mela/api-client';
import type { AccountContact } from '@mela/contracts';
import { Announce, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';

import { AddContact } from './add-contact';

/** A mobile as people read it, with its country's code apart: `+977 9841000001`. */
function shown({ kind, value }: AccountContact): string {
  const nepal = /^\+977(\d+)$/.exec(value);

  return kind === 'PHONE' && nepal?.[1] !== undefined ? `+977 ${nepal[1]}` : value;
}

type RowProps = { contact: AccountContact; onRemoved: () => void };

/** One contact, and Remove, which asks once in the row itself before it goes. */
function ContactRow({ contact, onRemoved }: RowProps) {
  const t = useTranslations('account.page');
  const [isAsking, setIsAsking] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const Icon = contact.kind === 'EMAIL' ? Envelope : Smartphone;
  const { id } = contact;

  async function remove(contactId: string) {
    setIsRemoving(true);
    setError(null);

    const result = await attempt(() =>
      accountControllerRemoveContact({ client: browserApi, path: { id: contactId } }),
    );

    setIsRemoving(false);

    if (result.ok) {
      onRemoved();
    } else {
      setError(t('removeFailed'));
    }
  }

  return (
    <li className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <Icon aria-hidden className="shrink-0 text-muted" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-medium">{shown(contact)}</span>
          {id === null && <span className="text-sm text-muted">{t('signsInWith')}</span>}
        </span>
        {id !== null && !isAsking && (
          <Button
            size="sm"
            variant="tertiary"
            onPress={() => {
              setIsAsking(true);
            }}
          >
            {t('remove')}
          </Button>
        )}
      </div>
      {id !== null && isAsking && (
        <div className="flex flex-col gap-3 rounded-md bg-surface-secondary p-3">
          <div className="flex flex-col gap-1">
            <Paragraph className="font-medium">
              {t('removeTitle', { contact: shown(contact) })}
            </Paragraph>
            <Paragraph className="text-muted" size="sm">
              {t('removeBody')}
            </Paragraph>
          </div>
          {error && <Problem message={error} />}
          <div className="flex flex-wrap gap-2">
            <Button
              isPending={isRemoving}
              size="sm"
              variant="danger"
              onPress={() => void remove(id)}
            >
              {t('remove')}
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              onPress={() => {
                setIsAsking(false);
                setError(null);
              }}
            >
              {t('cancel')}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export type AccountContactsProps = { contacts: AccountContact[]; onChanged: () => void };

/** The emails and mobiles the account proved, whose orders it reaches (decision 1033). */
export function AccountContacts({ contacts, onChanged }: AccountContactsProps) {
  const t = useTranslations('account.page');
  const [isAdding, setIsAdding] = useState(false);
  const [said, setSaid] = useState('');

  return (
    <section aria-labelledby="account-contacts" className="flex flex-col gap-3">
      <Announce message={said} />
      <div className="flex flex-col gap-1">
        <Heading className="text-lg font-semibold" id="account-contacts" level={2}>
          {t('contacts')}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {t('contactsNote')}
        </Paragraph>
      </div>
      <ul className="flex flex-col divide-y divide-separator overflow-hidden rounded-lg border border-border bg-surface">
        {contacts.map((contact) => (
          <ContactRow
            key={contact.id ?? 'sign-in'}
            contact={contact}
            onRemoved={() => {
              setSaid(t('removed'));
              onChanged();
            }}
          />
        ))}
      </ul>
      {isAdding ? (
        <AddContact
          onAdded={() => {
            setIsAdding(false);
            setSaid(t('added'));
            onChanged();
          }}
          onCancel={() => {
            setIsAdding(false);
          }}
        />
      ) : (
        <Button
          className="self-start"
          variant="secondary"
          onPress={() => {
            setIsAdding(true);
          }}
        >
          {t('addContact')}
        </Button>
      )}
    </section>
  );
}
