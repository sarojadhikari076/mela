import type { AppointmentView, BookingView } from '@mela/contracts';
import { whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SeeAll, Section } from '@mela/native/ui/section';
import { Button, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { useSlotText, type Names } from '../../shared/slot-text';

import type { BookingActions } from './booking-actions';

/*
 * A booking's family, the slots they wait on and their visits and tastings (decision 997), each a
 * titled section of the booking's page, its rows on one card (decision 1015).
 */

/** What each section reads of the booking and may do about it. */
export type SectionArgs = BookingActions & {
  booking: BookingView;
  names: Names;
  canChange: boolean;
};

type SectionActionProps = { label: string; icon: IconName; onPress: () => void };

/** A section's one action beside its title: quiet, with its icon, as a verb. */
export function SectionAction({ label, icon, onPress }: SectionActionProps) {
  return <SeeAll icon={icon} label={label} onPress={onPress} />;
}

type EmptyRowProps = { icon: IconName; title: string };

type NoteProps = { label: string; text: string };

/** Notes in the staff's own words: a paragraph under its label, never cut short in a row. */
function Note({ label, text }: NoteProps) {
  return (
    <View className="gap-1">
      <Text className="text-[13px] font-medium text-muted">{label}</Text>
      <Text className="text-base text-foreground">{text}</Text>
    </View>
  );
}

/** What a section holds none of yet, on the card its rows would take, as one quiet row. */
export function EmptyRow({ icon, title }: EmptyRowProps) {
  return (
    <ListCard inset="leading">
      <ListRow leading={<IconTile name={icon} />} title={title} titleLines={2} />
    </ListCard>
  );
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
      <ListCard inset="leading">
        <ListRow
          key="phone"
          leading={<IconTile name="person" />}
          subtitle={t('phone')}
          title={phone ?? t('noPhone')}
          trailing={
            phone === null ? undefined : (
              <Button
                accessibilityLabel={t('callFamily', { family: booking.familyName })}
                onPress={() => {
                  onCall(phone);
                }}
                size="sm"
                variant="secondary"
              >
                <Icon name="call" size={15} tone="accent-soft-foreground" />
                <Button.Label>{t('call')}</Button.Label>
              </Button>
            )
          }
        />
        <ListRow
          key="occasion"
          leading={<IconTile name="function" />}
          subtitle={words('occasion')}
          title={`${occasion(booking.occasion)} · ${guests}`}
          titleLines={2}
        />
      </ListCard>
      {booking.notes.trim() !== '' && <Note label={t('notes')} text={booking.notes} />}
      <Text className="text-xs text-muted">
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

  return (
    <Section title={t('waitlist')}>
      <ListCard inset="leading">
        {booking.waitlist.map((entry) => (
          <ListRow
            accessibilityLabel={t('waitlistRemove', { slot: slotText(entry) })}
            key={entry.id}
            leading={
              <IconTile
                name={entry.freedAt ? 'checkCircle' : 'waitlist'}
                tone={entry.freedAt ? 'success' : 'neutral'}
              />
            }
            onPress={
              canChange
                ? () => {
                    onLeaveWaitlist(entry);
                  }
                : undefined
            }
            title={slotText(entry)}
            titleLines={2}
            trailing={
              entry.freedAt ? (
                <Chip color="success" size="sm" variant="soft">
                  {t('waitlistFreed')}
                </Chip>
              ) : undefined
            }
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
        <ListCard inset="leading">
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

/** A visit or a tasting: what and when, its note under it, done once it has been. */
function AppointmentLine({ appointment, canChange, onAppointment }: AppointmentLineProps) {
  const t = useTranslations('bookings.booking');
  const kinds = useTranslations('bookings.appointmentKind');
  const language = useLocale();

  return (
    <ListRow
      leading={<IconTile name={appointment.kind === 'TASTING' ? 'food' : 'appointment'} />}
      onPress={
        canChange
          ? () => {
              onAppointment(appointment);
            }
          : undefined
      }
      subtitle={appointment.note === '' ? undefined : appointment.note}
      subtitleLines={2}
      title={`${kinds(appointment.kind)} · ${whenInNepal(appointment.at, language)}`}
      trailing={
        appointment.doneAt ? (
          <Chip color="success" size="sm" variant="soft">
            {t('appointmentDone')}
          </Chip>
        ) : undefined
      }
    />
  );
}
