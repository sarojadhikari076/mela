import type { BookingMoney, BookingView, Headcount } from '@mela/contracts';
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
import { GuestsSection, hasFamilyPage } from './guests-section';
import { MoneySection } from './money-section';
import { QuoteSection } from './quote-section';

export type BookingScreenProps = BookingActions & {
  booking: BookingView;
  /** Null for a role that may not read it, undefined while it is read. */
  money: BookingMoney | null | undefined;
  names: Names;
  canWrite: boolean;
  /** Finance, owners and admins take money (decision 671). */
  canTake: boolean;
  /** Whether the venue has saved its booking terms, which a schedule needs. */
  hasTerms: boolean;
  /** The family's headcount, from the hold on; undefined before or while read. */
  headcount?: Headcount;
  notices?: ReactNode;
  isRefreshing: boolean;
  onRefresh: () => void;
};

/**
 * Which steps a booking offers (doc 22, P1d and P1g): holding for an enquiry; moving, releasing
 * and cancelling a hold the family hasn't agreed; and once they've agreed, while it still stands,
 * moving its date, changing its plates, releasing it or cancelling it by its terms. A hold past
 * its time is free for anyone, so it offers neither until held again.
 */
/** A booking with a function to work from (decision 680): held, confirmed or completed, on a day. */
export const hasFunction = ({ status, slot }: BookingView) =>
  slot !== null && (status === 'HELD' || status === 'CONFIRMED' || status === 'COMPLETED');

/** Whether a booking takes money now: confirmed, or held once the family agreed (decision 823). */
export function takesMoneyNow(booking: BookingView): boolean {
  const isAgreed = booking.advanceMinor !== null;

  return booking.status === 'CONFIRMED' || (booking.status === 'HELD' && isAgreed);
}

/** Whether an agreed booking still stands: confirmed, or held with time left on its hold. */
function isLive(booking: BookingView, now: Date): boolean {
  return (
    booking.status === 'CONFIRMED' ||
    (booking.status === 'HELD' && booking.heldUntil !== null && new Date(booking.heldUntil) > now)
  );
}

export function stepsFor(booking: BookingView, canWrite: boolean, now = new Date()) {
  const isAgreed = booking.advanceMinor !== null;
  const isHeld = booking.status === 'HELD' && !isAgreed;
  const isOpen = booking.status !== 'COMPLETED' && booking.status !== 'CANCELLED';

  return {
    canHold: canWrite && booking.status === 'ENQUIRY',
    canMove: canWrite && isHeld,
    canCancel: canWrite && (booking.status === 'ENQUIRY' || isHeld),
    canEdit: canWrite && isOpen,
    canChangeAgreed: canWrite && isAgreed && isLive(booking, now),
  };
}

/**
 * One family's booking (decision 823; decision 997): its name and state, the function's facts and
 * the one step it is at (holding a date, or recording a payment once they've agreed), then where it
 * stands, the quote and its sharing, the money, the family's details, the slots they wait on and
 * their visits.
 */
export function BookingScreen(props: BookingScreenProps) {
  const { booking, names, canWrite, notices, isRefreshing, onRefresh, onHold } = props;
  const t = useTranslations('bookings.booking');
  const money = useTranslations('money');
  const steps = stepsFor(booking, canWrite);
  // Once the family agreed, taking their money is the booking's step (decision 823).
  const takesMoney = props.canTake && takesMoneyNow(booking);

  return (
    <TabScroll refreshControl={<RefreshControl onRefresh={onRefresh} refreshing={isRefreshing} />}>
      <Heading booking={booking} names={names} />
      {notices}
      {steps.canHold && <Button onPress={onHold}>{t('hold')}</Button>}
      {takesMoney && <Button onPress={props.onRecordPayment}>{money('panelRecord')}</Button>}
      {hasFunction(booking) && (
        <Button onPress={props.onOpenSheet} variant="secondary">
          {t('sheet')}
        </Button>
      )}
      <Cancelled booking={booking} />
      <Where {...props} steps={steps} />
      <QuoteSection {...props} />
      {props.money && (
        <MoneySection
          {...props}
          canSchedule={props.canWrite && props.hasTerms}
          money={props.money}
          recordsHere={!takesMoney}
        />
      )}
      {hasFamilyPage(booking) && (
        <GuestsSection
          booking={booking}
          headcount={props.headcount}
          onShareFamilyPage={props.onShareFamilyPage}
        />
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

type SlotStepsProps = Pick<
  BookingActions,
  'onHold' | 'onRelease' | 'onCancel' | 'onChangePlates'
> & { steps: Steps; isHeld: boolean };

/** Moving, releasing and cancelling a hold the family hasn't agreed, or one they have. */
function SlotSteps({ steps, isHeld, onHold, onRelease, onCancel, onChangePlates }: SlotStepsProps) {
  const t = useTranslations('bookings.booking');
  const changes = useTranslations('bookings.changes');

  if (steps.canChangeAgreed) {
    return (
      <View className="flex-row flex-wrap gap-2">
        <Button onPress={onHold} size="sm" variant="secondary">
          {changes('move')}
        </Button>
        <Button onPress={onChangePlates} size="sm" variant="secondary">
          {changes('plates')}
        </Button>
        {isHeld && (
          <Button onPress={onRelease} size="sm" variant="secondary">
            {changes('release')}
          </Button>
        )}
        <Button onPress={onCancel} size="sm" variant="danger-soft">
          {changes('cancel')}
        </Button>
      </View>
    );
  }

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
function Where({ booking, names, steps, ...actions }: WhereProps) {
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
          <SlotSteps {...actions} isHeld={booking.status === 'HELD'} steps={steps} />
        </Card.Body>
      </Card>
    </Section>
  );
}
