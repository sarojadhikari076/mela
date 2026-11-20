import type { BookingStatus } from '@mela/contracts';
import { Chip } from 'heroui-native';
import { useTranslations } from 'use-intl';

/** The dashboard's tones (`STATUS_TONES.booking`) in HeroUI Native's colours. */
const COLORS = {
  ENQUIRY: 'default',
  HELD: 'warning',
  CONFIRMED: 'success',
  COMPLETED: 'default',
  CANCELLED: 'danger',
} as const satisfies Record<BookingStatus, string>;

type BookingStatusChipProps = { status: BookingStatus };

/** A booking's state, in words and its colour. */
export function BookingStatusChip({ status }: BookingStatusChipProps) {
  const t = useTranslations('booking.status');

  return (
    <Chip color={COLORS[status]} size="sm" variant="soft">
      {t(status)}
    </Chip>
  );
}
