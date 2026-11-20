import { needsYou, type ForwardBook, type NeedsYouRow, type Slot } from '@mela/contracts';
import { adDay, bsDate, whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Chevron } from '../../shared/chevron';

import type { Names } from './names';

/** "Shubha · Evening · 9 Mangsir 2083 (Wed 25 Nov)", as the dashboard writes a slot. */
export function useSlotText(names: Names) {
  const language = useLocale();

  return ({ hallId, shiftId, date }: Slot) =>
    `${names.halls[hallId] ?? '—'} · ${names.shifts[shiftId] ?? '—'} · ${bsDate(date, language)} (${adDay(date, language)})`;
}

type NeedsYouListProps = {
  book: ForwardBook;
  names: Names;
  onCall: (phone: string) => void;
  onOpenBooking: (bookingId: string) => void;
};

/**
 * Holds ending soon, slots come free, enquiries with no hold and families waiting, as one list of
 * calls, a family once by its most urgent reason (decision 824). On a phone the call is the thing
 * to do, so each family with a number has one.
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
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {t('title')}
      </Text>
      <Card className="py-1">
        <Card.Body>
          {rows.length === 0 ? (
            <Text className="py-3 text-sm text-muted">{t('empty')}</Text>
          ) : (
            rows.map((row, index) => (
              <Fragment key={row.bookingId}>
                {index > 0 && <Separator />}
                <NeedsYouLine
                  names={names}
                  onCall={onCall}
                  onOpenBooking={onOpenBooking}
                  row={row}
                />
              </Fragment>
            ))
          )}
        </Card.Body>
      </Card>
      {more > 0 && <Text className="text-sm text-muted">{t('more', { count: more })}</Text>}
    </View>
  );
}

type NeedsYouLineProps = Omit<NeedsYouListProps, 'book'> & { row: NeedsYouRow };

function NeedsYouLine({ row, names, onCall, onOpenBooking }: NeedsYouLineProps) {
  const t = useTranslations('today.needs');
  const today = useTranslations('today');
  const language = useLocale();
  const slotText = useSlotText(names);
  const why = {
    lapsing: t('lapsing', { when: row.heldUntil ? whenInNepal(row.heldUntil, language) : '' }),
    freed: t('freed', { slot: row.slot ? slotText(row.slot) : '' }),
    enquiry: t('enquiry'),
    waiting: t('waiting', { slot: row.slot ? slotText(row.slot) : '' }),
  }[row.reason];
  const isUrgent = row.reason === 'lapsing' || row.reason === 'freed';

  return (
    <View className="flex-row items-center gap-3 py-3">
      <Pressable
        accessibilityHint={today('opensDashboard')}
        accessibilityLabel={`${row.familyName}. ${why}`}
        accessibilityRole="link"
        className="flex-1 flex-row items-center gap-2"
        onPress={() => {
          onOpenBooking(row.bookingId);
        }}
      >
        <View className="flex-1 gap-0.5">
          <Text className="font-medium text-foreground" numberOfLines={1}>
            {row.familyName}
          </Text>
          <Text className={`text-sm ${isUrgent ? 'text-warning' : 'text-muted'}`} numberOfLines={2}>
            {why}
          </Text>
        </View>
        <Chevron direction="right" />
      </Pressable>
      {row.phone !== null && (
        <Button
          accessibilityLabel={today('callFamily', { name: row.familyName })}
          onPress={() => {
            if (row.phone !== null) {
              onCall(row.phone);
            }
          }}
          size="sm"
          variant="secondary"
        >
          {today('call')}
        </Button>
      )}
    </View>
  );
}
