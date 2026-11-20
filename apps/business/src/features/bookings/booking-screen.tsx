import type { BookingView } from '@mela/contracts';
import { whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';
import { useSlotText, type Names } from '../../shared/slot-text';
import { BookingStatusChip } from '../../shared/status-chip';
import { TabScroll } from '../../shared/tab-scroll';

import type { BookingActions } from './booking-actions';
import { Appointments, Details, Section, Waitlist } from './booking-sections';

export type BookingScreenProps = BookingActions & {
  booking: BookingView;
  names: Names;
  canWrite: boolean;
  notices?: ReactNode;
  isRefreshing: boolean;
  onRefresh: () => void;
};

/**
 * Which steps a booking offers (doc 22, P1d): holding for an enquiry; moving, releasing and
 * cancelling a hold the family hasn't agreed. A hold past its time is free for anyone, so it
 * offers holding again. An agreed booking's changes come with its quote (doc 12's M2).
 */
export function stepsFor(booking: BookingView, canWrite: boolean) {
  const isAgreed = booking.advanceMinor !== null;
  const isHeld = booking.status === 'HELD' && !isAgreed;
  const isOpen = booking.status !== 'COMPLETED' && booking.status !== 'CANCELLED';

  return {
    canHold: canWrite && booking.status === 'ENQUIRY',
    canMove: canWrite && isHeld,
    canCancel: canWrite && (booking.status === 'ENQUIRY' || isHeld),
    canEdit: canWrite && isOpen,
  };
}

/**
 * One family's booking (decision 823; decision 997): its name and state, the function's facts and
 * the one step it is at, then where it stands, the quote and money (on the dashboard until M2's
 * money), the family's details, the slots they wait on and their visits and tastings.
 */
export function BookingScreen(props: BookingScreenProps) {
  const { booking, names, canWrite, notices, isRefreshing, onRefresh, onHold } = props;
  const t = useTranslations('bookings.booking');
  const steps = stepsFor(booking, canWrite);

  return (
    <TabScroll refreshControl={<RefreshControl onRefresh={onRefresh} refreshing={isRefreshing} />}>
      <Heading booking={booking} names={names} />
      {notices}
      {steps.canHold && <Button onPress={onHold}>{t('hold')}</Button>}
      <Cancelled booking={booking} />
      <Where {...props} steps={steps} />
      {booking.status !== 'ENQUIRY' && booking.status !== 'CANCELLED' && (
        <Section title={t('hereLater')}>
          <Card>
            <Card.Body className="gap-3">
              <Text className="text-sm text-muted">{t('onDashboard')}</Text>
              <Button
                className="self-start"
                onPress={props.onOpenDashboard}
                size="sm"
                variant="secondary"
              >
                {t('openDashboard')}
              </Button>
            </Card.Body>
          </Card>
        </Section>
      )}
      <Details {...props} canChange={steps.canEdit} />
      {booking.waitlist.length > 0 && <Waitlist {...props} canChange={steps.canEdit} />}
      <Appointments {...props} canChange={steps.canEdit} />
    </TabScroll>
  );
}

type HeadingProps = { booking: BookingView; names: Names };

/** "Pasni · 120 guests · Mangal Hall · Morning · 18 Poush 2083 (Sat 2 Jan)", under the name. */
function Heading({ booking, names }: HeadingProps) {
  const t = useTranslations('bookings');
  const occasion = useTranslations('booking.occasion');
  const slotText = useSlotText(names);
  const facts = [
    occasion(booking.occasion),
    booking.guests === null
      ? null
      : `${String(booking.guests)} ${t('booking.guests').toLowerCase()}`,
    booking.slot ? slotText(booking.slot) : t('list.noSlot'),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-center gap-2">
        <Text accessibilityRole="header" className="shrink text-3xl font-bold text-foreground">
          {booking.familyName}
        </Text>
        <BookingStatusChip status={booking.status} />
      </View>
      <Text className="text-base text-muted">{facts}</Text>
    </View>
  );
}

/** "Cancelled on 2 Mangsir 2083", and why, first on a cancelled booking (decision 823). */
type CancelledProps = { booking: BookingView };

function Cancelled({ booking }: CancelledProps) {
  const t = useTranslations('bookings.booking');
  const language = useLocale();

  if (!booking.cancelledAt) {
    return null;
  }

  return (
    <Notice
      status="danger"
      title={t('cancelled', { when: whenInNepal(booking.cancelledAt, language) })}
    >
      {booking.cancelReason ?? undefined}
    </Notice>
  );
}

type Steps = ReturnType<typeof stepsFor>;

type WhereProps = BookingScreenProps & { steps: Steps };

type SlotStepsProps = Pick<BookingActions, 'onHold' | 'onRelease' | 'onCancel'> & { steps: Steps };

/** Moving, releasing and cancelling a hold the family hasn't agreed. */
function SlotSteps({ steps, onHold, onRelease, onCancel }: SlotStepsProps) {
  const t = useTranslations('bookings.booking');

  if (!steps.canMove && !steps.canCancel) {
    return null;
  }

  return (
    <View className="flex-row flex-wrap gap-2">
      {steps.canMove && (
        <Button onPress={onHold} size="sm" variant="secondary">
          {t('move')}
        </Button>
      )}
      {steps.canMove && (
        <Button onPress={onRelease} size="sm" variant="secondary">
          {t('release')}
        </Button>
      )}
      {steps.canCancel && (
        <Button onPress={onCancel} size="sm" variant="danger-soft">
          {t('cancel')}
        </Button>
      )}
    </View>
  );
}

/** The hall, shift and day, how long a hold lasts or when it lapsed, and its steps. */
function Where({ booking, names, steps, onHold, onRelease, onCancel }: WhereProps) {
  const t = useTranslations('bookings.booking');
  const language = useLocale();
  const slotText = useSlotText(names);
  const isStanding = booking.status !== 'ENQUIRY' && booking.status !== 'CANCELLED';
  const lapsed = booking.status === 'ENQUIRY' ? booking.lapsedAt : null;

  return (
    <Section title={t('slot')}>
      <Card>
        <Card.Body className="gap-3">
          <Text className="text-base font-medium text-foreground">
            {booking.slot && !isStanding
              ? t('askedFor', { slot: slotText(booking.slot) })
              : booking.slot
                ? slotText(booking.slot)
                : t('noSlot')}
          </Text>
          {booking.heldUntil && (
            <Text className="text-sm text-muted">
              {t('heldUntil', { until: whenInNepal(booking.heldUntil, language) })}
            </Text>
          )}
          {lapsed && (
            <Text className="text-sm text-warning">
              {t('lapsed', { when: whenInNepal(lapsed, language) })}
            </Text>
          )}
          <SlotSteps onCancel={onCancel} onHold={onHold} onRelease={onRelease} steps={steps} />
        </Card.Body>
      </Card>
    </Section>
  );
}
