import type { FamilyGuests, HouseholdView } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { Segment } from '@mela/native/ui/segment';
import { Button, Card } from 'heroui-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';
import { HeadcountCard } from '../../shared/family/guests-section';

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
  const words = useFunctionWords();
  const shown = (count: number) => words.digits(String(count));

  return ({ rsvp, invited, textedAt, sent }: HouseholdView) => {
    const answer =
      rsvp === null
        ? `${t('notAnswered')} · ${t('invitedOnly', { invited, shownInvited: shown(invited) })}`
        : rsvp.count === 0
          ? t('notComing')
          : t('answer', {
              count: rsvp.count,
              invited,
              shownCount: shown(rsvp.count),
              shownInvited: shown(invited),
            });

    // How it reached them: sent by Mela (ADR 0015), or texted by the venue before that existed.
    const how = sent !== null ? t(`sentVia.${sent.via}`) : textedAt !== null ? t('texted') : null;

    return how === null ? answer : `${answer} · ${how}`;
  };
}

export type GuestsScreenProps = {
  /** Whose guests: the family page's header, or the function's (decision 1121). */
  header: ReactNode;
  guests: FamilyGuests | undefined;
  isFailing: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onRetry: () => void;
  onAdd: () => void;
  /** Picking households from the account's contacts (decision 1127). */
  onFromContacts: () => void;
  /** Keeping the households as the account's contacts, for the next function. */
  onKeep: () => void;
  /** Sending every household not sent yet its invitation (ADR 0015). */
  onSend: () => void;
  isSending: boolean;
  /** Sharing the function's public invitation to a chat, a group or a post (ADR 0015). */
  onShare: () => void;
  onOpen: (household: HouseholdView) => void;
};

type SendCardProps = { unsent: number; isSending: boolean; onSend: () => void };

/**
 * The households not sent their invitation yet, and the one button that sends them all: to each
 * one's Mela app when they have it, else by email, else by text (ADR 0015).
 */
function SendCard({ unsent, isSending, onSend }: SendCardProps) {
  const t = useTranslations('family.guests');
  const words = useFunctionWords();

  return (
    <Card className="gap-3 p-4">
      <View className="gap-1">
        <Text className="text-base font-semibold text-foreground">
          {t('unsent', { count: unsent, shown: words.digits(String(unsent)) })}
        </Text>
        <Text className="text-sm text-muted">{t('sendHint')}</Text>
      </View>
      <Button isDisabled={isSending} onPress={onSend} size="lg">
        {t('send', { count: unsent, shown: words.digits(String(unsent)) })}
      </Button>
    </Card>
  );
}

type TopProps = Pick<
  GuestsScreenProps,
  'header' | 'guests' | 'onAdd' | 'onFromContacts' | 'onKeep' | 'onSend' | 'isSending' | 'onShare'
> & {
  search: string;
  onSearch: (search: string) => void;
  answered: Answered;
  onAnswered: (answered: Answered) => void;
};

/**
 * Over the list: whose guests, the headcount, sending the invitations not sent yet, the ways to
 * invite (one household, or many from the account's contacts), sharing the function's invitation,
 * keeping the households for the next function, and finding one.
 */
function Top({
  header,
  guests,
  onAdd,
  onFromContacts,
  onKeep,
  onSend,
  isSending,
  onShare,
  search,
  onSearch,
  answered,
  onAnswered,
}: TopProps) {
  const t = useTranslations('family.guests');
  const contacts = useTranslations('contacts');
  const households = guests?.households ?? [];
  const count = (each: Answered) => households.filter(SHOWS[each]).length;
  // Only those Mela can reach (decision 1133); the rest are shared from the family's phone.
  const unsent = households.filter(({ sent, reachable }) => sent === null && reachable).length;

  return (
    <View className="gap-5 pb-2">
      {header}
      {/* Nobody invited yet: the list's own empty state says so, once. */}
      {guests && guests.headcount.households > 0 && <HeadcountCard headcount={guests.headcount} />}
      {unsent > 0 && <SendCard isSending={isSending} onSend={onSend} unsent={unsent} />}
      <View className="flex-row gap-3">
        <Button className="flex-1" onPress={onAdd} size="lg" variant="secondary">
          {t('addShort')}
        </Button>
        <Button className="flex-1" onPress={onFromContacts} size="lg" variant="secondary">
          {contacts('fromContacts')}
        </Button>
      </View>
      <View className="flex-row flex-wrap justify-center gap-x-2">
        <Button onPress={onShare} variant="ghost">
          {t('shareInvitation')}
        </Button>
        {households.length > 0 && (
          <Button onPress={onKeep} variant="ghost">
            {contacts('keep')}
          </Button>
        )}
      </View>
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
          header={props.header}
          guests={props.guests}
          onAdd={props.onAdd}
          onAnswered={setAnswered}
          isSending={props.isSending}
          onFromContacts={props.onFromContacts}
          onKeep={props.onKeep}
          onSend={props.onSend}
          onShare={props.onShare}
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
