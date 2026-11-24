import type { BookingMoney, BookingView, Headcount } from '@mela/contracts';
import { bsDate, whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { Button } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';
import type { Names } from '../../shared/slot-text';
import { BookingStatusChip } from '../../shared/status-chip';

import type { BookingActions } from './booking-actions';
import { Appointments, Details, Waitlist } from './booking-sections';
import { stepsFor, type Steps } from './booking-steps';
import { GuestsSection, hasFamilyPage } from './guests-section';
import { MoneySection } from './money-section';
import { QuoteSection } from './quote-section';
import { Where } from './where-section';

export { stepsFor } from './booking-steps';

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
};

/** A booking with a function to work from (decision 680): held, confirmed or completed, on a day. */
const hasFunction = ({ status, slot }: BookingView) =>
  slot !== null && (status === 'HELD' || status === 'CONFIRMED' || status === 'COMPLETED');

/** Whether a booking takes money now: confirmed, or held once the family agreed (decision 823). */
function takesMoneyNow(booking: BookingView): boolean {
  const isAgreed = booking.advanceMinor !== null;

  return booking.status === 'CONFIRMED' || (booking.status === 'HELD' && isAgreed);
}

/**
 * One family's booking (decisions 823, 997 and 1015), inside its running page: the family's name
 * large with its state, the function's facts, and the one step it is at (holding a date, or
 * recording a payment once they've agreed) beside its function sheet; then where it stands, the
 * quote and its sharing, the money, the family's guests and details, the slots they wait on and
 * their visits.
 */
export function BookingScreen(props: BookingScreenProps) {
  const { booking, canWrite, notices } = props;
  const steps = stepsFor(booking, canWrite);
  // Once the family agreed, taking their money is the booking's step (decision 823).
  const takesMoney = props.canTake && takesMoneyNow(booking);

  return (
    <>
      <Heading booking={booking} />
      {notices}
      <MainSteps {...props} steps={steps} takesMoney={takesMoney} />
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
    </>
  );
}

type HeadingProps = { booking: BookingView };

/**
 * The page's title: its state as a chip over the family's name at a page title's size, and
 * "Pasni · 120 guests · 18 Poush 2083" under it; the hall and shift are in their own section.
 */
function Heading({ booking }: HeadingProps) {
  const t = useTranslations('bookings');
  const occasion = useTranslations('booking.occasion');
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const facts = [
    occasion(booking.occasion),
    booking.guests === null
      ? null
      : `${String(booking.guests)} ${t('booking.guests').toLowerCase()}`,
    booking.slot ? bsDate(booking.slot.date, language) : t('list.noSlot'),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View className="gap-2">
      <View className="flex-row">
        <BookingStatusChip status={booking.status} />
      </View>
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        {booking.familyName}
      </Text>
      <Text className="text-sm text-muted">{facts}</Text>
    </View>
  );
}

type MainStepsProps = BookingScreenProps & { steps: Steps; takesMoney: boolean };

type Step = { label: string; icon: IconName; onPress: () => void };

/**
 * The booking's one step, as the page's one primary button: holding a date for an enquiry, or
 * taking the family's money once they've agreed. Its function sheet beside it, once there is one.
 */
function MainSteps({
  booking,
  steps,
  takesMoney,
  onHold,
  onRecordPayment,
  onOpenSheet,
}: MainStepsProps) {
  const t = useTranslations('bookings.booking');
  const step: Step | null = steps.canHold
    ? { label: t('hold'), icon: 'calendar', onPress: onHold }
    : takesMoney
      ? { label: t('addPayment'), icon: 'cash', onPress: onRecordPayment }
      : null;
  const hasSheet = hasFunction(booking);

  if (!step && !hasSheet) {
    return null;
  }

  return (
    // Side by side, each half the width, so each label is short enough to fit its half at the
    // body's size with the button's padding kept: "Add payment", not "Record a payment" (1082).
    <View className="flex-row gap-3">
      {step && (
        <Button className="flex-1" onPress={step.onPress}>
          <Icon name={step.icon} size={17} tone="accent-foreground" />
          <Button.Label>{step.label}</Button.Label>
        </Button>
      )}
      {hasSheet && (
        <Button className="flex-1" onPress={onOpenSheet} variant="secondary">
          <Icon name="document" size={17} tone="accent-soft-foreground" />
          <Button.Label>{t('sheet')}</Button.Label>
        </Button>
      )}
    </View>
  );
}

type CancelledProps = { booking: BookingView };

/** "Cancelled on 2 Mangsir 2083", and why, first on a cancelled booking (decision 823). */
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
