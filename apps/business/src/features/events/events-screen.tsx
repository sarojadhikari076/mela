import { EVENT_STATUSES, type EventSales, type EventView } from '@mela/contracts';
import { formatDateTimeIn, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Chip, SearchField } from 'heroui-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { PagedList } from '../../shared/paged-list';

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

type EventLineProps = {
  event: EventView;
  sales: EventSales | undefined;
  onOpen: (id: string) => void;
};

/** One event: its name, when and where, its status, and what it has sold. */
function EventLine({ event, sales, onOpen }: EventLineProps) {
  const t = useTranslations('events');
  const language = useLocale();

  return (
    <Pressable
      accessibilityRole="button"
      className="gap-1 py-3"
      onPress={() => {
        onOpen(event.id);
      }}
    >
      <View className="flex-row items-center gap-2">
        <Text className="flex-1 text-base font-medium text-foreground" numberOfLines={2}>
          {event.name}
        </Text>
        <Chip color={STATUS_COLORS[event.status]} size="sm" variant="soft">
          {t(`labels.status.${event.status}`)}
        </Chip>
      </View>
      <Text className="text-sm text-muted" numberOfLines={1}>
        {[formatDateTimeIn(event.startsAt, { timeZone: event.timezone, language }), event.city]
          .filter((part) => part !== '')
          .join(' · ')}
      </Text>
      <Text className="text-sm text-foreground tabular-nums">
        {sales && sales.items > 0
          ? t('soldLine', { sold: sales.items, gross: formatMoney(sales.gross) })
          : t('list.noSales')}
      </Text>
    </Pressable>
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
      render={(event) => (
        <EventLine event={event} onOpen={props.onOpen} sales={byEvent.get(event.id)} />
      )}
      rows={props.events}
      top={
        <View className="gap-4 pb-2">
          {props.header}
          <SearchField onChange={props.onSearch} value={props.search}>
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input
                accessibilityLabel={t('list.search')}
                autoComplete="off"
                autoCorrect={false}
                placeholder={t('list.search')}
              />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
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
