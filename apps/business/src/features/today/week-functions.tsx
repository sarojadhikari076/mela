import type { BookingSummary, ForwardBook } from '@mela/contracts';
import { EmptyState } from '@mela/native/ui/empty-state';
import { ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { useTranslations } from 'use-intl';

import { DayGroups } from '../../shared/day-groups';
import type { Names } from '../../shared/slot-text';

type WeekFunctionsProps = {
  book: ForwardBook;
  names: Names;
  onOpenBooking: (bookingId: string) => void;
};

/** The functions from today to the week's end, a day at a time, as the forward book orders them. */
export function WeekFunctions({ book, names, onOpenBooking }: WeekFunctionsProps) {
  const t = useTranslations('today');

  return (
    <Section title={t('week.title')}>
      {book.functions.every(({ slot }) => slot === null) ? (
        <EmptyState icon="function" isInline title={t('week.empty')} />
      ) : (
        <DayGroups
          dateOf={({ slot }) => slot?.date}
          items={book.functions}
          render={(booking) => (
            <FunctionLine booking={booking} key={booking.id} names={names} onOpen={onOpenBooking} />
          )}
          today={book.today}
        />
      )}
    </Section>
  );
}

type FunctionLineProps = {
  booking: BookingSummary;
  names: Names;
  onOpen: (bookingId: string) => void;
};

/**
 * A family's function: the occasion, shift and hall under its name. Confirmed is how a function
 * in the week usually stands, so only a hold or a finished one says so first, a hold in amber.
 */
function FunctionLine({ booking, names, onOpen }: FunctionLineProps) {
  const t = useTranslations('today');
  const status = useTranslations('booking.status');
  const occasion = useTranslations('booking.occasion');
  const where = booking.slot
    ? `${names.shifts[booking.slot.shiftId] ?? '—'} · ${names.halls[booking.slot.hallId] ?? '—'}`
    : '';

  return (
    <ListRow
      accessibilityHint={t('opensBooking')}
      onPress={() => {
        onOpen(booking.id);
      }}
      subtitle={[
        booking.status === 'CONFIRMED' ? '' : status(booking.status),
        occasion(booking.occasion),
        where,
      ]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleTone={booking.status === 'HELD' ? 'warning' : 'muted'}
      title={booking.familyName}
    />
  );
}
