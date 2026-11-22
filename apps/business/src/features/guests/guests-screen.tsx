import { fullName, GUEST_STATUSES, type GuestStatus, type GuestView } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { ListRow } from '@mela/native/ui/row';
import { Button, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { InitialsAvatar } from '../../shared/initials-avatar';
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

/**
 * One guest (decision 1015): their initials, their tickets and the team's note under their name,
 * and how many of them are in at the end, or that they're off the list.
 */
function GuestLine({ guest, onOpen }: GuestLineProps) {
  const t = useTranslations('guests');
  const isOff = guest.status === 'REVOKED';

  return (
    <ListRow
      leading={<InitialsAvatar name={fullName(guest)} size="sm" />}
      onPress={() => {
        onOpen(guest);
      }}
      subtitle={[t('ticketLine', { count: guest.quantity, ticket: guest.ticketName }), guest.note]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleLines={2}
      title={fullName(guest)}
      trailing={
        isOff ? (
          <Chip color="danger" size="sm" variant="soft">
            {t('status.REVOKED')}
          </Chip>
        ) : undefined
      }
      value={
        isOff ? undefined : t('arrived', { checkedIn: guest.checkedIn, quantity: guest.quantity })
      }
    />
  );
}

type AddingProps = Pick<GuestsScreenProps, 'onAdd' | 'onImport'>;

/** Adding guests: one by one, the main way, or from a CSV in Files. */
function Adding({ onAdd, onImport }: AddingProps) {
  const t = useTranslations('guests');

  return (
    <View className="flex-row gap-3">
      <Button className="flex-1" onPress={onAdd}>
        <Icon name="addPerson" size={17} tone="accent-foreground" />
        <Button.Label>{t('add')}</Button.Label>
      </Button>
      <Button className="flex-1" onPress={onImport} variant="secondary">
        <Icon name="upload" size={17} tone="accent-soft-foreground" />
        <Button.Label>{t('upload')}</Button.Label>
      </Button>
    </View>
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
      emptyIcon="guests"
      hasLeading
      keyOf={({ id }) => id}
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(guest) => <GuestLine guest={guest} onOpen={props.onOpen} />}
      rows={props.guests}
      top={
        <View className="gap-4">
          {props.canAdd && <Adding onAdd={props.onAdd} onImport={props.onImport} />}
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
            <Text className="text-sm font-medium text-muted tabular-nums">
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
