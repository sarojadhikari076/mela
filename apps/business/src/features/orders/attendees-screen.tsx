import type { Attendee } from '@mela/contracts';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { HeaderActions } from '../../shared/header-actions';

export type AttendeesScreenProps = {
  search: string;
  onSearch: (search: string) => void;
  /** Undefined until the API has answered. */
  attendees: Attendee[] | undefined;
  failed: boolean;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  /** Opens the order a ticket came from. */
  onOpen: (orderId: string) => void;
  /** The list as a CSV, on its way to the share sheet, so another can't start. */
  isSharing: boolean;
  onShare: () => void;
};

type AttendeeLineProps = { attendee: Attendee; onOpen: (orderId: string) => void };

/**
 * One way in, as the dashboard's attendees table lists it: who it's for, then its ticket, a void
 * ticket in red, a guest-list place, and who booked it when that's someone else. Its door code is
 * at the end, with the order it came from under it.
 */
function AttendeeLine({ attendee, onOpen }: AttendeeLineProps) {
  const t = useTranslations('attendees');
  const isVoid = attendee.status !== 'VALID';
  const subtitle = [
    attendee.ticketName,
    isVoid ? t('void') : '',
    attendee.isGuest ? t('guest') : '',
    attendee.holderName === attendee.buyerName ? '' : t('bookedBy', { name: attendee.buyerName }),
  ].filter((part) => part !== '');

  return (
    <ListRow
      accessibilityHint={t('openOrder', { code: attendee.orderCode })}
      onPress={() => {
        onOpen(attendee.orderId);
      }}
      subtitle={subtitle.join(' · ')}
      subtitleTone={isVoid ? 'danger' : 'muted'}
      title={attendee.holderName}
      value={attendee.manualCode}
      valueDetail={attendee.orderCode}
    />
  );
}

/**
 * An event's attendees (decision 1023), the dashboard's on a phone: everyone with a ticket, a
 * ticket a row, found by name, email, order code or door code, a page at a time. Each opens the
 * order it came from, and the whole list goes to the share sheet as the dashboard's CSV, from the
 * menu in the page's bar (decision 1080).
 */
export function AttendeesScreen(props: AttendeesScreenProps) {
  const t = useTranslations('attendees');
  const words = useTranslations('eventSetup');
  const isSearching = props.search.trim() !== '';
  // Nothing to share or search until someone has a ticket: the empty state says so alone.
  const hasAny = isSearching || (props.attendees?.length ?? 0) > 0;

  return (
    <>
      {hasAny && !props.isSharing && (
        <HeaderActions
          more={[{ label: words('shareCsv'), icon: 'share', onPress: props.onShare }]}
        />
      )}
      <PagedList
        emptyIcon={isSearching ? 'search' : 'guests'}
        failed={props.failed}
        hasMore={props.hasMore}
        isRefreshing={props.isRefreshing}
        keyOf={({ id }) => id}
        onMore={props.onMore}
        onRefresh={props.onRefresh}
        onRetry={props.onRetry}
        render={(attendee) => <AttendeeLine attendee={attendee} onOpen={props.onOpen} />}
        rows={props.attendees}
        top={
          hasAny ? (
            <View className="gap-4">
              <ListSearch label={t('search')} onChange={props.onSearch} value={props.search} />
            </View>
          ) : (
            <View />
          )
        }
        words={{
          emptyTitle: isSearching ? t('emptyTitle') : t('noneTitle'),
          emptyHint: isSearching ? t('filtered') : t('noneHint'),
          failed: t('failed'),
          retry: t('retry'),
        }}
      />
    </>
  );
}
