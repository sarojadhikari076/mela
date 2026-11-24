import {
  admissionOf,
  MIN_SEARCH_LENGTH,
  ordersOf,
  searchTickets,
  type DoorState,
  type FoundOrder,
} from '@mela/door-core';
import { formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import type { RowMenu } from '@mela/native/ui/row-actions';
import { Button, Chip, SearchField } from 'heroui-native';
import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type SearchFieldProps = { query: string; onQuery: (query: string) => void };

/** Finding a guest, in the door's bar under the thumb: their name, or the code on their ticket. */
export function GuestSearchField({ query, onQuery }: SearchFieldProps) {
  const t = useTranslations('door.search');

  return (
    <SearchField onChange={onQuery} value={query}>
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input
          accessibilityLabel={t('label')}
          autoComplete="off"
          autoCorrect={false}
          placeholder={t('placeholder')}
          returnKeyType="search"
        />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}

/** Whether what's typed is enough to search, so the results take the camera's place. */
export function isSearching(query: string): boolean {
  return query.trim().length > 0;
}

export type GuestResultsProps = {
  state: DoorState;
  query: string;
  timeZone: string;
  isBusy: boolean;
  onLetIn: (ticketId: string) => void;
  /** Everyone still outside on one order, one after another (decision 796). */
  onLetInAll: (ticketIds: string[]) => void;
};

type TicketRow = { ticket: FoundOrder['tickets'][number] } & ReturnType<typeof admissionOf>;

type TicketEndProps = Pick<GuestResultsProps, 'timeZone' | 'isBusy' | 'onLetIn'> & {
  row: TicketRow;
};

/** A ticket's end of its row: cancelled, who let it in and when, or its Let in. */
function TicketEnd({ row, timeZone, isBusy, onLetIn }: TicketEndProps) {
  const t = useTranslations('door.search');
  const language = useLocale();
  const { ticket, admittedAt, byName } = row;

  if (ticket.status === 'VOID') {
    return (
      <Chip color="danger" size="sm" variant="soft">
        {t('cancelled')}
      </Chip>
    );
  }

  if (admittedAt !== undefined) {
    return (
      <Text className="text-right text-sm font-medium text-success" numberOfLines={2}>
        {t('inAt', { time: formatTimeIn(admittedAt, { timeZone, language }), name: byName })}
      </Text>
    );
  }

  return (
    <Button
      isDisabled={isBusy}
      onPress={() => {
        onLetIn(ticket.id);
      }}
      variant="secondary"
    >
      {t('letIn')}
    </Button>
  );
}

type OrderGroupProps = Omit<GuestResultsProps, 'query'> & { order: FoundOrder };

/** One order found: who booked it, each ticket with who let it in or its Let in, and all at once. */
function OrderGroup({ order, state, timeZone, isBusy, onLetIn, onLetInAll }: OrderGroupProps) {
  const t = useTranslations('door.search');
  const rows: TicketRow[] = order.tickets.map((ticket) => ({
    ticket,
    ...admissionOf(state, ticket.id),
  }));
  const cancel = useTranslations('slot');
  /** Letting a guest in is the one thing the door's list does, so it is the whole menu (1082). */
  const menuOf = ({ ticket, admittedAt }: TicketRow): RowMenu | undefined =>
    ticket.status === 'VOID' || admittedAt !== undefined || isBusy
      ? undefined
      : {
          title: ticket.holderName,
          cancel: cancel('cancel'),
          actions: [
            {
              label: t('letIn'),
              icon: 'arrival',
              onPress: () => {
                onLetIn(ticket.id);
              },
            },
          ],
        };
  const waiting = rows.filter(
    ({ ticket, admittedAt }) => ticket.status !== 'VOID' && admittedAt === undefined,
  );

  return (
    <View className="gap-2">
      <ListCard inset="leading" look="inset">
        {rows.length > 1 && (
          <ListRow
            key="order"
            leading={<IconTile name="order" />}
            subtitle={t('orderCount', {
              count: rows.length,
              admitted: rows.length - waiting.length,
            })}
            title={t('order', { name: order.buyerName })}
          />
        )}
        {rows.map((row) => (
          <ListRow
            key={row.ticket.id}
            leading={<InitialsAvatar name={row.ticket.holderName} size="sm" />}
            menu={menuOf(row)}
            subtitle={`${row.ticket.ticketName} · ${row.ticket.manualCode}`}
            title={row.ticket.holderName}
            trailing={<TicketEnd isBusy={isBusy} onLetIn={onLetIn} row={row} timeZone={timeZone} />}
          />
        ))}
      </ListCard>
      {waiting.length >= 2 && (
        <Button
          isDisabled={isBusy}
          onPress={() => {
            onLetInAll(waiting.map(({ ticket }) => ticket.id));
          }}
        >
          <Icon name="guests" size={18} tone="accent-foreground" />
          <Button.Label>{t('letInAll', { count: waiting.length })}</Button.Label>
        </Button>
      )}
    </View>
  );
}

/**
 * Who matches what's typed, on the phone's own list, with no signal (doc 23's scanner), in the
 * camera's place: each ticket found, by order, with who let it in or its Let in, and a group let
 * in together. Until there's enough to search, what it searches and that it needs no signal.
 */
export function GuestResults({ state, query, ...rest }: GuestResultsProps) {
  const t = useTranslations('door.search');
  const found = useMemo(
    () => (query.trim().length < MIN_SEARCH_LENGTH ? null : searchTickets(state, query)),
    [state, query],
  );

  if (found === null || found.length === 0) {
    return (
      <View className="flex-1 justify-center">
        <EmptyState
          description={found === null ? t('hint') : undefined}
          icon="search"
          title={found === null ? t('label') : t('none')}
        />
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerClassName="gap-4 pb-4"
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {ordersOf(found).map((order) => (
        <OrderGroup key={order.code} order={order} state={state} {...rest} />
      ))}
    </ScrollView>
  );
}
