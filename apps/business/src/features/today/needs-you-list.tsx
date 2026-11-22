import { needsYou, type ForwardBook, type NeedsYouReason, type NeedsYouRow } from '@mela/contracts';
import { whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { useSlotText, type Names } from '../../shared/slot-text';

type NeedsYouListProps = {
  book: ForwardBook;
  names: Names;
  onCall: (phone: string) => void;
  onOpenBooking: (bookingId: string) => void;
};

/**
 * Each reason's mark: a hold about to end and a slot come free are the calls to make first, so
 * their tile and line read amber; an enquiry and a wait are quiet.
 */
const LOOKS = {
  lapsing: { icon: 'hold', isUrgent: true },
  freed: { icon: 'calendar', isUrgent: true },
  enquiry: { icon: 'enquiry', isUrgent: false },
  waiting: { icon: 'waitlist', isUrgent: false },
} as const satisfies Record<NeedsYouReason, { icon: IconName; isUrgent: boolean }>;

/**
 * Holds ending soon, slots come free, enquiries with no hold and families waiting, as one list of
 * calls, a family once by its most urgent reason (decision 824). On a phone the call is the thing
 * to do, so each family with a number has a call button at the end of its row.
 */
export function NeedsYouList({ book, names, onCall, onOpenBooking }: NeedsYouListProps) {
  const t = useTranslations('today.needs');
  const rows = needsYou(book);
  const more =
    book.lapsing.count -
    book.lapsing.items.length +
    (book.enquiries.count - book.enquiries.items.length) +
    (book.waitlist.count - book.waitlist.items.length);

  return (
    <Section title={t('title')}>
      {rows.length === 0 ? (
        <EmptyState icon="checkCircle" isFramed title={t('empty')} tone="success" />
      ) : (
        <ListCard inset="leading">
          {rows.map((row) => (
            <NeedsYouLine
              key={row.bookingId}
              names={names}
              onCall={onCall}
              onOpenBooking={onOpenBooking}
              row={row}
            />
          ))}
        </ListCard>
      )}
      {more > 0 && <Text className="text-sm text-muted">{t('more', { count: more })}</Text>}
    </Section>
  );
}

type NeedsYouLineProps = Omit<NeedsYouListProps, 'book'> & { row: NeedsYouRow };

/**
 * A family and why they need a call, opening their booking, with the call beside it. The call
 * sits outside the row's own press, so VoiceOver and TalkBack reach it as a button of its own.
 */
function NeedsYouLine({ row, names, onCall, onOpenBooking }: NeedsYouLineProps) {
  const t = useTranslations('today.needs');
  const today = useTranslations('today');
  const language = useLocale();
  const slotText = useSlotText(names);
  const look = LOOKS[row.reason];
  const why = {
    lapsing: t('lapsing', { when: row.heldUntil ? whenInNepal(row.heldUntil, language) : '' }),
    freed: t('freed', { slot: row.slot ? slotText(row.slot) : '' }),
    enquiry: t('enquiry'),
    waiting: t('waiting', { slot: row.slot ? slotText(row.slot) : '' }),
  }[row.reason];
  const { phone } = row;

  return (
    <ListRow
      accessibilityHint={today('opensBooking')}
      accessibilityLabel={`${row.familyName}. ${why}`}
      accessory={
        phone === null ? undefined : (
          <Button
            accessibilityLabel={today('callFamily', { name: row.familyName })}
            isIconOnly
            onPress={() => {
              onCall(phone);
            }}
            size="sm"
            variant="secondary"
          >
            <Icon name="call" size={16} tone="accent-soft-foreground" />
          </Button>
        )
      }
      leading={<IconTile name={look.icon} tone={look.isUrgent ? 'warning' : 'neutral'} />}
      onPress={() => {
        onOpenBooking(row.bookingId);
      }}
      subtitle={why}
      subtitleLines={2}
      subtitleTone={look.isUrgent ? 'warning' : 'muted'}
      title={row.familyName}
    />
  );
}
