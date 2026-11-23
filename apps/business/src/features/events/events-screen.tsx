import { EVENT_STATUSES, type EventSales, type EventView } from '@mela/contracts';
import { dateLeafIn, formatMoney, formatTimeIn } from '@mela/i18n';
import { DateTile } from '@mela/native/ui/date-tile';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow, type RowTone } from '@mela/native/ui/row';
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
};

/**
 * One event (decision 1015): its day as a calendar leaf, its name, when and where under it, and
 * what it has taken at the end with how many it has sold. Published is how an event usually
 * stands, so only the other states say so first, in their colour.
 */
function EventLine({ event, sales, onOpen }: EventLineProps) {
  const t = useTranslations('events');
  const language = useLocale();
  const zone = { timeZone: event.timezone, language };
  const leaf = dateLeafIn(event.startsAt, zone);
  const hasSales = sales !== undefined && sales.items > 0;

  return (
    <ListRow
      leading={<DateTile day={leaf.day} month={leaf.month} />}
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

  return (
    <PagedList
      failed={props.failed}
      hasMore={props.hasMore}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      emptyIcon="event"
      hasLeading
      render={(event) => (
        <EventLine event={event} onOpen={props.onOpen} sales={byEvent.get(event.id)} />
      )}
      rows={props.events}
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
              { value: ALL, label: t('list.allEvents') },
              ...EVENT_STATUSES.map((value) => ({ value, label: t(`labels.status.${value}`) })),
            ]}
            value={props.status ?? ALL}
          />
        </View>
      }
      words={{
        emptyTitle: t('list.noEvents'),
        emptyHint: t('list.noEventsViewer'),
        failed: t('failed'),
        retry: t('retry'),
      }}
    />
  );
}
