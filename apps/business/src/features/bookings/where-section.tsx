import { weekdayOf, type BookingView } from '@mela/contracts';
import {
  adDay,
  bikramSambatOfDate,
  bsDate,
  dateInNepal,
  inNepaliDigits,
  weekdayName,
  whenInNepal,
} from '@mela/i18n';
import { DateTile } from '@mela/native/ui/date-tile';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { useLocale, useTranslations } from 'use-intl';

import { slotPlace, type Names } from '../../shared/slot-text';

import type { BookingActions } from './booking-actions';
import type { Steps } from './booking-steps';

type WhereProps = Pick<BookingActions, 'onHold' | 'onRelease' | 'onCancel' | 'onChangePlates'> & {
  booking: BookingView;
  names: Names;
  steps: Steps;
};

/**
 * The hall and shift, the day under them, led by the day as a calendar leaf (its weekday over its
 * Bikram Sambat date, today's in the accent); then the steps it offers, as rows of the same list,
 * cancelling last in the danger colour; and how long a hold lasts, or when it lapsed, as the
 * section's footnote (decision 1015).
 */
export function Where({ booking, names, steps, ...actions }: WhereProps) {
  const t = useTranslations('bookings.booking');
  const changes = useTranslations('bookings.changes');
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const rows = stepRows({ steps, isHeld: booking.status === 'HELD', ...actions }, t, changes);
  const isStanding = booking.status !== 'ENQUIRY' && booking.status !== 'CANCELLED';
  const lapsed = booking.status === 'ENQUIRY' ? booking.lapsedAt : null;
  const { slot } = booking;

  return (
    <Section
      footer={
        booking.heldUntil
          ? t('heldUntil', { until: whenInNepal(booking.heldUntil, language) })
          : lapsed
            ? t('lapsed', { when: whenInNepal(lapsed, language) })
            : undefined
      }
      title={t('slot')}
    >
      <ListCard inset="leading">
        <ListRow
          key="slot"
          leading={slot ? <DayLeaf date={slot.date} /> : <IconTile name="calendar" />}
          subtitle={
            slot ? `${bsDate(slot.date, language)} · ${adDay(slot.date, language)}` : undefined
          }
          title={
            slot && !isStanding
              ? t('askedFor', { slot: slotPlace(names, slot) })
              : slot
                ? slotPlace(names, slot)
                : t('noSlot')
          }
        />
        {rows.map((step) => (
          <ListRow
            isDestructive={step.isDestructive}
            key={step.label}
            leading={<IconTile name={step.icon} tone={step.isDestructive ? 'danger' : 'neutral'} />}
            onPress={step.onPress}
            pressOpens={step.isAction ? 'action' : 'page'}
            title={step.label}
          />
        ))}
      </ListCard>
    </Section>
  );
}

type DayLeafProps = { date: string };

/** A booking's day as a leaf: the weekday small over the Bikram Sambat date, in the reader's digits. */
function DayLeaf({ date }: DayLeafProps) {
  const language = useLocale();
  const day = bikramSambatOfDate(date)?.day ?? Number(date.slice(8, 10));

  return (
    <DateTile
      day={language === 'ne' ? inNepaliDigits(day) : String(day)}
      isHighlighted={date === dateInNepal(new Date())}
      month={weekdayName(weekdayOf(date), language)}
    />
  );
}

/** A step: a page it opens, or, where `isAction`, what it does after a yes, as releasing. */
type StepRow = {
  label: string;
  icon: IconName;
  onPress: () => void;
  isDestructive?: boolean;
  isAction?: boolean;
};

type StepArgs = Omit<WhereProps, 'booking' | 'names'> & { isHeld: boolean };

/**
 * Moving, releasing and cancelling a hold the family hasn't agreed; or, once they have, moving
 * the date, changing the plates, releasing it while it is only held, and cancelling by the terms.
 */
function stepRows(
  { steps, isHeld, onHold, onRelease, onCancel, onChangePlates }: StepArgs,
  t: ReturnType<typeof useTranslations<'bookings.booking'>>,
  changes: ReturnType<typeof useTranslations<'bookings.changes'>>,
): StepRow[] {
  if (steps.canChangeAgreed) {
    return [
      { label: changes('move'), icon: 'calendar', onPress: onHold },
      { label: changes('plates'), icon: 'food', onPress: onChangePlates },
      ...(isHeld
        ? [{ label: changes('release'), icon: 'undo', onPress: onRelease, isAction: true } as const]
        : []),
      { label: changes('cancel'), icon: 'close', onPress: onCancel, isDestructive: true },
    ];
  }

  return [
    ...(steps.canMove
      ? ([
          { label: t('move'), icon: 'calendar', onPress: onHold },
          { label: t('release'), icon: 'undo', onPress: onRelease, isAction: true },
        ] as const)
      : []),
    ...(steps.canCancel
      ? [{ label: t('cancel'), icon: 'close', onPress: onCancel, isDestructive: true } as const]
      : []),
  ];
}
