import type { GiftFields, TableBook, TableEntry, TableOpening } from '@mela/buyer-core';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { Card } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';
import type { Sending } from '../../shared/gift-sending';
import { Centred, PageScroll } from '../../shared/page-frame';

import { GiftForm } from './gift-form';
import { EntryRow, SendingStatus } from './table-parts';

export type TableScreenProps = {
  opening: TableOpening;
  book: TableBook | null;
  sending: Sending;
  waiting: number;
  onWrite: (fields: GiftFields) => Promise<void>;
  onChange: (key: string, fields: GiftFields) => Promise<void>;
  onOpenEntry: (entry: TableEntry, onChange: () => void) => void;
  onProve: () => void;
  onSignOut: () => void;
};

type ShutProps = Pick<TableScreenProps, 'opening' | 'onProve' | 'onSignOut'>;

/** A table that can't open, and why: no number, not given the table, not agreed, no signal. */
function Shut({ opening, onProve, onSignOut }: ShutProps) {
  const t = useTranslations('gifts.table');

  switch (opening.state) {
    case 'loading':
      return <RowsSkeleton rows={4} />;
    case 'gate':
      return (
        <EmptyState
          action={{ label: t('prove'), icon: 'message', onPress: onProve }}
          description={t('gateIntro')}
          icon="gift"
          title={t('gateTitle')}
        />
      );
    case 'otherWriter':
      return (
        <EmptyState
          action={{ label: t('signOutYes'), icon: 'delete', onPress: onSignOut }}
          description={t('otherWriterHint')}
          icon="alert"
          title={t('otherWriter', { count: opening.waiting })}
          tone="warning"
        />
      );
    case 'notAllowed':
      return <EmptyState description={t('notAllowedHint')} icon="gift" title={t('notAllowed')} />;
    case 'closed':
      return <EmptyState icon="gift" title={t('closed')} />;
    case 'unreachable':
      return (
        <EmptyState description={t('unreachableHint')} icon="offline" title={t('unreachable')} />
      );
    default:
      return <EmptyState icon="gift" title={t('missing')} />;
  }
}

type WriteProps = Pick<TableScreenProps, 'onWrite' | 'onChange'> & {
  changing: TableEntry | null;
  onDone: () => void;
};

/** A new gift, or the one being changed before it's sent. */
function Write({ changing, onWrite, onChange, onDone }: WriteProps) {
  const t = useTranslations('gifts.table');
  const [lastSaved, setLastSaved] = useState('');

  return (
    <Section title={changing ? t('changeTitle', { giver: changing.giver }) : t('newTitle')}>
      <Card className="gap-4 p-4">
        {changing ? (
          <GiftForm
            key={changing.key}
            initial={changing}
            isOnCard
            onCancel={onDone}
            onSubmit={async (fields) => {
              await onChange(changing.key, fields);
              onDone();
            }}
            submitLabel={t('saveChange')}
          />
        ) : (
          <GiftForm
            isOnCard
            onSubmit={async (fields) => {
              await onWrite(fields);
              setLastSaved(t('saved', { giver: fields.giver }));
            }}
            submitLabel={t('save')}
          >
            {lastSaved !== '' && <Text className="text-sm text-success">{lastSaved}</Text>}
          </GiftForm>
        )}
      </Card>
    </Section>
  );
}

/**
 * The gift table (doc 22's P2d) in Mela: where whoever the host trusts writes each household's
 * gift as it's handed over, cash and QR side by side, on their own phone, with or without signal.
 * It says where the gifts are, and lists what this phone wrote, each a tap from changing or taking
 * back one Mela hasn't got, or striking out one it has. The venue never sees it (rule 4).
 */
export function TableScreen(props: TableScreenProps) {
  const t = useTranslations('gifts.table');
  const words = useFunctionWords();
  const [changing, setChanging] = useState<TableEntry | null>(null);
  const { book, opening } = props;

  if (opening.state !== 'ready' || book === null) {
    return (
      <Centred>
        <Shut onProve={props.onProve} onSignOut={props.onSignOut} opening={opening} />
      </Centred>
    );
  }

  return (
    <PageScroll hasFields>
      <View className="gap-1">
        <Text className="text-sm text-muted">
          {[book.function.venueName, book.function.date && words.bs(book.function.date)]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        <Text
          accessibilityRole="header"
          className="text-[28px] font-bold leading-[34px] text-foreground"
        >
          {t('title', { family: book.function.familyName })}
        </Text>
      </View>
      <SendingStatus sending={props.sending} waiting={props.waiting} />
      <Write
        changing={changing}
        onChange={props.onChange}
        onDone={() => {
          setChanging(null);
        }}
        onWrite={props.onWrite}
      />
      <Section footer={t('writtenHint')} title={t('written', { count: book.entries.length })}>
        {book.entries.length > 0 && (
          <ListCard inset="leading" look="inset">
            {book.entries.map((entry) => (
              <EntryRow
                key={entry.key}
                entry={entry}
                onOpen={() => {
                  props.onOpenEntry(entry, () => {
                    setChanging(entry);
                  });
                }}
              />
            ))}
          </ListCard>
        )}
      </Section>
      <ListCard inset="leading" look="inset">
        <ListRow
          isDestructive
          leading={<IconTile name="signOut" tone="danger" />}
          onPress={props.onSignOut}
          pressOpens="action"
          title={t('signOut')}
        />
      </ListCard>
    </PageScroll>
  );
}
