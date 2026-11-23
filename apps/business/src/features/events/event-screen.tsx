import type {
  EVENT_ACTIONS,
  EventReadiness,
  EventView,
  RefundRun,
  SalesSummary,
} from '@mela/contracts';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { Notice } from '@mela/native/ui/notice';
import { Section } from '@mela/native/ui/section';
import { StatsSkeleton } from '@mela/native/ui/skeletons';
import { Button } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { RowList } from '../../shared/row-list';
import { RunningPage } from '../../shared/running-page';

import { Checklist, Cover, Header, Refunds, SalesFigures, TicketSales } from './event-parts';

export type EventAction = (typeof EVENT_ACTIONS)[number];

/** The pages that run an event, each shown to the roles that can read it. */
export const RUN_PLACES = ['door', 'attendees', 'guests', 'boxOffice', 'issues'] as const;

export type RunPlace = (typeof RUN_PLACES)[number];

export type EventScreenProps = {
  event: EventView;
  /** Undefined until the API has answered, and for a role that can't change it. */
  readiness: EventReadiness | undefined;
  sales: SalesSummary | undefined;
  /** Whether its sales couldn't be read, so their shape isn't shown for ever. */
  salesFailed?: boolean;
  /** A cancelled event's refunds, for a role that can send them; else undefined. */
  refundRun: RefundRun | undefined;
  isBusy: boolean;
  onAction: (action: EventAction) => void;
  onRefundEveryone: () => void;
  onRetryRefunds: () => void;
  /** The pages that run it which the account's role can read. */
  places: readonly RunPlace[];
  onPlace: (place: RunPlace) => void;
  /** The pages that set it up, for a role that can change it (decision 1023). */
  setup?: ReactNode;
  isRefreshing: boolean;
  onRefresh: () => void;
};

/** Each page that runs it, by the icon its tab and its row share. */
const PLACE_ICONS: Record<RunPlace, IconName> = {
  door: 'scan',
  guests: 'guests',
  boxOffice: 'boxOffice',
  attendees: 'person',
  issues: 'issue',
};

type RunProps = Pick<EventScreenProps, 'places' | 'onPlace'>;

/** The door, its attendees, the guest list, the box office and its issues, each on its own page. */
function Run({ places, onPlace }: RunProps) {
  const t = useTranslations('events.run');

  return (
    <Section title={t('title')}>
      <RowList
        look="inset"
        rows={places.map((place) => ({
          key: place,
          icon: PLACE_ICONS[place],
          title: t(place),
          description: t(`${place}Hint`),
          onPress: () => {
            onPlace(place);
          },
        }))}
      />
    </Section>
  );
}

/** Each lifecycle action, in the order the dashboard lists them, with its look. */
const ACTIONS = [
  { action: 'PUBLISH', icon: 'live', variant: 'primary', tone: 'accent-foreground' },
  { action: 'UNPUBLISH', icon: 'undo', variant: 'secondary', tone: 'accent-soft-foreground' },
  { action: 'CANCEL', icon: 'close', variant: 'danger-soft', tone: 'danger-soft-foreground' },
  { action: 'ARCHIVE', icon: 'inbox', variant: 'secondary', tone: 'accent-soft-foreground' },
] as const satisfies readonly {
  action: EventAction;
  icon: IconName;
  variant: string;
  tone: string;
}[];

type ActionsProps = Pick<EventScreenProps, 'readiness' | 'isBusy' | 'onAction'>;

/** The lifecycle actions the API allows now, publishing only once a draft is ready. */
function Actions({ readiness, isBusy, onAction }: ActionsProps) {
  const t = useTranslations('events');
  const allowed = ACTIONS.filter(({ action }) => readiness?.actions.includes(action));

  if (allowed.length === 0) {
    return null;
  }

  return (
    <View className="gap-3">
      {allowed.map(({ action, icon, variant, tone }) => (
        <Button
          isDisabled={isBusy || (action === 'PUBLISH' && readiness?.isReady !== true)}
          key={action}
          onPress={() => {
            onAction(action);
          }}
          variant={variant}
        >
          <Icon name={icon} size={17} tone={tone} />
          <Button.Label>{t(`actions.${action}`)}</Button.Label>
        </Button>
      ))}
    </View>
  );
}

type StandingProps = Pick<EventScreenProps, 'event' | 'refundRun'>;

/** What a cancelled or archived event says first: why it can't sell, and what happens next. */
function Standing({ event, refundRun }: StandingProps) {
  const t = useTranslations('events.detail');

  if (event.status === 'CANCELLED') {
    return (
      <Notice
        description={refundRun ? t('cancelledBody') : t('cancelledBodyAsk')}
        icon="alert"
        title={t('cancelledTitle')}
        tone="danger"
      />
    );
  }

  return event.status === 'ARCHIVED' ? (
    <Notice
      description={t('archivedBody')}
      icon="inbox"
      title={t('archivedTitle')}
      tone="warning"
    />
  ) : null;
}

type SalesPartProps = Pick<EventScreenProps, 'sales' | 'salesFailed'>;

/**
 * What it has sold, its figures' shape until they arrive, and ticket by ticket. An event with no
 * orders yet, such as a draft, shows nothing rather than a block of noughts (decision 1015).
 */
function Sales({ sales, salesFailed = false }: SalesPartProps) {
  if (!sales) {
    return salesFailed ? null : <StatsSkeleton />;
  }

  if (sales.orderCount === 0) {
    return null;
  }

  return (
    <>
      <SalesFigures sales={sales} />
      <TicketSales sales={sales} />
    </>
  );
}

/**
 * An event on its own page (doc 23's M5), the dashboard's overview on a phone: its artwork, its
 * name and how it stands, when and where; then what a cancellation or a draft needs, the pages that
 * run it, what it has sold and ticket by ticket, and the lifecycle actions the API allows now.
 */
export function EventScreen(props: EventScreenProps) {
  const t = useTranslations('events');
  const { event, readiness, refundRun, isBusy, isRefreshing, onRefresh } = props;

  // Read already, so the frame's failure never shows: a pull reads it all again.
  return (
    <RunningPage
      failed={false}
      isLoaded
      isRefreshing={isRefreshing}
      onRefresh={onRefresh}
      onRetry={onRefresh}
      words={{ failed: t('notFound'), retry: t('retry') }}
    >
      <View className="gap-5">
        {event.coverImageUrl ? <Cover url={event.coverImageUrl} /> : null}
        <Header event={event} />
      </View>
      <Standing event={event} refundRun={refundRun} />
      {refundRun && (
        <Refunds
          isBusy={isBusy}
          onRefundEveryone={props.onRefundEveryone}
          onRetryRefunds={props.onRetryRefunds}
          run={refundRun}
        />
      )}
      {event.status === 'DRAFT' && readiness && <Checklist readiness={readiness} />}
      {props.setup}
      {props.places.length > 0 && <Run onPlace={props.onPlace} places={props.places} />}
      <Sales sales={props.sales} salesFailed={props.salesFailed} />
      <Actions isBusy={isBusy} onAction={props.onAction} readiness={readiness} />
    </RunningPage>
  );
}
