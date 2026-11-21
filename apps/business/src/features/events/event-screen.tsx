import type {
  EVENT_ACTIONS,
  EventReadiness,
  EventView,
  RefundRun,
  SalesSummary,
} from '@mela/contracts';
import { formatDateTimeIn, formatMoney } from '@mela/i18n';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, Card, Chip, Separator } from 'heroui-native';
import { Fragment, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';
import { RowList } from '../../shared/row-list';

import { STATUS_COLORS } from './events-screen';

export type EventAction = (typeof EVENT_ACTIONS)[number];

/** The pages that run an event, each shown to the roles that can read it. */
export const RUN_PLACES = ['door', 'guests', 'boxOffice'] as const;

export type RunPlace = (typeof RUN_PLACES)[number];

export type EventScreenProps = {
  event: EventView;
  /** Undefined until the API has answered, and for a role that can't change it. */
  readiness: EventReadiness | undefined;
  sales: SalesSummary | undefined;
  /** A cancelled event's refunds, for a role that can send them; else undefined. */
  refundRun: RefundRun | undefined;
  isBusy: boolean;
  onAction: (action: EventAction) => void;
  onRefundEveryone: () => void;
  onRetryRefunds: () => void;
  /** The pages that run it which the account's role can read. */
  places: readonly RunPlace[];
  onPlace: (place: RunPlace) => void;
};

type SectionProps = { title: string; children: ReactNode };

function Section({ title, children }: SectionProps) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {title}
      </Text>
      <Card>
        <Card.Body className="gap-2">{children}</Card.Body>
      </Card>
    </View>
  );
}

type SalesProps = { sales: SalesSummary };

/** What it has sold: the money, the orders, and each ticket's share. */
function Sales({ sales }: SalesProps) {
  const t = useTranslations('events');

  return (
    <Section title={t('detail.kpis.revenue')}>
      <Text className="text-3xl font-semibold text-foreground tabular-nums">
        {formatMoney(sales.gross)}
      </Text>
      <Text className="text-sm text-muted">
        {t('detail.kpis.revenueDetail', {
          orders: sales.orderCount,
          receives: formatMoney(sales.organiserReceives),
        })}
      </Text>
      {sales.byTicket.map((ticket) => (
        <Fragment key={ticket.ticketTypeId}>
          <Separator />
          <View accessible className="flex-row justify-between gap-3">
            <Text className="flex-1 text-base text-foreground">{ticket.name}</Text>
            <Text className="text-base text-foreground tabular-nums">
              {t('ticketLine', { sold: ticket.sold, revenue: formatMoney(ticket.revenue) })}
            </Text>
          </View>
        </Fragment>
      ))}
    </Section>
  );
}

type ChecklistProps = { readiness: EventReadiness };

/** What a draft still needs before it can go on sale, which is set up on the dashboard. */
function Checklist({ readiness }: ChecklistProps) {
  const t = useTranslations('events');

  return (
    <Section title={t('checklist')}>
      {readiness.checks.map(({ check, isDone, isRequired }) => (
        <Text
          className={isDone ? 'text-base text-success' : 'text-base text-foreground'}
          key={check}
        >
          {`${isDone ? '✓' : isRequired ? '•' : '○'} ${t(`labels.readiness.${check}`)}`}
        </Text>
      ))}
      {!readiness.isReady && <Text className="text-sm text-muted">{t('finishOnDashboard')}</Text>}
    </Section>
  );
}

type RefundsProps = Pick<EventScreenProps, 'isBusy' | 'onRefundEveryone' | 'onRetryRefunds'> & {
  run: RefundRun;
};

/** Refunding everyone after a cancellation: what's owed, what went back, and what didn't. */
function Refunds({ run, isBusy, onRefundEveryone, onRetryRefunds }: RefundsProps) {
  const t = useTranslations('events.refundRun');
  const total = run.refundedOrders + run.remainingOrders + run.inProgressOrders;

  return (
    <Section title={run.status === 'RUNNING' ? t('titleRunning') : t('title')}>
      {run.status === 'NOT_STARTED' ? (
        <Text className="text-base text-foreground">
          {t('owed', { count: run.remainingOrders, amount: formatMoney(run.remaining) })}
        </Text>
      ) : (
        <>
          <Text className="text-base text-foreground">
            {t('done', { finished: run.refundedOrders, total })}
          </Text>
          <Text className="text-sm text-muted">
            {t('wentBack', { count: run.refundedOrders, amount: formatMoney(run.refunded) })}
          </Text>
        </>
      )}
      {run.status === 'RUNNING' && <Text className="text-sm text-muted">{t('running')}</Text>}
      {run.failures.length > 0 && (
        <Text className="text-sm text-danger">{t('failed', { count: run.failures.length })}</Text>
      )}
      {run.manualOrders > 0 && (
        <Text className="text-sm text-muted">{t('manual', { count: run.manualOrders })}</Text>
      )}
      {run.status === 'NOT_STARTED' && run.remainingOrders > 0 && (
        <Button isDisabled={isBusy} onPress={onRefundEveryone} variant="danger">
          {t('refundEveryone')}
        </Button>
      )}
      {run.failures.length > 0 && run.status !== 'RUNNING' && (
        <Button isDisabled={isBusy} onPress={onRetryRefunds} variant="secondary">
          {t('retry')}
        </Button>
      )}
    </Section>
  );
}

type RunProps = Pick<EventScreenProps, 'places' | 'onPlace'>;

/** The door, the guest list and the box office: running it, each on its own page. */
function Run({ places, onPlace }: RunProps) {
  const t = useTranslations('events.run');

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {t('title')}
      </Text>
      <RowList
        rows={places.map((place) => ({
          key: place,
          title: t(place),
          description: t(`${place}Hint`),
          onPress: () => {
            onPlace(place);
          },
        }))}
      />
    </View>
  );
}

/** Each lifecycle action, in the order the dashboard lists them. */
const ACTIONS: readonly EventAction[] = ['PUBLISH', 'UNPUBLISH', 'CANCEL', 'ARCHIVE'];

/**
 * An event on its own page (doc 23's M5), the dashboard's overview on a phone: when and where, its
 * status, what it has sold ticket by ticket, what a draft still needs, the lifecycle actions the
 * API allows now, and, once cancelled, refunding everyone.
 */
export function EventScreen(props: EventScreenProps) {
  const t = useTranslations('events');
  const language = useLocale();
  const { event, readiness, sales, refundRun, isBusy } = props;
  const actions = ACTIONS.filter((action) => readiness?.actions.includes(action));

  return (
    <Screen edges={BELOW_HEADER}>
      <ScrollView contentContainerClassName="gap-6 p-6" contentInsetAdjustmentBehavior="automatic">
        <View className="gap-2">
          <View className="flex-row items-center gap-2">
            <Text accessibilityRole="header" className="shrink text-2xl font-bold text-foreground">
              {event.name}
            </Text>
            <Chip color={STATUS_COLORS[event.status]} size="sm" variant="soft">
              {t(`labels.status.${event.status}`)}
            </Chip>
          </View>
          <Text className="text-base text-muted">
            {[
              formatDateTimeIn(event.startsAt, { timeZone: event.timezone, language }),
              event.venueName,
              event.city,
            ]
              .filter((part) => part !== '')
              .join(' · ')}
          </Text>
        </View>
        {event.status === 'CANCELLED' && (
          <Notice status="danger" title={t('detail.cancelledTitle')}>
            {refundRun ? t('detail.cancelledBody') : t('detail.cancelledBodyAsk')}
          </Notice>
        )}
        {event.status === 'ARCHIVED' && (
          <Notice status="warning" title={t('detail.archivedTitle')}>
            {t('detail.archivedBody')}
          </Notice>
        )}
        {refundRun && (
          <Refunds
            isBusy={isBusy}
            onRefundEveryone={props.onRefundEveryone}
            onRetryRefunds={props.onRetryRefunds}
            run={refundRun}
          />
        )}
        {props.places.length > 0 && <Run onPlace={props.onPlace} places={props.places} />}
        {sales && <Sales sales={sales} />}
        {event.status === 'DRAFT' && readiness && <Checklist readiness={readiness} />}
        {actions.length > 0 && (
          <View className="gap-3">
            {actions.map((action) => (
              <Button
                isDisabled={isBusy || (action === 'PUBLISH' && readiness?.isReady !== true)}
                key={action}
                onPress={() => {
                  props.onAction(action);
                }}
                variant={
                  action === 'PUBLISH'
                    ? 'primary'
                    : action === 'CANCEL'
                      ? 'danger-soft'
                      : 'secondary'
                }
              >
                {t(`actions.${action}`)}
              </Button>
            ))}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}
