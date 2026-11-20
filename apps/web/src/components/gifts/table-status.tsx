'use client';

import { CircleCheck, CircleExclamation, CloudSlash } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { Sending } from './use-gift-table';

export type SendingStatusProps = { sending: Sending; waiting: number };

/** Where the gifts are: all with Mela, kept here for signal, or stopped until someone acts. */
export function SendingStatus({ sending, waiting }: SendingStatusProps) {
  const t = useTranslations('gifts.table');

  if (sending.state === 'refused') {
    return (
      <Paragraph
        className="flex items-start gap-2 text-danger-soft-foreground"
        role="status"
        size="sm"
      >
        <CircleExclamation aria-hidden className="mt-0.5 shrink-0" />
        {t('refused', { count: waiting })}
      </Paragraph>
    );
  }

  if (waiting === 0) {
    return (
      <Paragraph
        className="flex items-center gap-2 text-success-soft-foreground"
        role="status"
        size="sm"
      >
        <CircleCheck aria-hidden className="shrink-0" />
        {t('allSent')}
      </Paragraph>
    );
  }

  const key = { needsProof: 'needsProof', offline: 'offline', idle: 'sending' } as const;

  return (
    <Paragraph className="flex items-start gap-2" role="status" size="sm">
      <CloudSlash aria-hidden className="mt-0.5 shrink-0 text-muted" />
      {t(key[sending.state], { count: waiting })}
    </Paragraph>
  );
}

export type TableSignOutProps = { waiting: number; onSignOut: () => Promise<void> };

/** Signing out deletes everything written here, so it says so when anything hasn't been sent. */
export function TableSignOut({ waiting, onSignOut }: TableSignOutProps) {
  const t = useTranslations('gifts.table');
  const [isAsking, setAsking] = useState(false);

  if (isAsking) {
    return (
      <div className="flex flex-col gap-2 rounded-xl bg-danger-soft p-3">
        <Paragraph size="sm">{t('signOutAsk', { count: waiting })}</Paragraph>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="danger" onPress={() => void onSignOut()}>
            {t('signOutYes')}
          </Button>
          <Button
            size="sm"
            variant="tertiary"
            onPress={() => {
              setAsking(false);
            }}
          >
            {t('keepWriting')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Button
      className="self-start"
      size="sm"
      variant="tertiary"
      onPress={() => {
        if (waiting > 0) {
          setAsking(true);
        } else {
          void onSignOut();
        }
      }}
    >
      {t('signOut')}
    </Button>
  );
}
