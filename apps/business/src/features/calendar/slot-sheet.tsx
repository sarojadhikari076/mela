import type { CalendarSlot, EnquiryValues } from '@mela/contracts';
import { adDay, bsDate } from '@mela/i18n';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { useLocale, useTranslations } from 'use-intl';

import { EnquiryForm } from '../../shared/enquiry-form';
import { useShortWhen } from '../../shared/short-dates';

import { SLOT_LOOKS } from './slot-words';

export type SlotSheetProps = {
  date: string;
  slot: CalendarSlot;
  /** Whether this person may hold, and the day is still to come and the slot not done. */
  canAct: boolean;
  /** Logs the family and holds the slot, or waitlists them on it: null once done, else why not. */
  onSend: (values: EnquiryValues) => Promise<string | null>;
  onOpenBooking: (bookingId: string) => void;
};

/**
 * One hall for one shift on one day, from the calendar (doc 22, P1d; decision 996), inside its
 * page sheet. Free: log the family and hold it, in one step. Taken: whose it is, their booking,
 * and the waitlist. A day that has passed only says what happened.
 */
export function SlotSheet({ date, slot, canAct, onSend, onOpenBooking }: SlotSheetProps) {
  return (
    <>
      <SlotAbout date={date} onOpenBooking={onOpenBooking} slot={slot} />
      {canAct && <Form isFree={slot.state === 'FREE'} onSend={onSend} />}
    </>
  );
}

type SlotAboutProps = Pick<SlotSheetProps, 'date' | 'slot' | 'onOpenBooking'>;

/**
 * The day and how the slot stands, led by its state's mark; who waits on it; and the way to the
 * family's booking, as rows of one card.
 */
function SlotAbout({ date, slot, onOpenBooking }: SlotAboutProps) {
  const t = useTranslations('slot');
  const language = useLocale();
  const when = useShortWhen();
  const family = slot.familyName ?? '';
  const says = {
    FREE: t('free'),
    HELD: t('heldBy', {
      family,
      until: slot.heldUntil ? when(slot.heldUntil) : '',
    }),
    CONFIRMED: t('bookedBy', { family }),
    COMPLETED: t('bookedBy', { family }),
    BLOCKED: t('takenBy', { family }),
  } satisfies Record<CalendarSlot['state'], string>;
  const look = SLOT_LOOKS[slot.state];
  const { bookingId } = slot;

  return (
    <ListCard inset="leading" look="inset">
      <ListRow
        key="state"
        leading={<IconTile name={look.icon} tone={look.tone} />}
        subtitle={says[slot.state]}
        subtitleTone={
          slot.state === 'HELD' ? 'warning' : slot.state === 'FREE' ? 'success' : 'muted'
        }
        title={`${bsDate(date, language)} · ${adDay(date, language)}`}
      />
      {slot.state !== 'FREE' && (
        <ListRow
          key="waiting"
          leading={<IconTile name="waitlist" />}
          title={t('waitingCount', { count: slot.waiting })}
        />
      )}
      {bookingId !== null && (
        <ListRow
          key="booking"
          leading={<IconTile name="person" />}
          onPress={() => {
            onOpenBooking(bookingId);
          }}
          title={t('openBooking', { family })}
        />
      )}
    </ListCard>
  );
}

type FormProps = { isFree: boolean; onSend: SlotSheetProps['onSend'] };

/** The family as taken down from the call, then hold or waitlist, in one request. */
function Form({ isFree, onSend }: FormProps) {
  const t = useTranslations('slot');

  return (
    <EnquiryForm
      onSend={onSend}
      send={t(isFree ? 'hold' : 'waitlist')}
      title={t(isFree ? 'holdTitle' : 'waitlistTitle')}
    />
  );
}
