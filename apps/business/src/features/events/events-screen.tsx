import { EVENT_STATUSES, type EventCounts, type EventSales, type EventView } from '@mela/contracts';
import { dateLeafIn, formatMoney, formatTimeIn } from '@mela/i18n';
import { DateTile } from '@mela/native/ui/date-tile';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow, type RowTone } from '@mela/native/ui/row';
import type { RowAction, RowMenu, RowSwipes } from '@mela/native/ui/row-actions';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';

import type { EventStatus } from './events-query';

export type EventsScreenProps = {
  header: ReactNode;
  search: string;
  onSearch: (search: string) => void;
  status: EventStatus | null;
  onStatus: (status: EventStatus | null) => void;
  /** Undefined until the API has answered. */
  events: EventView[] | undefined;
  sales: EventSales[] | undefined;
  failed: boolean;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpen: (eventId: string) => void;
  /** How many events there are in all, from the first page, and whether that count is a ceiling. */
  total?: number;
  /** Each status's count, from the first page, for its pill. */
  counts?: EventCounts;
  isTotalCapped?: boolean;
  /** What a line offers beyond opening it; each is absent for a role that can't do it. */
  actions?: EventLineActions;
};

/** The pages and links an event's line reaches without opening it first (decision 1082). */
export type EventLineActions = {
  onDoor?: (eventId: string) => void;
  onBoxOffice?: (eventId: string) => void;
  /** The event's own settings, for a role that can change it. */
  onEdit?: (eventId: string) => void;
  /** Sends the buyers' page's address on, by the phone's own share sheet. */
  onShare?: (event: EventView) => void;
  /** Opens the buyers' page in the browser. */
  onSeePage?: (event: EventView) => void;
};

const ALL = 'ALL';

/** The colour each status reads in: live green, cancelled red, the rest quiet. */
export const STATUS_COLORS = {
  DRAFT: 'default',
  PUBLISHED: 'success',
  CANCELLED: 'danger',
  ARCHIVED: 'default',
} as const;

/** What a status says by its line's colour: a draft amber, a cancellation red, the rest quiet. */
const STATUS_TONES = {
  DRAFT: 'warning',
  PUBLISHED: 'muted',
  CANCELLED: 'danger',
  ARCHIVED: 'muted',
} as const satisfies Record<EventView['status'], RowTone>;

type EventLineProps = {
  event: EventView;
  sales: EventSales | undefined;
  onOpen: (id: string) => void;
  actions: EventLineActions;
};

/**
 * What an event's line offers beyond opening it (decision 1082): a long press lists its door, box
 * office, settings and public page, a swipe from the end goes to the door or the box office, and
 * one from the start shares its link once it is on sale, as buyers can only open it then. Each is
 * what the event's own page does, and only for the roles that may.
 */
function useLineActions({ event, onOpen, actions }: EventLineProps) {
  const t = useTranslations('events.list.row');
  const cancel = useTranslations('slot');
  const { id } = event;
  const isOnSale = event.status === 'PUBLISHED';
  // Cancelled and archived events can't be changed, as the event's own page says.
  const isSetUp = isOnSale || event.status === 'DRAFT';
  const open: RowAction = {
    label: t('open'),
    icon: 'chevronRight',
    onPress: () => {
      onOpen(id);
    },
  };
  const door: RowAction | undefined = actions.onDoor && {
    label: t('door'),
    icon: 'scan',
    onPress: () => {
      actions.onDoor?.(id);
    },
  };
  const boxOffice: RowAction | undefined = actions.onBoxOffice && {
    label: t('boxOffice'),
    icon: 'boxOffice',
    onPress: () => {
      actions.onBoxOffice?.(id);
    },
  };
  const edit: RowAction | undefined =
    isSetUp && actions.onEdit
      ? {
          label: t('edit'),
          icon: 'edit',
          onPress: () => {
            actions.onEdit?.(id);
          },
        }
      : undefined;
  const seePage: RowAction | undefined =
    isOnSale && actions.onSeePage
      ? {
          label: t('seePage'),
          icon: 'link',
          onPress: () => {
            actions.onSeePage?.(event);
          },
        }
      : undefined;
  const share: RowAction | undefined =
    isOnSale && actions.onShare
      ? {
          label: t('shareShort'),
          icon: 'share',
          tone: 'accent',
          onPress: () => {
            actions.onShare?.(event);
          },
        }
      : undefined;
  const swipes: RowSwipes = {
    leading: share,
    trailing: [door, boxOffice].filter((action) => action !== undefined),
  };
  const menu: RowMenu = {
    title: event.name,
    cancel: cancel('cancel'),
    actions: [
      open,
      door,
      boxOffice,
      edit,
      seePage,
      share && { ...share, label: t('share') },
    ].filter((action) => action !== undefined),
  };

  return { swipes, menu };
}

/**
 * One event (decision 1015): its day as a calendar leaf, its name, when and where under it, and
 * what it has taken at the end with how many it has sold. Published is how an event usually
 * stands, so only the other states say so first, in their colour.
 */
function EventLine({ event, sales, onOpen, actions }: EventLineProps) {
  const t = useTranslations('events');
  const { swipes, menu } = useLineActions({ event, sales, onOpen, actions });
  const language = useLocale();
  const zone = { timeZone: event.timezone, language };
  const leaf = dateLeafIn(event.startsAt, zone);
  const hasSales = sales !== undefined && sales.items > 0;

  return (
    <ListRow
      leading={<DateTile day={leaf.day} month={leaf.month} />}
      menu={menu}
      onPress={() => {
        onOpen(event.id);
      }}
      subtitle={[
        event.status === 'PUBLISHED' ? '' : t(`labels.status.${event.status}`),
        `${leaf.weekday} ${formatTimeIn(event.startsAt, zone)}`,
        event.city,
      ]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleTone={STATUS_TONES[event.status]}
      swipes={swipes}
      title={event.name}
      value={hasSales ? formatMoney(sales.gross) : undefined}
      valueDetail={hasSales ? t('soldCount', { count: sales.items }) : t('list.noSales')}
    />
  );
}

/**
 * The Events tab (doc 23's M5): the organisation's events, the latest first, found by name and
 * narrowed by status, each with what it has sold. An event opens on its own page.
 */
export function EventsScreen(props: EventsScreenProps) {
  const t = useTranslations('events');
  const byEvent = new Map(props.sales?.map((sales) => [sales.eventId, sales]));
  const isNarrowed = props.search.trim() !== '' || props.status !== null;

  return (
    <PagedList
      failed={props.failed}
      hasMore={props.hasMore}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      emptyIcon={isNarrowed ? 'search' : 'event'}
      hasLeading
      render={(event) => (
        <EventLine
          actions={props.actions ?? {}}
          event={event}
          onOpen={props.onOpen}
          sales={byEvent.get(event.id)}
        />
      )}
      rows={props.events}
      summary={
        props.total === undefined
          ? undefined
          : t(props.isTotalCapped === true ? 'list.countCapped' : 'list.count', {
              count: props.total,
            })
      }
      top={
        <View className="gap-4">
          {props.header}
          <ListSearch label={t('list.search')} onChange={props.onSearch} value={props.search} />
          <Choice
            label={t('list.filterStatus')}
            onChange={(value) => {
              props.onStatus(value === ALL ? null : value);
            }}
            options={[
              { value: ALL, label: t('list.allEvents'), count: props.counts?.ALL },
              ...EVENT_STATUSES.map((value) => ({
                value,
                label: t(`labels.status.${value}`),
                count: props.counts?.[value],
              })),
            ]}
            value={props.status ?? ALL}
          />
        </View>
      }
      words={{
        // A search or a status that finds nothing isn't an organisation with no events (1083).
        emptyTitle: isNarrowed ? t('list.noMatch') : t('list.noEvents'),
        emptyHint: isNarrowed ? t('list.noMatchHint') : t('list.noEventsViewer'),
        failed: t('failed'),
        retry: t('retry'),
      }}
    />
  );
}
