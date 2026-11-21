import type { BookingView, Headcount } from '@mela/contracts';
import { bsDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Section } from './booking-sections';

/** A booking with a family page: from the hold on, as the dashboard shows it (decision 925). */
export const hasFamilyPage = ({ status }: BookingView) =>
  status === 'HELD' || status === 'CONFIRMED' || status === 'COMPLETED' || status === 'CANCELLED';

type GuestsSectionProps = {
  booking: BookingView;
  /** Undefined while read, or for a role that can't read it. */
  headcount: Headcount | undefined;
  onShareFamilyPage: () => void;
};

/**
 * The family's own page and their expected headcount, as the venue may read them (doc 22, P2a and
 * P2b; rule 4; decision 1000): the people the households said are coming, those yet to answer,
 * when the final count is due, and on the night those the door has let in. Counts only: the guest
 * list is the family's. The page's link goes to them from the manager's phone, in Nepali.
 */
export function GuestsSection({ booking, headcount, onShareFamilyPage }: GuestsSectionProps) {
  const t = useTranslations('bookings.booking');

  return (
    <Section title={t('guestsTitle')}>
      <Card>
        <Card.Body className="gap-3">
          <Text className="text-sm text-muted">{t('guestsDescription')}</Text>
          {headcount && <Counts headcount={headcount} />}
          <View className="gap-1">
            <Button
              className="self-start"
              isDisabled={booking.phone === null}
              onPress={onShareFamilyPage}
              size="sm"
              variant="secondary"
            >
              {t('familyPageShare')}
            </Button>
            <Text className="text-xs text-muted">
              {booking.phone === null ? t('familyPageNoPhone') : t('familyPageHint')}
            </Text>
          </View>
        </Card.Body>
      </Card>
    </Section>
  );
}

type CountsProps = { headcount: Headcount };

function Counts({ headcount }: CountsProps) {
  const t = useTranslations('bookings.booking');
  const language = useLocale();
  const { households, coming, invited, awaiting, awaitingInvited, guaranteeBy, isOpen, arrived } =
    headcount;

  if (households === 0) {
    return <Text className="text-sm text-muted">{t('guestsNone')}</Text>;
  }

  return (
    <View className="gap-1.5">
      <View className="flex-row items-baseline gap-2">
        <Text className="text-2xl font-semibold tabular-nums text-foreground">
          {t('guestsComing', { coming })}
        </Text>
        <Text className="text-sm text-muted">{t('guestsOf', { invited })}</Text>
      </View>
      <Text className="text-sm text-muted">
        {t('guestsAwaiting', { awaiting, people: awaitingInvited })}
      </Text>
      {guaranteeBy && (
        <Text className="text-sm text-foreground">
          {t(isOpen ? 'guestsDue' : 'guestsClosed', { day: bsDate(guaranteeBy, language) })}
        </Text>
      )}
      {arrived !== null && <Arrivals arrived={arrived} coming={coming} />}
    </View>
  );
}

type ArrivalsProps = { arrived: number; coming: number };

/** "312 of 340 arrived" as the door lets them in, a bar filling as the hall does (decision 933). */
function Arrivals({ arrived, coming }: ArrivalsProps) {
  const t = useTranslations('bookings.booking');
  const share = Math.min(1, arrived / Math.max(coming, arrived, 1));

  return (
    <View accessibilityLabel={t('guestsArrivedLabel')} className="mt-1 gap-1.5">
      <Text className="text-sm font-medium text-foreground">
        {t('guestsArrived', { arrived, coming })}
      </Text>
      <View className="h-2 overflow-hidden rounded-full bg-foreground/10">
        <View
          className="h-full rounded-full bg-success"
          style={{ width: `${String(Math.round(share * 100))}%` }}
        />
      </View>
    </View>
  );
}
