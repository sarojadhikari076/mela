import type { AppointmentView, BookingView } from '@mela/contracts';
import { whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SeeAll, Section } from '@mela/native/ui/section';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { phoneText } from '../../shared/phone-text';
import { useShortWhen } from '../../shared/short-dates';
import { useShortSlotText, useSlotText, type Names } from '../../shared/slot-text';

import type { BookingActions } from './booking-actions';

/*
 * A booking's family, the slots they wait on and their visits and tastings (decision 997), each a
 * titled section of the booking's page, its rows a plain list (decision 1015).
 */

/** What each section reads of the booking and may do about it. */
export type SectionArgs = BookingActions & {
  booking: BookingView;
  names: Names;
  canChange: boolean;
};

type SectionActionProps = {
  label: string;
  icon: IconName;
  onPress: () => void;
  isDisabled?: boolean;
};

/** A section's one action beside its title: quiet, with its icon, as a verb. */
export function SectionAction({ label, icon, onPress, isDisabled }: SectionActionProps) {
  return <SeeAll icon={icon} isDisabled={isDisabled} label={label} onPress={onPress} />;
}

type EmptyRowProps = { icon: IconName; title: string };

type NoteProps = { label: string; text: string };

/** Notes in the staff's own words: a paragraph under its label, never cut short in a row. */
function Note({ label, text }: NoteProps) {
  return (
    <View className="gap-1">
      <Text className="text-sm font-medium text-muted">{label}</Text>
      <Text className="text-base text-foreground">{text}</Text>
    </View>
  );
}

/** What a section holds none of yet, in the space of the row it would take (decision 1015). */
export function EmptyRow({ icon, title }: EmptyRowProps) {
  return <EmptyState icon={icon} isInline title={title} />;
}

/** The family: a number to call, the occasion and guests, notes, and when they got in touch. */
export function Details({ booking, canChange, onCall, onEditDetails }: SectionArgs) {
  const t = useTranslations('bookings.booking');
  const words = useTranslations('enquiry');
  const occasion = useTranslations('booking.occasion');
  const source = useTranslations('booking.source');
  const language = useLocale();
  const { phone } = booking;
  const guests =
    booking.guests === null
      ? t('noGuests')
      : `${String(booking.guests)} ${t('guests').toLowerCase()}`;

  return (
    <Section
      action={canChange && <SectionAction icon="edit" label={t('edit')} onPress={onEditDetails} />}
      title={t('details')}
    >
      <ListCard>
        <ListRow
          accessory={
            phone === null ? undefined : (
              <Button
                accessibilityLabel={t('callFamily', { family: booking.familyName })}
                className="size-9"
                isIconOnly
                onPress={() => {
                  onCall(phone);
                }}
                size="sm"
                variant="secondary"
              >
                <Icon name="call" size={15} tone="accent-soft-foreground" />
              </Button>
            )
          }
          key="phone"
          subtitle={t('phone')}
          title={phone === null ? t('noPhone') : phoneText(phone)}
        />
        <ListRow
          key="occasion"
          subtitle={words('occasion')}
          title={`${occasion(booking.occasion)} · ${guests}`}
        />
      </ListCard>
      {booking.notes.trim() !== '' && <Note label={t('notes')} text={booking.notes} />}
      <Text className="text-sm text-muted">
        {t('loggedOn', {
          when: whenInNepal(booking.createdAt, language),
          source: source(booking.source),
        })}
      </Text>
    </Section>
  );
}

/** The slots this family waits on, each "free now" once it frees, so the manager calls them. */
export function Waitlist({ booking, names, canChange, onLeaveWaitlist }: SectionArgs) {
  const t = useTranslations('bookings.booking');
  const slotText = useSlotText(names);
  const shortSlot = useShortSlotText(names);

  return (
    <Section title={t('waitlist')}>
      <ListCard>
        {booking.waitlist.map((entry) => (
          <ListRow
            accessibilityLabel={t('waitlistRemove', { slot: slotText(entry) })}
            key={entry.id}
            onPress={
              canChange
                ? () => {
                    onLeaveWaitlist(entry);
                  }
                : undefined
            }
            pressOpens="menu"
            subtitle={entry.freedAt ? t('waitlistFreed') : undefined}
            subtitleTone="success"
            title={shortSlot(entry)}
          />
        ))}
      </ListCard>
    </Section>
  );
}

/** Visits to see the hall and tastings of the menu, booked with the family. */
export function Appointments({ booking, canChange, onAddAppointment, onAppointment }: SectionArgs) {
  const t = useTranslations('bookings.booking');

  return (
    <Section
      action={
        canChange && (
          <SectionAction icon="add" label={t('addAppointment')} onPress={onAddAppointment} />
        )
      }
      title={t('appointments')}
    >
      {booking.appointments.length === 0 ? (
        <EmptyRow icon="appointment" title={t('appointmentsEmpty')} />
      ) : (
        <ListCard>
          {booking.appointments.map((appointment) => (
            <AppointmentLine
              appointment={appointment}
              canChange={canChange}
              key={appointment.id}
              onAppointment={onAppointment}
            />
          ))}
        </ListCard>
      )}
    </Section>
  );
}

type AppointmentLineProps = Pick<SectionArgs, 'canChange' | 'onAppointment'> & {
  appointment: AppointmentView;
};

/** A visit or a tasting: what and when, then done once it has been, in green, and its note. */
function AppointmentLine({ appointment, canChange, onAppointment }: AppointmentLineProps) {
  const t = useTranslations('bookings.booking');
  const kinds = useTranslations('bookings.appointmentKind');
  const when = useShortWhen();
  const isDone = appointment.doneAt !== null;

  return (
    <ListRow
      onPress={
        canChange
          ? () => {
              onAppointment(appointment);
            }
          : undefined
      }
      pressOpens="menu"
      subtitle={[isDone ? t('appointmentDone') : '', appointment.note]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleTone={isDone ? 'success' : 'muted'}
      title={`${kinds(appointment.kind)} · ${when(appointment.at)}`}
    />
  );
}
