import type { BookingView, Headcount } from '@mela/contracts';
import { bsDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { Section } from '@mela/native/ui/section';
import { Card } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { SectionAction } from './booking-sections';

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
 * P2b; rule 4; decision 1000): the people the households said are coming, large, those yet to
 * answer, when the final count is due, and on the night those the door has let in. Counts only:
 * the guest list is the family's. The page's link goes to them from the manager's phone, in
 * Nepali.
 */
export function GuestsSection({ booking, headcount, onShareFamilyPage }: GuestsSectionProps) {
  const t = useTranslations('bookings.booking');
  const hasPhone = booking.phone !== null;

  return (
    <Section
      action={
        <SectionAction
          icon="share"
          isDisabled={!hasPhone}
          label={t('familyPageShare')}
          onPress={onShareFamilyPage}
        />
      }
      footer={`${t('guestsDescription')} ${hasPhone ? t('familyPageHint') : t('familyPageNoPhone')}.`}
      title={t('guestsTitle')}
    >
      {headcount && headcount.households > 0 ? (
        <Card className="p-4">
          <Counts headcount={headcount} />
        </Card>
      ) : (
        <EmptyState icon="team" isInline title={t('guestsNone')} />
      )}
    </Section>
  );
}

type CountsProps = { headcount: Headcount };

/** Who is coming against who was invited, who has yet to answer, and when the count is due. */
function Counts({ headcount }: CountsProps) {
  const t = useTranslations('bookings.booking');
  const language = useLocale();
  const { coming, invited, awaiting, awaitingInvited, guaranteeBy, isOpen, arrived } = headcount;

  return (
    <View className="gap-1.5">
      <View className="flex-row flex-wrap items-baseline gap-x-2">
        <Text className="text-2xl font-semibold text-foreground tabular-nums">
          {t('guestsComing', { coming })}
        </Text>
        <Text className="text-sm text-muted">{t('guestsOf', { invited })}</Text>
      </View>
      <Text className="text-sm text-muted">
        {t('guestsAwaiting', { awaiting, people: awaitingInvited })}
      </Text>
      {guaranteeBy && (
        <Text className="text-sm font-medium text-foreground">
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
  const said = t('guestsArrived', { arrived, coming });

  return (
    <View className="mt-2 gap-2">
      <Text className="text-sm font-medium text-foreground">{said}</Text>
      <ProgressBar
        accessibilityLabel={`${t('guestsArrivedLabel')}: ${said}`}
        tone="success"
        value={arrived / Math.max(coming, arrived, 1)}
      />
    </View>
  );
}
