import type { Contact, ContactList } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Notice } from '@mela/native/ui/form-field';
import { Icon } from '@mela/native/ui/icon';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { Button, LinkButton, PressableFeedback, useThemeColor } from 'heroui-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

import { pickAllShown, shownContacts, togglePicked } from './contact-picking';

type TagChipsProps = {
  tags: readonly string[];
  value: string | null;
  onChange: (tag: string | null) => void;
};

/** The account's own tags, a thumb's tap each, scrolling sideways past the page's margins. */
function TagChips({ tags, value, onChange }: TagChipsProps) {
  const t = useTranslations('family.contacts');
  const chips = [
    { id: null, label: t('allTags') },
    ...tags.map((tag) => ({ id: tag, label: tag })),
  ];

  return (
    <ScrollView
      className="-mx-5"
      contentContainerClassName="gap-2 px-5"
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
    >
      {chips.map(({ id, label }) => {
        const isChosen = id === value;

        return (
          <PressableFeedback
            accessibilityRole="button"
            accessibilityState={{ selected: isChosen }}
            animation={{ scale: { value: 0.96 } }}
            key={id ?? ''}
            onPress={() => {
              onChange(id);
            }}
          >
            <View
              className={`h-9 flex-row items-center rounded-full px-4 ${isChosen ? 'bg-accent' : 'bg-surface'}`}
              style={{ borderCurve: 'continuous' }}
            >
              <Text
                className={`text-sm font-medium ${isChosen ? 'text-accent-foreground' : 'text-foreground'}`}
              >
                {label}
              </Text>
            </View>
          </PressableFeedback>
        );
      })}
    </ScrollView>
  );
}

type ContactRowProps = {
  contact: Contact;
  isInvited: boolean;
  isPicked: boolean;
  onPress: () => void;
};

type TickProps = { isInvited: boolean; isPicked: boolean };

/** A multiple choice's mark, as iOS's lists draw one: an empty ring, filled once picked. */
function Tick({ isInvited, isPicked }: TickProps) {
  const ring = useThemeColor('muted');

  return isInvited || isPicked ? (
    <Icon name="checkCircle" size={24} tone={isInvited ? 'muted' : 'accent'} />
  ) : (
    <View className="size-6 rounded-full border-2" style={{ borderColor: ring }} />
  );
}

/** A contact: its name, how many it invites and its tags; ticked when picked, or invited already. */
function ContactRow({ contact, isInvited, isPicked, onPress }: ContactRowProps) {
  const t = useTranslations('family.contacts');
  const words = useFunctionWords();
  const people = t('people', {
    count: contact.invited,
    shown: words.digits(String(contact.invited)),
  });

  return (
    <ListRow
      isDisabled={isInvited}
      isSelected={isInvited ? undefined : isPicked}
      leading={<Tick isInvited={isInvited} isPicked={isPicked} />}
      // One invited already opens nothing, so its row ends in no chevron.
      onPress={isInvited ? undefined : onPress}
      subtitle={[people, ...contact.tags].join(' · ')}
      title={contact.name}
      value={isInvited ? t('alreadyInvited') : undefined}
    />
  );
}

type PickerTopProps = {
  query: string;
  onQuery: (query: string) => void;
  tags: readonly string[];
  tag: string | null;
  onTag: (tag: string | null) => void;
  /** Picking every one shown, while any shown is still to pick. */
  onPickShown?: () => void;
};

/** Over the contacts: finding one, cutting them by a tag, and picking all shown. */
function PickerTop({ query, onQuery, tags, tag, onTag, onPickShown }: PickerTopProps) {
  const t = useTranslations('family.contacts');

  return (
    <View className="gap-3 pb-2">
      <ListSearch label={t('search')} onChange={onQuery} value={query} />
      {tags.length > 0 && <TagChips onChange={onTag} tags={tags} value={tag} />}
      {onPickShown && (
        <LinkButton className="self-start" onPress={onPickShown}>
          <LinkButton.Label>{t('selectShown')}</LinkButton.Label>
        </LinkButton>
      )}
    </View>
  );
}

type FooterProps = {
  count: number;
  problem: string | null;
  isInviting: boolean;
  onInvite: () => void;
};

/** Under the list, always in reach: what went wrong, and inviting those picked. */
function PickerFooter({ count, problem, isInviting, onInvite }: FooterProps) {
  const t = useTranslations('family.contacts');
  const words = useFunctionWords();
  const { bottom } = useSafeAreaInsets();

  return (
    <View
      className="gap-3 border-t border-separator bg-background px-5 pt-3"
      style={{ paddingBottom: Math.max(bottom, 16) }}
    >
      {problem !== null && <Notice status="danger" title={problem} />}
      <Button isDisabled={count === 0 || isInviting} onPress={onInvite} size="lg">
        {t('invite', { count, shown: words.digits(String(count)) })}
      </Button>
    </View>
  );
}

/** What is searched, the tag chosen and those picked, and the contacts they leave shown. */
function usePicking(list: ContactList | undefined, invited: ReadonlySet<string>) {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const shown = list && shownContacts(list.contacts, query, tag);
  const toPick = (shown ?? []).filter(({ id }) => !invited.has(id) && !picked.includes(id));

  return {
    query,
    setQuery,
    tag,
    setTag,
    picked,
    shown,
    isFiltered: query.trim() !== '' || tag !== null,
    toggle: (id: string) => {
      setPicked((now) => togglePicked(now, id, invited));
    },
    /** Every one shown still to pick, while there is one. */
    pickShown:
      toPick.length > 0
        ? () => {
            setPicked((now) => pickAllShown(now, toPick, invited));
          }
        : undefined,
  };
}

export type ContactPickerScreenProps = {
  list: ContactList | undefined;
  /** The contacts already on the function's list, shown as invited and not picked again. */
  invited: ReadonlySet<string>;
  isFailing: boolean;
  isRefreshing: boolean;
  isInviting: boolean;
  problem: string | null;
  onRefresh: () => void;
  onRetry: () => void;
  onInvite: (contactIds: string[]) => void;
};

/**
 * Inviting from the account's own contacts (decision 1127, as the dashboard's 1126): found by name
 * or mobile and cut by a tag, many picked at once, each already invited shown as such, and the
 * button that invites them always under the thumb.
 */
export function ContactPickerScreen({
  list,
  invited,
  isFailing,
  isRefreshing,
  isInviting,
  problem,
  onRefresh,
  onRetry,
  onInvite,
}: ContactPickerScreenProps) {
  const t = useTranslations('family.contacts');
  const common = useTranslations('common');
  const picking = usePicking(list, invited);
  const hasContacts = (list?.contacts.length ?? 0) > 0;

  return (
    <View className="flex-1 bg-background">
      <PagedList
        failed={isFailing}
        hasMore={false}
        isRefreshing={isRefreshing}
        keyOf={({ id }) => id}
        onMore={() => undefined}
        onRefresh={onRefresh}
        onRetry={onRetry}
        emptyIcon="guests"
        render={(contact) => (
          <ContactRow
            contact={contact}
            isInvited={invited.has(contact.id)}
            isPicked={picking.picked.includes(contact.id)}
            onPress={() => {
              picking.toggle(contact.id);
            }}
          />
        )}
        rows={picking.shown}
        top={
          hasContacts ? (
            <PickerTop
              onPickShown={picking.pickShown}
              onQuery={picking.setQuery}
              onTag={picking.setTag}
              query={picking.query}
              tag={picking.tag}
              tags={list?.tags ?? []}
            />
          ) : (
            <View />
          )
        }
        words={{
          emptyTitle: picking.isFiltered ? t('noMatch') : t('none'),
          emptyHint: picking.isFiltered ? '' : t('noneHint'),
          failed: t('loadFailed'),
          retry: common('retry'),
        }}
      />
      {hasContacts && (
        <PickerFooter
          count={picking.picked.length}
          isInviting={isInviting}
          onInvite={() => {
            onInvite(picking.picked);
          }}
          problem={problem}
        />
      )}
    </View>
  );
}
