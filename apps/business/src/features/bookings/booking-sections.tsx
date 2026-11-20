import type { BookingView } from '@mela/contracts';
import { whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Chip, Separator } from 'heroui-native';
import { Fragment, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { useSlotText, type Names } from '../../shared/slot-text';

import type { BookingActions } from './booking-actions';

/*
 * A booking's family, the slots they wait on and their visits and tastings (decision 997), each a
 * titled section of the booking's screen.
 */

/** What each section reads of the booking and may do about it. */
export type SectionArgs = BookingActions & {
  booking: BookingView;
  names: Names;
  canChange: boolean;
};

/** The family: a number to call, the occasion and guests, notes, and when they got in touch. */
export function Details({ booking, canChange, onCall, onEditDetails }: SectionArgs) {
  const t = useTranslations('bookings.booking');
  const words = useTranslations('enquiry');
  const occasion = useTranslations('booking.occasion');
  const source = useTranslations('booking.source');
  const language = useLocale();
  const { phone } = booking;

  return (
    <Section
      action={
        canChange && (
          <Button onPress={onEditDetails} size="sm" variant="ghost">
            {t('edit')}
          </Button>
        )
      }
      title={t('details')}
    >
      <Card>
        <Card.Body className="gap-3">
          <Fact label={t('phone')}>
            <View className="flex-row items-center justify-between gap-3">
              <Text className="text-base text-foreground">{phone ?? t('noPhone')}</Text>
              {phone !== null && (
                <Button
                  accessibilityLabel={t('callFamily', { family: booking.familyName })}
                  onPress={() => {
                    onCall(phone);
                  }}
                  size="sm"
                  variant="secondary"
                >
                  {t('call')}
                </Button>
              )}
            </View>
          </Fact>
          <Separator />
          <Fact label={words('occasion')}>
            <Text className="text-base text-foreground">
              {`${occasion(booking.occasion)} · ${
                booking.guests === null
                  ? t('noGuests')
                  : `${String(booking.guests)} ${t('guests').toLowerCase()}`
              }`}
            </Text>
          </Fact>
          <Separator />
          <Fact label={t('notes')}>
            <Text className="text-base text-foreground">{booking.notes || '—'}</Text>
          </Fact>
          <Text className="text-xs text-muted">
            {t('loggedOn', {
              when: whenInNepal(booking.createdAt, language),
              source: source(booking.source),
            })}
          </Text>
        </Card.Body>
      </Card>
    </Section>
  );
}

/** The slots this family waits on, each "free now" once it frees, so the manager calls them. */
export function Waitlist({ booking, names, canChange, onLeaveWaitlist }: SectionArgs) {
  const t = useTranslations('bookings.booking');
  const slotText = useSlotText(names);

  return (
    <Section title={t('waitlist')}>
      <Card className="py-1">
        <Card.Body>
          {booking.waitlist.map((entry, index) => (
            <Fragment key={entry.id}>
              {index > 0 && <Separator />}
              <Pressable
                accessibilityLabel={t('waitlistRemove', { slot: slotText(entry) })}
                accessibilityRole="button"
                className="min-h-12 flex-row items-center gap-3 py-2"
                disabled={!canChange}
                onPress={() => {
                  onLeaveWaitlist(entry);
                }}
              >
                <Text className="flex-1 text-sm text-foreground">{slotText(entry)}</Text>
                {entry.freedAt && (
                  <Chip color="success" size="sm" variant="soft">
                    {t('waitlistFreed')}
                  </Chip>
                )}
              </Pressable>
            </Fragment>
          ))}
        </Card.Body>
      </Card>
    </Section>
  );
}

/** Visits to see the hall and tastings of the menu, booked with the family. */
export function Appointments({ booking, canChange, onAddAppointment, onAppointment }: SectionArgs) {
  const t = useTranslations('bookings.booking');
  const kinds = useTranslations('bookings.appointmentKind');
  const language = useLocale();

  return (
    <Section
      action={
        canChange && (
          <Button onPress={onAddAppointment} size="sm" variant="ghost">
            {t('addAppointment')}
          </Button>
        )
      }
      title={t('appointments')}
    >
      <Card className={booking.appointments.length > 0 ? 'py-1' : undefined}>
        <Card.Body>
          {booking.appointments.length === 0 ? (
            <Text className="text-sm text-muted">{t('appointmentsEmpty')}</Text>
          ) : (
            booking.appointments.map((appointment, index) => (
              <Fragment key={appointment.id}>
                {index > 0 && <Separator />}
                <Pressable
                  accessibilityRole="button"
                  className="min-h-12 flex-row items-center gap-3 py-2"
                  disabled={!canChange}
                  onPress={() => {
                    onAppointment(appointment);
                  }}
                >
                  <View className="flex-1 gap-0.5">
                    <Text className="text-base font-medium text-foreground">
                      {`${kinds(appointment.kind)} · ${whenInNepal(appointment.at, language)}`}
                    </Text>
                    {appointment.note !== '' && (
                      <Text className="text-sm text-muted" numberOfLines={2}>
                        {appointment.note}
                      </Text>
                    )}
                  </View>
                  {appointment.doneAt && (
                    <Chip color="success" size="sm" variant="soft">
                      {t('appointmentDone')}
                    </Chip>
                  )}
                </Pressable>
              </Fragment>
            ))
          )}
        </Card.Body>
      </Card>
    </Section>
  );
}

type SectionProps = { title: string; action?: ReactNode; children: ReactNode };

export function Section({ title, action, children }: SectionProps) {
  return (
    <View className="gap-2">
      <View className="min-h-8 flex-row items-center justify-between gap-3">
        <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

type FactProps = { label: string; children: ReactNode };

function Fact({ label, children }: FactProps) {
  return (
    <View className="gap-0.5">
      <Text className="text-sm text-muted">{label}</Text>
      {children}
    </View>
  );
}
