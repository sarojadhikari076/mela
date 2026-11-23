import type { FamilyBooking, FamilyGuests, HouseholdView } from '@mela/contracts';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { Segment } from '@mela/native/ui/segment';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FamilyHeader } from '../../shared/family/family-header';

import { HeadcountCard } from './family-sections';

/** Which households the list shows: all, those yet to answer, coming, or not. */
type Answered = 'all' | 'waiting' | 'coming' | 'notComing';

const SHOWS: Record<Answered, (household: HouseholdView) => boolean> = {
  all: () => true,
  waiting: ({ rsvp }) => rsvp === null,
  coming: ({ rsvp }) => rsvp !== null && rsvp.count > 0,
  notComing: ({ rsvp }) => rsvp?.count === 0,
};

/** Past this many households, the list offers a search and a filter by answer. */
const FINDS_AT = 8;

/** "3 of 4 coming", "Not coming", or "Not answered · 4 invited": an answer in a few words. */
function useAnswerText() {
  const t = useTranslations('family.guests');

  return ({ rsvp, invited, textedAt }: HouseholdView) => {
    const answer =
      rsvp === null
        ? `${t('notAnswered')} · ${t('invitedOnly', { invited })}`
        : rsvp.count === 0
          ? t('notComing')
          : t('answer', { count: rsvp.count, invited });

    return textedAt === null ? answer : `${answer} · ${t('texted')}`;
  };
}

export type GuestsScreenProps = {
  booking: FamilyBooking;
  guests: FamilyGuests | undefined;
  isFailing: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onRetry: () => void;
  onAdd: () => void;
  onOpen: (household: HouseholdView) => void;
};

type TopProps = Pick<GuestsScreenProps, 'booking' | 'guests' | 'onAdd'> & {
  search: string;
  onSearch: (search: string) => void;
  answered: Answered;
  onAnswered: (answered: Answered) => void;
};

/** Over the list: whose guests, the headcount, the way to invite one more, and finding one. */
function Top({ booking, guests, onAdd, search, onSearch, answered, onAnswered }: TopProps) {
  const t = useTranslations('family.guests');
  const households = guests?.households ?? [];
  const count = (each: Answered) => households.filter(SHOWS[each]).length;

  return (
    <View className="gap-5 pb-2">
      <FamilyHeader booking={booking} eyebrow={t('title')} />
      <HeadcountCard headcount={guests?.headcount ?? booking.headcount} />
      <Button onPress={onAdd} size="lg">
        {t('add')}
      </Button>
      {households.length > FINDS_AT && (
        <View className="gap-3">
          <ListSearch label={t('find')} onChange={onSearch} value={search} />
          <Segment
            label={t('filter')}
            onChange={onAnswered}
            options={[
              { value: 'all', label: t('filters.all'), count: count('all') },
              { value: 'waiting', label: t('filters.waiting'), count: count('waiting') },
              { value: 'coming', label: t('filters.coming'), count: count('coming') },
              { value: 'notComing', label: t('filters.notComing'), count: count('notComing') },
            ]}
            value={answered}
          />
        </View>
      )}
    </View>
  );
}

/**
 * A family's households (doc 22's P2b), for the host and a delegate with `GUESTS`: the headcount,
 * every invitation with its answer, found by name or answer, each a tap from sending its link,
 * having the venue text it, changing it or taking it back. The venue never sees this list, only
 * the counts (rule 4).
 */
export function GuestsScreen(props: GuestsScreenProps) {
  const t = useTranslations('family.guests');
  const words = useTranslations('common');
  const answerText = useAnswerText();
  const [search, setSearch] = useState('');
  const [answered, setAnswered] = useState<Answered>('all');
  const wanted = search.trim().toLocaleLowerCase();
  const rows = props.guests?.households.filter(
    (household) =>
      SHOWS[answered](household) &&
      (wanted === '' || household.name.toLocaleLowerCase().includes(wanted)),
  );

  return (
    <PagedList
      emptyIcon="guests"
      failed={props.isFailing}
      hasMore={false}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={() => undefined}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(household) => (
        <ListRow
          onPress={() => {
            props.onOpen(household);
          }}
          pressOpens="menu"
          subtitle={answerText(household)}
          title={household.name}
          value={household.hasPass ? t('hasPass') : undefined}
          valueTone={household.hasPass ? 'success' : undefined}
        />
      )}
      rows={rows}
      top={
        <Top
          answered={answered}
          booking={props.booking}
          guests={props.guests}
          onAdd={props.onAdd}
          onAnswered={setAnswered}
          onSearch={setSearch}
          search={search}
        />
      }
      words={{
        emptyTitle: wanted === '' && answered === 'all' ? t('none') : t('noneFound'),
        emptyHint: wanted === '' && answered === 'all' ? t('noneHint') : t('noneFoundHint'),
        failed: t('loadFailed'),
        retry: words('retry'),
      }}
    />
  );
}
