'use client';

import { Ellipsis } from '@gravity-ui/icons';
import {
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  Paragraph,
} from '@heroui/react';
import type { EarlierGift, GiftEntry } from '@mela/contracts';
import { IconButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import type { GiftFields } from '../../lib/gift-table';
import { bsDay } from '../../lib/palace-dates';

import { GiftForm } from './gift-form';
import { useRupees, useWrittenAt } from './gift-words';
import { StrikeAsk } from './table-entry';

type EarlierProps = { earlier: readonly EarlierGift[]; currency: string };

/** One earlier gift between the family and a household, in the page's words. */
function useEarlierLine(currency: string) {
  const t = useTranslations('gifts.ledger');
  const methods = useTranslations('gifts.form.methods');
  const occasions = useTranslations('family.occasion');
  const rupees = useRupees(currency);
  const { language } = useWrittenAt();

  return (gift: EarlierGift) => {
    const what =
      gift.amountMinor === null ? (gift.note ?? methods('GOODS')) : rupees(gift.amountMinor);
    const when = gift.on ? bsDay(gift.on, language) : '';
    const occasion = occasions(gift.occasion ?? 'OTHER');

    if (gift.kind === 'GIVEN') {
      return t('weGave', { what, when });
    }

    return when === ''
      ? t('theyGaveUndated', { what, occasion })
      : t('theyGave', { what, occasion, when });
  };
}

/**
 * What this household gave at the family's other functions and what the family gave them
 * (moment 5, decision 956): the host's alone, matched by the household's name as written.
 */
function Earlier({ earlier, currency }: EarlierProps) {
  const t = useTranslations('gifts.ledger');
  const line = useEarlierLine(currency);

  if (earlier.length === 0) {
    return null;
  }

  return (
    <ul
      aria-label={t('earlier')}
      className="flex flex-col gap-1 rounded-xl bg-default px-3 py-2 text-sm"
    >
      {earlier.map((gift, index) => (
        // Earlier gifts have no ids of their own on the page; their order is fixed newest first.
        <li key={index}>
          {line(gift)}
          {gift.kind === 'GIVEN' && gift.note && gift.amountMinor !== null && (
            <span className="text-muted"> · {gift.note}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

type EntryProps = {
  entry: GiftEntry;
  currency: string;
  onCorrect: (fields: GiftFields) => Promise<void>;
  onStrike: () => Promise<void>;
};

type EntryMenuProps = { giver: string; onAction: (action: 'correct' | 'strike') => void };

/** Correct and Strike out, behind the row's "⋯", so a ledger of hundreds stays a list to read. */
function EntryMenu({ giver, onAction }: EntryMenuProps) {
  const t = useTranslations('gifts');
  const label = t('ledger.actions', { giver });

  return (
    <DropdownRoot>
      <IconButton icon={Ellipsis} label={label} size="sm" variant="ghost" />
      <DropdownPopover placement="bottom end">
        <DropdownMenu
          aria-label={label}
          onAction={(key) => {
            onAction(key === 'strike' ? 'strike' : 'correct');
          }}
        >
          <DropdownItem id="correct" textValue={t('ledger.correct')}>
            <Label>{t('ledger.correct')}</Label>
          </DropdownItem>
          <DropdownItem id="strike" textValue={t('table.strike')}>
            <Label>{t('table.strike')}</Label>
          </DropdownItem>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}

type EntryFactsProps = { entry: GiftEntry; currency: string; menu: ReactNode };

/** Who gave, how much and how, when and by whose hand, struck through once struck out. */
function EntryFacts({ entry, currency, menu }: EntryFactsProps) {
  const t = useTranslations('gifts');
  const rupees = useRupees(currency);
  const { time, day } = useWrittenAt();
  const struck = entry.struck ? 'line-through opacity-60' : '';

  return (
    <div className="flex items-start justify-between gap-3">
      <div className={`flex min-w-0 flex-col ${struck}`}>
        <span className="font-medium break-words">{entry.giver}</span>
        <span className="text-sm text-muted">
          {t(`form.methods.${entry.method}`)} · {day(entry.writtenAt)}, {time(entry.writtenAt)} ·{' '}
          {entry.writer ?? t('ledger.host')}
        </span>
        {entry.note && <span className="text-sm break-words">{entry.note}</span>}
      </div>
      <div className="flex shrink-0 items-start gap-1">
        <div className="flex flex-col items-end gap-1">
          <span className={`font-semibold tabular-nums ${struck}`}>
            {entry.amountMinor === null ? t('ledger.inKind') : rupees(entry.amountMinor)}
          </span>
          {entry.struck && (
            <Chip size="sm" variant="soft">
              {t('table.struck')}
            </Chip>
          )}
        </div>
        {menu}
      </div>
    </div>
  );
}

/** One household's gift as the ledger reads it, with its correction and its strike. */
function LedgerEntry({ entry, currency, onCorrect, onStrike }: EntryProps) {
  const t = useTranslations('gifts');
  const [mode, setMode] = useState<'read' | 'correct' | 'strike'>('read');
  const read = () => {
    setMode('read');
  };

  return (
    <li className="flex flex-col gap-2 py-3">
      <EntryFacts
        currency={currency}
        entry={entry}
        menu={
          entry.struck ? (
            // Keeps the amounts in one column whether or not a row has a menu.
            <span aria-hidden className="size-8" />
          ) : (
            <EntryMenu giver={entry.giver} onAction={setMode} />
          )
        }
      />
      {entry.earlier && <Earlier currency={currency} earlier={entry.earlier} />}
      {mode === 'correct' && (
        <div className="rounded-xl border border-separator p-3">
          <Paragraph className="mb-3 text-muted" size="sm">
            {t('ledger.correctHint')}
          </Paragraph>
          <GiftForm
            initial={entry}
            submitLabel={t('ledger.saveCorrection')}
            onCancel={read}
            onSubmit={async (fields) => {
              await onCorrect(fields);
              read();
            }}
          />
        </div>
      )}
      {mode === 'strike' && (
        <StrikeAsk giver={entry.giver} onKeep={read} onStrike={() => void onStrike().then(read)} />
      )}
    </li>
  );
}

export type LedgerEntriesProps = {
  entries: readonly GiftEntry[];
  currency: string;
  onCorrect: (entry: GiftEntry, fields: GiftFields) => Promise<void>;
  onStrike: (entry: GiftEntry) => Promise<void>;
};

export function LedgerEntries({ entries, currency, onCorrect, onStrike }: LedgerEntriesProps) {
  return (
    <ul className="flex flex-col divide-y divide-separator">
      {entries.map((entry) => (
        <LedgerEntry
          key={entry.id}
          currency={currency}
          entry={entry}
          onCorrect={(fields) => onCorrect(entry, fields)}
          onStrike={() => onStrike(entry)}
        />
      ))}
    </ul>
  );
}
