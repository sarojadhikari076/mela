import { fullName, GUEST_STATUSES, type GuestStatus, type GuestView } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import type { RowAction, RowMenu, RowSwipes } from '@mela/native/ui/row-actions';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { HeaderActions } from '../../shared/header-actions';
import { countArgs, type ListTotal } from '../../shared/paging';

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
  /** The first page, which says how many guests there are in all. */
  total?: ListTotal;
  /** Opens the order behind a guest, which every guest is. */
  onOpenOrder?: (guest: GuestView) => void;
  /** Writes to a guest at their address. */
  onEmail?: (email: string) => void;
  /** Takes a guest off the list, asking first; absent for a role that can't. */
  onRevoke?: (guest: GuestView) => void;
};

const EVERYONE = 'ALL';

type GuestLineProps = Pick<GuestsScreenProps, 'onOpen' | 'onOpenOrder' | 'onEmail' | 'onRevoke'> & {
  guest: GuestView;
};

/**
 * What a guest's line offers beyond opening them (decision 1082), each what their sheet does: a
 * swipe from the end takes them off the list, as the sheet's red button does and on the same
 * terms (still on the list, nobody let in), and a long press adds their order and writing to them.
 */
function useGuestActions({ guest, onOpen, onOpenOrder, onEmail, onRevoke }: GuestLineProps) {
  const t = useTranslations('guests.row');
  const cancel = useTranslations('slot');
  const order: RowAction | undefined = onOpenOrder && {
    label: t('order'),
    icon: 'orders',
    onPress: () => {
      onOpenOrder(guest);
    },
  };
  const email: RowAction | undefined =
    onEmail && guest.email !== ''
      ? {
          label: t('email'),
          icon: 'mail',
          onPress: () => {
            onEmail(guest.email);
          },
        }
      : undefined;
  const revoke: RowAction | undefined =
    onRevoke && guest.status === 'ACTIVE' && guest.checkedIn === 0
      ? {
          label: t('revoke'),
          icon: 'delete',
          isDestructive: true,
          onPress: () => {
            onRevoke(guest);
          },
        }
      : undefined;
  const swipes: RowSwipes = {
    trailing: revoke ? [{ ...revoke, label: t('remove') }] : [],
  };
  const menu: RowMenu = {
    title: fullName(guest),
    cancel: cancel('cancel'),
    actions: [
      {
        label: t('open'),
        icon: 'chevronRight',
        onPress: () => {
          onOpen(guest);
        },
      },
      ...(order ? [order] : []),
      ...(email ? [email] : []),
      ...(revoke ? [revoke] : []),
    ],
  };

  return { swipes, menu };
}

/**
 * One guest (decision 1015): their initials, their tickets and the team's note under their name,
 * and how many of them are in at the end; one off the list says so first, in red.
 */
function GuestLine(props: GuestLineProps) {
  const { guest, onOpen } = props;
  const t = useTranslations('guests');
  const { swipes, menu } = useGuestActions(props);
  const isOff = guest.status === 'REVOKED';

  return (
    <ListRow
      leading={<InitialsAvatar name={fullName(guest)} size="sm" />}
      menu={menu}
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
      swipes={swipes}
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
        render={(guest) => (
          <GuestLine
            guest={guest}
            onEmail={props.onEmail}
            onOpen={props.onOpen}
            onOpenOrder={props.onOpenOrder}
            onRevoke={props.onRevoke}
          />
        )}
        rows={props.guests}
        summary={props.total === undefined ? undefined : t('count', countArgs(props.total))}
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
