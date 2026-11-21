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
import { Button, SearchField, Separator, Surface } from 'heroui-native';
import { Fragment, useState } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

export type GuestSearchProps = {
  state: DoorState;
  timeZone: string;
  isBusy: boolean;
  onLetIn: (ticketId: string) => void;
  /** Everyone still outside on one order, one after another (decision 796). */
  onLetInAll: (ticketIds: string[]) => void;
};

type OrderGroupProps = Omit<GuestSearchProps, 'onLetInAll'> & {
  order: FoundOrder;
  onLetInAll: GuestSearchProps['onLetInAll'];
};

/** One order found: who booked it, each ticket with who let it in or its Let in, and all at once. */
function OrderGroup({ order, state, timeZone, isBusy, onLetIn, onLetInAll }: OrderGroupProps) {
  const t = useTranslations('door.search');
  const language = useLocale();
  const rows = order.tickets.map((ticket) => ({ ticket, ...admissionOf(state, ticket.id) }));
  const waiting = rows.filter(
    ({ ticket, admittedAt }) => ticket.status !== 'VOID' && admittedAt === undefined,
  );

  return (
    <Surface className="gap-1 py-1">
      {rows.length > 1 && (
        <View className="gap-0.5 pt-2">
          <Text className="text-sm font-semibold text-foreground">
            {t('order', { name: order.buyerName })}
          </Text>
          <Text className="text-xs text-muted">
            {t('orderCount', { count: rows.length, admitted: rows.length - waiting.length })}
          </Text>
        </View>
      )}
      {rows.map(({ ticket, admittedAt, byName }, index) => (
        <Fragment key={ticket.id}>
          {(index > 0 || rows.length > 1) && <Separator />}
          <View className="flex-row items-center gap-3 py-3">
            <View className="flex-1 gap-0.5">
              <Text className="text-base font-medium text-foreground">{ticket.holderName}</Text>
              <Text className="text-sm text-muted">
                {`${ticket.ticketName} · ${ticket.manualCode}`}
              </Text>
            </View>
            {ticket.status === 'VOID' ? (
              <Text className="text-sm text-danger">{t('cancelled')}</Text>
            ) : admittedAt === undefined ? (
              <Button
                isDisabled={isBusy}
                onPress={() => {
                  onLetIn(ticket.id);
                }}
                size="sm"
              >
                {t('letIn')}
              </Button>
            ) : (
              <Text className="text-sm text-success">
                {t('inAt', {
                  time: formatTimeIn(admittedAt, { timeZone, language }),
                  name: byName,
                })}
              </Text>
            )}
          </View>
        </Fragment>
      ))}
      {waiting.length >= 2 && (
        <Button
          className="mb-2"
          isDisabled={isBusy}
          onPress={() => {
            onLetInAll(waiting.map(({ ticket }) => ticket.id));
          }}
        >
          {t('letInAll', { count: waiting.length })}
        </Button>
      )}
    </Surface>
  );
}

/**
 * Finding someone by name or code on the phone's own list, with no signal (doc 23's scanner):
 * each ticket found, by order, with who let it in or its Let in, and a group let in together.
 */
export function GuestSearch(props: GuestSearchProps) {
  const t = useTranslations('door.search');
  const [query, setQuery] = useState('');
  const found = query.trim().length < MIN_SEARCH_LENGTH ? null : searchTickets(props.state, query);

  return (
    <View className="gap-3">
      <SearchField onChange={setQuery} value={query}>
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input
            accessibilityLabel={t('label')}
            autoComplete="off"
            autoCorrect={false}
            placeholder={t('placeholder')}
          />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      {found === null && <Text className="text-sm text-muted">{t('hint')}</Text>}
      {found?.length === 0 && <Text className="text-sm text-muted">{t('none')}</Text>}
      {found &&
        ordersOf(found).map((order) => <OrderGroup key={order.code} order={order} {...props} />)}
    </View>
  );
}
