import type { FamilyBookingSummary } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Notice } from '@mela/native/ui/form-field';
import { Chip } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from './function-words';

const STATUS_COLORS = {
  ENQUIRY: 'default',
  HELD: 'warning',
  CONFIRMED: 'success',
  COMPLETED: 'default',
  CANCELLED: 'danger',
} as const;

type FamilyHeaderProps = {
  booking: Pick<FamilyBookingSummary, 'venueName' | 'familyName' | 'occasion' | 'status'>;
  /** What the page is, such as the gift table, over the family's name; the venue by default. */
  eyebrow?: string;
  children?: ReactNode;
};

/** Whose function and where, large, with its kind and where it stands, in the family's words. */
export function FamilyHeader({ booking, eyebrow, children }: FamilyHeaderProps) {
  const t = useTranslations('family');

  return (
    <View className="gap-2">
      <Text className="text-sm text-muted">
        {eyebrow ?? t('from', { venue: booking.venueName })}
      </Text>
      <Text
        accessibilityRole="header"
        className="text-[28px] font-bold leading-[34px] text-foreground"
      >
        {booking.familyName}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <Chip color="default" size="sm" variant="soft">
          {t(`occasion.${booking.occasion}`)}
        </Chip>
        <Chip color={STATUS_COLORS[booking.status]} size="sm" variant="soft">
          {t(`status.${booking.status}`)}
        </Chip>
      </View>
      {children}
    </View>
  );
}

type KeptNoticeProps = { updatedAt: number; isFailing: boolean };

/**
 * Shown when the page couldn't be read just now and the phone's own copy is on screen instead: when
 * it was read, so nobody takes it for this minute's (doc 23's Offline).
 */
export function KeptNotice({ updatedAt, isFailing }: KeptNoticeProps) {
  const t = useTranslations('functions');
  const words = useFunctionWords();

  if (!isFailing || updatedAt === 0) {
    return null;
  }

  const when = new Date(updatedAt).toISOString();

  return (
    <Notice
      status="warning"
      title={t('kept', { day: words.dayOf(when), time: words.timeOf(when) })}
    />
  );
}
