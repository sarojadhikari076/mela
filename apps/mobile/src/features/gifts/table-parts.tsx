import type { TableEntry } from '@mela/buyer-core';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import type { TileTone } from '@mela/native/ui/icon-tile';
import { Notice } from '@mela/native/ui/notice';
import { ListRow } from '@mela/native/ui/row';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';
import type { Sending } from '../../shared/gift-sending';

type SendingStatusProps = { sending: Sending; waiting: number };

/** Where the gifts are: all with Mela, kept here for signal, or stopped until someone acts. */
export function SendingStatus({ sending, waiting }: SendingStatusProps) {
  const t = useTranslations('gifts.table');

  if (sending.state === 'refused') {
    return <Notice icon="alert" title={t('refused', { count: waiting })} tone="danger" />;
  }

  if (waiting === 0) {
    return <Notice icon="checkCircle" isQuiet title={t('allSent')} tone="success" />;
  }

  const key = { needsProof: 'needsProof', offline: 'offline', idle: 'sending' } as const;

  return (
    <Notice
      icon={sending.state === 'offline' ? 'offline' : 'clock'}
      title={t(key[sending.state], { count: waiting })}
      tone="warning"
    />
  );
}

type EntryWord = 'strikeRefused' | 'struck' | 'strikeWaiting' | 'sent' | 'waiting';

type EntryState = { icon: IconName; tone: TileTone; word: EntryWord };

/** An entry's state as its icon: waiting, with Mela, struck out, or a strike refused. */
function stateOf(entry: TableEntry): EntryState {
  if (entry.strike === 'REFUSED') {
    return { icon: 'alert', tone: 'danger', word: 'strikeRefused' };
  }

  if (entry.strike !== null) {
    return {
      icon: 'close',
      tone: 'neutral',
      word: entry.strike === 'DONE' ? 'struck' : 'strikeWaiting',
    };
  }

  return entry.isSent
    ? { icon: 'checkCircle', tone: 'success', word: 'sent' }
    : { icon: 'clock', tone: 'warning', word: 'waiting' };
}

type EntryRowProps = { entry: TableEntry; onOpen: () => void };

/**
 * One gift written on this phone: who gave, what and how, when, and where it stands, a tap from
 * what may still be done to it. Rupees, as palaces are in Nepal (doc 22): a writer without
 * `MONEY` is never told the venue's currency.
 */
export function EntryRow({ entry, onOpen }: EntryRowProps) {
  const t = useTranslations('gifts');
  const words = useFunctionWords();
  const state = stateOf(entry);
  const what = entry.amountMinor === null ? (entry.note ?? '') : words.money(entry.amountMinor);
  const isStruck = entry.strike === 'DONE' || entry.strike === 'WAITING';

  return (
    <ListRow
      accessibilityHint={t(`table.${state.word}`)}
      leading={<IconTile name={state.icon} tone={state.tone} />}
      onPress={entry.strike === null ? onOpen : undefined}
      pressOpens="menu"
      subtitle={`${t(`form.methods.${entry.method}`)} · ${words.timeOf(entry.writtenAt)} · ${t(`table.${state.word}`)}`}
      subtitleTone={isStruck ? 'muted' : undefined}
      title={entry.giver}
      value={what}
      valueTone={isStruck ? undefined : 'foreground'}
    />
  );
}
