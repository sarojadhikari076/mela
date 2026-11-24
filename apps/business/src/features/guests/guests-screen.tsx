import { fullName, GUEST_STATUSES, type GuestStatus, type GuestView } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { HeaderActions } from '../../shared/header-actions';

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
 * and how many of them are in at the end; one off the list says so first, in red.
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
      subtitle={[
        isOff ? t('status.REVOKED') : '',
        t('ticketLine', { count: guest.quantity, ticket: guest.ticketName }),
        guest.note,
      ]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleTone={isOff ? 'danger' : 'muted'}
      title={fullName(guest)}
      value={
        isOff ? undefined : t('arrived', { checkedIn: guest.checkedIn, quantity: guest.quantity })
      }
    />
  );
}

/**
 * An event's guest list (doc 23's M5), the dashboard's on a phone: artists, crew, press and
 * friends, each a real order with tickets for the door, found by name and narrowed by status.
 * Guests are added one by one (the "+" in the bar) or from a CSV in Files (its menu, decision
 * 1080), and each opens in a sheet.
 */
export function GuestsScreen(props: GuestsScreenProps) {
  const t = useTranslations('guests');

  return (
    <>
      {props.canAdd && (
        <HeaderActions
          more={[{ label: t('upload'), icon: 'upload', onPress: props.onImport }]}
          primary={{ label: t('add'), icon: 'add', onPress: props.onAdd }}
        />
      )}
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
    </>
  );
}
