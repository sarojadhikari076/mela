import { fullName, GUEST_STATUSES, type GuestStatus, type GuestView } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Button, Chip } from 'heroui-native';
import { Pressable, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { ListSearch, PagedList } from '../../shared/paged-list';

export type GuestsScreenProps = {
  search: string;
  onSearch: (search: string) => void;
  status: GuestStatus | null;
  onStatus: (status: GuestStatus | null) => void;
  /** Undefined until the API has answered. */
  guests: GuestView[] | undefined;
  /** Places given to live guests, across every page. */
  placesGiven: number | undefined;
  /** Whether guests can be added: the role, the event still ahead, and an entry ticket to give. */
  canAdd: boolean;
  failed: boolean;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onAdd: () => void;
  onImport: () => void;
  onOpen: (guest: GuestView) => void;
};

const EVERYONE = 'ALL';

type GuestLineProps = { guest: GuestView; onOpen: (guest: GuestView) => void };

/** One guest: who, their tickets and note, and how many of them are in, or that they're off. */
function GuestLine({ guest, onOpen }: GuestLineProps) {
  const t = useTranslations('guests');
  const name = fullName(guest);

  return (
    <Pressable
      accessibilityRole="button"
      className="gap-1 py-3"
      onPress={() => {
        onOpen(guest);
      }}
    >
      <View className="flex-row items-center gap-2">
        <Text className="flex-1 text-base font-medium text-foreground" numberOfLines={1}>
          {name}
        </Text>
        {guest.status === 'REVOKED' ? (
          <Chip color="danger" size="sm" variant="soft">
            {t('status.REVOKED')}
          </Chip>
        ) : (
          <Text className="text-sm text-muted tabular-nums">
            {t('arrived', { checkedIn: guest.checkedIn, quantity: guest.quantity })}
          </Text>
        )}
      </View>
      <Text className="text-sm text-muted" numberOfLines={1}>
        {t('ticketLine', { count: guest.quantity, ticket: guest.ticketName })}
      </Text>
      {guest.note !== '' && (
        <Text className="text-sm text-muted" numberOfLines={2}>
          {guest.note}
        </Text>
      )}
    </Pressable>
  );
}

/**
 * An event's guest list (doc 23's M5), the dashboard's on a phone: artists, crew, press and
 * friends, each a real order with tickets for the door, found by name and narrowed by status.
 * Guests are added one by one or from a CSV in Files, and each opens in a sheet.
 */
export function GuestsScreen(props: GuestsScreenProps) {
  const t = useTranslations('guests');

  return (
    <PagedList
      failed={props.failed}
      hasMore={props.hasMore}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(guest) => <GuestLine guest={guest} onOpen={props.onOpen} />}
      rows={props.guests}
      top={
        <View className="gap-4 pb-2">
          {props.canAdd && (
            <View className="flex-row gap-3">
              <Button className="flex-1" onPress={props.onAdd}>
                {t('add')}
              </Button>
              <Button className="flex-1" onPress={props.onImport} variant="secondary">
                {t('upload')}
              </Button>
            </View>
          )}
          <ListSearch label={t('search')} onChange={props.onSearch} value={props.search} />
          <Choice
            label={t('filterStatus')}
            onChange={(value) => {
              props.onStatus(value === EVERYONE ? null : value);
            }}
            options={[
              { value: EVERYONE, label: t('everyone') },
              ...GUEST_STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
            ]}
            value={props.status ?? EVERYONE}
          />
          {props.placesGiven !== undefined && (
            <Text className="text-sm text-muted tabular-nums">
              {t('placesGiven', { count: props.placesGiven })}
            </Text>
          )}
        </View>
      }
      words={{
        emptyTitle: props.search === '' && props.status === null ? t('noneTitle') : t('noMatch'),
        emptyHint:
          props.search === '' && props.status === null
            ? props.canAdd
              ? t('noneAdd')
              : t('noneRead')
            : t('noMatchHint'),
        failed: t('failed'),
        retry: t('retry'),
      }}
    />
  );
}
