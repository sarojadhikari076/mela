import { dateLeafIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { DateTile } from '@mela/native/ui/date-tile';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import { Button } from 'heroui-native';
import type { ReactElement } from 'react';
import { View, type RefreshControlProps } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { PageTitle } from '../../shared/page-title';

import { groupOrders, type AccountOrder } from './ticket-groups';

type SignedOutProps = { onSignIn: () => void; onFind: () => void };

/** Signed out: what an account gives, and the way in without one. */
function SignedOut({ onSignIn, onFind }: SignedOutProps) {
  const t = useTranslations('tickets');

  return (
    <View className="items-center gap-6 pt-10">
      <IconTile name="ticket" size="lg" />
      <View className="items-center gap-2">
        <Text className="text-center text-xl font-semibold text-foreground">
          {t('welcomeTitle')}
        </Text>
        <Text className="text-center text-base text-muted">{t('welcomeLead')}</Text>
      </View>
      <View className="w-full gap-2">
        <Button onPress={onSignIn} size="lg">
          {t('signIn')}
        </Button>
        <Button onPress={onFind} size="lg" variant="ghost">
          {t('findWithout')}
        </Button>
      </View>
    </View>
  );
}

type OrderRowsProps = {
  title: string;
  orders: readonly AccountOrder[];
  onOpen: (order: AccountOrder) => void;
};

/** A run of orders, each led by its day as a calendar leaf, in the event's own zone. */
export function OrderRows({ title, orders, onOpen }: OrderRowsProps) {
  const t = useTranslations('tickets');
  const language = useLocale();

  if (orders.length === 0) {
    return null;
  }

  return (
    <Section title={title}>
      <ListCard inset="leading">
        {orders.map((order) => {
          const leaf =
            order.startsAt === null
              ? null
              : dateLeafIn(order.startsAt, { timeZone: order.timezone, language });

          return (
            <ListRow
              key={order.code}
              leading={leaf && <DateTile day={leaf.day} month={leaf.month} />}
              onPress={() => {
                onOpen(order);
              }}
              pressOpens="page"
              subtitle={[order.venueName, order.city].filter(Boolean).join(', ')}
              title={order.eventName}
              titleLines={2}
              value={order.status === 'PAID' ? undefined : t(`status.${order.status}`)}
            />
          );
        })}
      </ListCard>
    </Section>
  );
}

export type TicketsScreenProps = {
  isSignedIn: boolean;
  /** The account's orders; undefined while they're first read. */
  orders: readonly AccountOrder[] | undefined;
  isError: boolean;
  now: number;
  onRetry: () => void;
  onOpen: (order: AccountOrder) => void;
  onSignIn: () => void;
  onFind: () => void;
  onAddContact: () => void;
  refreshControl?: ReactElement<RefreshControlProps>;
};

/**
 * The Tickets tab (doc 23's B2): signed in, every order the account's proved contacts reach, coming
 * up first; signed out, the way in, and Find my tickets without an account.
 */
export function TicketsScreen({
  isSignedIn,
  orders,
  isError,
  now,
  onRetry,
  onOpen,
  onSignIn,
  onFind,
  onAddContact,
  refreshControl,
}: TicketsScreenProps) {
  const t = useTranslations('tickets');
  const words = useTranslations('common');

  return (
    <TabScroll refreshControl={isSignedIn ? refreshControl : undefined}>
      <PageTitle title={t('title')} />
      {!isSignedIn ? (
        <SignedOut onFind={onFind} onSignIn={onSignIn} />
      ) : orders === undefined ? (
        isError ? (
          <ErrorState onRetry={onRetry} retry={words('retry')} title={t('loadFailed')} />
        ) : (
          <RowsSkeleton rows={4} />
        )
      ) : orders.length === 0 ? (
        <EmptyState
          action={{ label: t('addContact'), onPress: onAddContact, icon: 'add' }}
          description={t('noneLead')}
          icon="ticket"
          title={t('noneTitle')}
        />
      ) : (
        <Groups now={now} onOpen={onOpen} orders={orders} />
      )}
    </TabScroll>
  );
}

type GroupsProps = {
  orders: readonly AccountOrder[];
  now: number;
  onOpen: (order: AccountOrder) => void;
};

function Groups({ orders, now, onOpen }: GroupsProps) {
  const t = useTranslations('tickets');
  const { upcoming, past } = groupOrders(orders, now);

  return (
    <>
      <OrderRows onOpen={onOpen} orders={upcoming} title={t('upcoming')} />
      <OrderRows onOpen={onOpen} orders={past} title={t('past')} />
    </>
  );
}
