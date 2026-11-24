import type { ForwardBook } from '@mela/contracts';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import { useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl } from 'react-native';

import { namesOf } from '../../shared/slot-text';

import { Figures } from './figures';
import { NeedsYouList } from './needs-you-list';
import { SaaitMonths } from './saait-months';
import { WeekFunctions } from './week-functions';

export type TodayScreenProps = {
  book: ForwardBook;
  /** The tab's header: the organisation, the account and the day. */
  header: ReactNode;
  /** Things to say once, under the header: offline, the app lock's offer. */
  notices?: ReactNode;
  isRefreshing: boolean;
  onRefresh: () => void;
  onCall: (phone: string) => void;
  onOpenBooking: (bookingId: string) => void;
  /** Bookings, for the families Needs you has no room for. */
  onSeeAll: () => void;
};

/**
 * A palace's day (doc 23's M2, decisions 995 and 1015): who needs a call first, as the dashboard
 * puts it on a phone, then the week in numbers, the week's functions and the saait months. Pulled
 * down, it asks again.
 */
export function TodayScreen({
  book,
  header,
  notices,
  isRefreshing,
  onRefresh,
  onCall,
  onOpenBooking,
  onSeeAll,
}: TodayScreenProps) {
  const accent = useThemeColor('accent');
  const names = namesOf(book);

  return (
    <TabScroll
      refreshControl={
        <RefreshControl
          colors={[accent]}
          onRefresh={onRefresh}
          refreshing={isRefreshing}
          tintColor={accent}
        />
      }
    >
      {header}
      {notices}
      <NeedsYouList
        book={book}
        names={names}
        onCall={onCall}
        onOpenBooking={onOpenBooking}
        onSeeAll={onSeeAll}
      />
      <Figures book={book} />
      <WeekFunctions book={book} names={names} onCall={onCall} onOpenBooking={onOpenBooking} />
      <SaaitMonths saait={book.saait} />
    </TabScroll>
  );
}
