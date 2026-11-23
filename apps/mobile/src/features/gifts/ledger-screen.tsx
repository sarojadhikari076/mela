import { isGiftTableOpen } from '@mela/buyer-core';
import type { FamilyBooking, GiftEntry, GiftLedger } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FamilyHeader } from '../../shared/family/family-header';

import { LedgerEntry, LedgerTotals } from './ledger-parts';

export type LedgerScreenProps = {
  booking: FamilyBooking;
  ledger: GiftLedger;
  isRefreshing: boolean;
  onRefresh: () => void;
  onDownload: () => void;
  onOpenTable: () => void;
  onOpenGiven: () => void;
  onErase: () => void;
  onOpenEntry: (entry: GiftEntry) => void;
};

type BookProps = Omit<LedgerScreenProps, 'ledger' | 'isRefreshing' | 'onRefresh' | 'onOpenEntry'>;

/** The family's own book: a copy to keep, the table, what they gave, and deleting it all. */
function BookRows({ booking, onDownload, onOpenTable, onOpenGiven, onErase }: BookProps) {
  const t = useTranslations('gifts');
  const isHost = booking.access.role === 'HOST';
  const isOpen = isGiftTableOpen(booking.status);

  return (
    <ListCard inset="leading" look="inset">
      <ListRow
        leading={<IconTile name="upload" tone="accent" />}
        onPress={onDownload}
        pressOpens="action"
        title={t('ledger.download')}
      />
      {isOpen && (
        <ListRow
          leading={<IconTile name="gift" />}
          onPress={onOpenTable}
          pressOpens="page"
          title={t('ledger.openTable')}
        />
      )}
      {isHost && (
        <ListRow
          leading={<IconTile name="send" />}
          onPress={onOpenGiven}
          pressOpens="page"
          subtitle={t('given.short')}
          title={t('given.title')}
        />
      )}
      {isHost && (
        <ListRow
          isDestructive
          leading={<IconTile name="delete" tone="danger" />}
          onPress={onErase}
          pressOpens="action"
          title={t('erase.title')}
        />
      )}
    </ListCard>
  );
}

/**
 * The sagun ledger (doc 22's P2d; moment 5) in Mela: the total with cash and QR side by side,
 * every household's gift newest first, found by name, and for the host what each household gave
 * before and what the family gave them. For the host and delegates with `GIFTS`, on a code from
 * the last day (decision 955). The venue never sees it (rule 4).
 */
export function LedgerScreen(props: LedgerScreenProps) {
  const t = useTranslations('gifts.ledger');
  const words = useTranslations('common');
  const { booking, ledger } = props;
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLocaleLowerCase();
  const rows = ledger.entries.filter(
    ({ giver }) => wanted === '' || giver.toLocaleLowerCase().includes(wanted),
  );

  return (
    <PagedList
      emptyIcon="gift"
      failed={false}
      hasMore={false}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={() => undefined}
      onRefresh={props.onRefresh}
      onRetry={props.onRefresh}
      render={(entry) => (
        <LedgerEntry
          currency={ledger.currency}
          entry={entry}
          onOpen={() => {
            props.onOpenEntry(entry);
          }}
        />
      )}
      rows={rows}
      top={
        <View className="gap-5 pb-2">
          <FamilyHeader booking={booking} eyebrow={t('eyebrow')}>
            <Text className="text-sm text-muted">{t('private')}</Text>
          </FamilyHeader>
          <LedgerTotals ledger={ledger} />
          <BookRows {...props} />
          <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
            {t('entries', { count: ledger.totals.gifts })}
          </Text>
          {ledger.entries.length > 0 && (
            <ListSearch label={t('search')} onChange={setSearch} value={search} />
          )}
          {booking.access.role === 'HOST' && ledger.entries.length > 0 && (
            <Text className="text-sm text-muted">{t('earlierHint')}</Text>
          )}
        </View>
      }
      words={{
        emptyTitle: wanted === '' ? t('none') : t('noneFound'),
        emptyHint: wanted === '' ? t('noneHint') : t('noneFoundHint'),
        failed: t('unreachable'),
        retry: words('retry'),
      }}
    />
  );
}
