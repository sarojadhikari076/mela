import { needsYou, type ForwardBook, type NeedsYouReason, type NeedsYouRow } from '@mela/contracts';
import { addDays, dateInNepal, formatTimeIn, NEPAL_TIME_ZONE, whenInNepal } from '@mela/i18n';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import type { RowAction, RowMenu } from '@mela/native/ui/row-actions';
import { Section } from '@mela/native/ui/section';
import { Button } from 'heroui-native';
import { useLocale, useNow, useTranslations } from 'use-intl';

import { useSlotText, type Names } from '../../shared/slot-text';

type NeedsYouListProps = {
  book: ForwardBook;
  names: Names;
  onCall: (phone: string) => void;
  onOpenBooking: (bookingId: string) => void;
  /** Bookings, which holds every family the list has no room for. */
  onSeeAll: () => void;
};

/** The calls a glance takes in; the rest wait in Bookings. */
const SHOWN = 5;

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
 * to do, so each family with a number has a call button at the end of its row. The first five are
 * a glance's worth; "See all" opens Bookings for the rest (decision 1015).
 */
export function NeedsYouList({ book, names, onCall, onOpenBooking, onSeeAll }: NeedsYouListProps) {
  const t = useTranslations('today.needs');
  const all = needsYou(book);
  const rows = all.slice(0, SHOWN);
  const more =
    all.length -
    rows.length +
    book.lapsing.count -
    book.lapsing.items.length +
    (book.enquiries.count - book.enquiries.items.length) +
    (book.waitlist.count - book.waitlist.items.length);

  return (
    <Section
      link={
        more > 0
          ? { label: t('seeAll'), onPress: onSeeAll, accessibilityLabel: t('seeAllLabel') }
          : undefined
      }
      title={t('title')}
    >
      {rows.length === 0 ? (
        <EmptyState icon="checkCircle" isInline title={t('empty')} tone="success" />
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
    </Section>
  );
}

type NeedsWords = ReturnType<typeof useTranslations<'today.needs'>>;

/**
 * When a hold ends, as the desk says it: "today, 18:00" or "tomorrow, 05:04" for the next two days,
 * the Nepali date only beyond them.
 */
function holdEnds(heldUntil: string, now: Date, language: 'en' | 'ne', t: NeedsWords): string {
  const today = dateInNepal(now);
  const day = dateInNepal(new Date(heldUntil));
  const time = formatTimeIn(heldUntil, { timeZone: NEPAL_TIME_ZONE, language });

  if (day === today) {
    return t('lapsingToday', { time });
  }

  return day === addDays(today, 1)
    ? t('lapsingTomorrow', { time })
    : t('lapsing', { when: whenInNepal(heldUntil, language) });
}

type NeedsYouLineProps = Omit<NeedsYouListProps, 'book' | 'onSeeAll'> & { row: NeedsYouRow };

/**
 * A family and why they need a call, opening their booking, with the call beside it. The call
 * sits outside the row's own press, so VoiceOver and TalkBack reach it as a button of its own.
 */
function NeedsYouLine({ row, names, onCall, onOpenBooking }: NeedsYouLineProps) {
  const t = useTranslations('today.needs');
  const today = useTranslations('today');
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const now = useNow();
  const slotText = useSlotText(names);
  const look = LOOKS[row.reason];
  const why = {
    lapsing: row.heldUntil ? holdEnds(row.heldUntil, now, language, t) : t('lapsing', { when: '' }),
    freed: t('freed', { slot: row.slot ? slotText(row.slot) : '' }),
    enquiry: t('enquiry'),
    waiting: t('waiting', { slot: row.slot ? slotText(row.slot) : '' }),
  }[row.reason];
  const { phone } = row;
  const cancel = useTranslations('slot');
  const rowWords = useTranslations('bookings.list.row');
  const actions: RowAction[] = [
    {
      label: rowWords('open'),
      icon: 'chevronRight',
      onPress: () => {
        onOpenBooking(row.bookingId);
      },
    },
    ...(phone === null
      ? []
      : [
          {
            label: rowWords('call'),
            icon: 'call' as const,
            onPress: () => {
              onCall(phone);
            },
          },
        ]),
  ];
  // The call button is already on the row, so a long press adds the menu and no swipes (1082).
  const menu: RowMenu = { title: row.familyName, cancel: cancel('cancel'), actions };

  return (
    <ListRow
      accessibilityHint={today('opensBooking')}
      accessibilityLabel={`${row.familyName}. ${why}`}
      accessory={
        phone === null ? undefined : (
          <Button
            accessibilityLabel={today('callFamily', { name: row.familyName })}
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
      leading={<IconTile name={look.icon} tone={look.isUrgent ? 'warning' : 'neutral'} />}
      menu={menu}
      onPress={() => {
        onOpenBooking(row.bookingId);
      }}
      subtitle={why}
      subtitleTone={look.isUrgent ? 'warning' : 'muted'}
      title={row.familyName}
    />
  );
}
