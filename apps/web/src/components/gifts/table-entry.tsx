'use client';

import { Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { TableEntry } from '../../lib/gift-table';

import { useRupees, useWrittenAt } from './gift-words';

/**
 * The table writes rupees: palaces are in Nepal (doc 22), and a writer without `MONEY` is never
 * told the venue's currency. The ledger reads each gift's own currency from Mela.
 */
const TABLE_CURRENCY = 'NPR';

type EntryStateProps = { entry: TableEntry };

function EntryState({ entry }: EntryStateProps) {
  const t = useTranslations('gifts.table');

  if (entry.strike === 'REFUSED') {
    return (
      <Chip color="danger" size="sm" variant="soft">
        {t('strikeRefused')}
      </Chip>
    );
  }

  if (entry.strike !== null) {
    return (
      <Chip size="sm" variant="soft">
        {entry.strike === 'DONE' ? t('struck') : t('strikeWaiting')}
      </Chip>
    );
  }

  return entry.isSent ? (
    <Chip color="success" size="sm" variant="soft">
      {t('sent')}
    </Chip>
  ) : (
    <Chip color="warning" size="sm" variant="soft">
      {t('waiting')}
    </Chip>
  );
}

export type StrikeAskProps = { giver: string; onStrike: () => void; onKeep: () => void };

/** "Strike out Karki's gift?": a strike is for good, so it asks once. */
export function StrikeAsk({ giver, onStrike, onKeep }: StrikeAskProps) {
  const t = useTranslations('gifts');

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-default p-3">
      <Paragraph size="sm">{t('table.strikeAsk', { giver })}</Paragraph>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="danger" onPress={onStrike}>
          {t('table.strikeYes')}
        </Button>
        <Button size="sm" variant="tertiary" onPress={onKeep}>
          {t('form.cancel')}
        </Button>
      </div>
    </div>
  );
}

export type TableEntryRowProps = {
  entry: TableEntry;
  onChange: () => void;
  onDrop: () => void;
  onStrike: () => void;
};

/** One gift written on this phone, with what may still be done to it. */
export function TableEntryRow({ entry, onChange, onDrop, onStrike }: TableEntryRowProps) {
  const t = useTranslations('gifts');
  const rupees = useRupees(TABLE_CURRENCY);
  const { time } = useWrittenAt();
  const [isAsking, setAsking] = useState(false);
  const isStruck = entry.strike === 'DONE' || entry.strike === 'WAITING';
  const what = entry.amountMinor === null ? entry.note : rupees(entry.amountMinor);

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className={`flex min-w-0 flex-col ${isStruck ? 'line-through opacity-60' : ''}`}>
          <span className="font-medium break-words">{entry.giver}</span>
          <span className="text-sm text-muted">
            {what} · {t(`form.methods.${entry.method}`)} · {time(entry.writtenAt)}
          </span>
          {entry.amountMinor !== null && entry.note && (
            <span className="text-sm break-words text-muted">{entry.note}</span>
          )}
        </div>
        <EntryState entry={entry} />
      </div>
      {!entry.isSent && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="tertiary" onPress={onChange}>
            <Pencil aria-hidden />
            {t('table.change')}
          </Button>
          <Button size="sm" variant="tertiary" onPress={onDrop}>
            <TrashBin aria-hidden />
            {t('table.drop')}
          </Button>
        </div>
      )}
      {entry.isSent && entry.strike === null && !isAsking && (
        <Button
          className="self-start"
          size="sm"
          variant="tertiary"
          onPress={() => {
            setAsking(true);
          }}
        >
          {t('table.strike')}
        </Button>
      )}
      {isAsking && (
        <StrikeAsk
          giver={entry.giver}
          onKeep={() => {
            setAsking(false);
          }}
          onStrike={() => {
            setAsking(false);
            onStrike();
          }}
        />
      )}
    </li>
  );
}
