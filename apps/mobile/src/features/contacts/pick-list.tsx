import { Notice } from '@mela/native/ui/form-field';
import { Icon } from '@mela/native/ui/icon';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { Button, LinkButton, useThemeColor } from 'heroui-native';
import { useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { pickAllShown, togglePicked } from './contact-picking';
import { TagChips } from './tag-chips';

type TickProps = { isTaken: boolean; isPicked: boolean };

/** A multiple choice's mark, as iOS's lists draw one: an empty ring, filled once picked. */
function Tick({ isTaken, isPicked }: TickProps) {
  const ring = useThemeColor('muted');

  return isTaken || isPicked ? (
    <Icon name="checkCircle" size={24} tone={isTaken ? 'muted' : 'accent'} />
  ) : (
    <View className="size-6 rounded-full border-2" style={{ borderColor: ring }} />
  );
}

type PickTopProps = {
  query: string;
  onQuery: (query: string) => void;
  tags: readonly string[];
  tag: string | null;
  onTag: (tag: string | null) => void;
  /** Picking every one shown, while any shown is still to pick. */
  onPickShown?: () => void;
  /** Anything the screen says above the list, such as where the people come from. */
  lead?: ReactElement;
};

/** Over the list: finding one, cutting them by a tag, and picking all shown. */
function PickTop({ query, onQuery, tags, tag, onTag, onPickShown, lead }: PickTopProps) {
  const t = useTranslations('contacts');

  return (
    <View className="gap-3 pb-2">
      {lead}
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

type PickFooterProps = {
  label: string;
  count: number;
  problem: string | null;
  isBusy: boolean;
  onAct: () => void;
};

/** Under the list, always in reach: what went wrong, and acting on those picked. */
function PickFooter({ label, count, problem, isBusy, onAct }: PickFooterProps) {
  const { bottom } = useSafeAreaInsets();

  return (
    <View
      className="gap-3 border-t border-separator bg-background px-5 pt-3"
      style={{ paddingBottom: Math.max(bottom, 16) }}
    >
      {problem !== null && <Notice status="danger" title={problem} />}
      <Button isDisabled={count === 0 || isBusy} onPress={onAct} size="lg">
        {label}
      </Button>
    </View>
  );
}

/** One person to pick: who, what tells them apart, and whether they are taken already. */
export type PickItem = { id: string; title: string; subtitle: string; tags: readonly string[] };

export type PickListScreenProps<Item extends PickItem> = {
  /** Null while they are being read. */
  items: readonly Item[] | null;
  /** Whether an item is found by a phrase typed in the search. */
  finds: (item: Item, query: string) => boolean;
  /** The tags to cut the list by; none hides the chips. */
  tags?: readonly string[];
  /** Those taken already (invited, or kept), shown ticked and greyed, with `takenLabel`. */
  taken?: ReadonlySet<string>;
  takenLabel?: string;
  /** The most picked at once, as the API takes them. */
  most: number;
  /** The button's words for how many are picked, in the reader's digits. */
  actLabel: (count: number) => string;
  onAct: (ids: string[]) => void;
  isBusy: boolean;
  problem: string | null;
  isFailing: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onRetry: () => void;
  words: { emptyTitle: string; emptyHint: string; failed: string };
  lead?: ReactElement;
};

/** What is searched, the tag chosen and those picked, and what they leave shown. */
function usePicking<Item extends PickItem>({
  items,
  finds,
  taken,
  most,
}: Pick<PickListScreenProps<Item>, 'items' | 'finds' | 'taken' | 'most'>) {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const none = taken ?? new Set<string>();
  const shown = items?.filter(
    (item) =>
      finds(item, query) &&
      (tag === null ||
        item.tags.some((each) => each.toLocaleLowerCase() === tag.toLocaleLowerCase())),
  );
  const toPick = (shown ?? []).filter(({ id }) => !none.has(id) && !picked.includes(id));

  return {
    query,
    setQuery,
    tag,
    setTag,
    picked,
    shown,
    isFiltered: query.trim() !== '' || tag !== null,
    toggle: (id: string) => {
      setPicked((now) => togglePicked(now, id, none, most));
    },
    pickShown:
      toPick.length > 0
        ? () => {
            setPicked((now) =>
              pickAllShown(
                now,
                toPick.map(({ id }) => id),
                none,
                most,
              ),
            );
          }
        : undefined,
  };
}

/**
 * Picking many people at once (ADR 0015): contacts to invite to a function, or people from the
 * phone's own address book to keep. Found by a phrase and cut by a tag, picked one by one or all
 * shown, each taken already ticked and greyed, and the button that acts on them always under the
 * thumb.
 */
export function PickListScreen<Item extends PickItem>(props: PickListScreenProps<Item>) {
  const { items, taken, takenLabel, actLabel, onAct, isBusy, problem, words, lead } = props;
  const common = useTranslations('common');
  const picking = usePicking(props);
  const hasItems = (items?.length ?? 0) > 0;
  const none = taken ?? new Set<string>();

  return (
    <View className="flex-1 bg-background">
      <PagedList
        emptyIcon="guests"
        failed={props.isFailing}
        hasMore={false}
        isRefreshing={props.isRefreshing}
        keyOf={({ id }) => id}
        onMore={() => undefined}
        onRefresh={props.onRefresh}
        onRetry={props.onRetry}
        render={(item) => {
          const isTaken = none.has(item.id);
          const isPicked = picking.picked.includes(item.id);

          return (
            <ListRow
              isDisabled={isTaken}
              isSelected={isTaken ? undefined : isPicked}
              leading={<Tick isPicked={isPicked} isTaken={isTaken} />}
              // One taken already opens nothing, so its row ends in no chevron.
              onPress={
                isTaken
                  ? undefined
                  : () => {
                      picking.toggle(item.id);
                    }
              }
              subtitle={item.subtitle}
              title={item.title}
              value={isTaken ? takenLabel : undefined}
            />
          );
        }}
        rows={picking.shown}
        top={
          hasItems ? (
            <PickTop
              lead={lead}
              onPickShown={picking.pickShown}
              onQuery={picking.setQuery}
              onTag={picking.setTag}
              query={picking.query}
              tag={picking.tag}
              tags={props.tags ?? []}
            />
          ) : (
            (lead ?? <View />)
          )
        }
        words={{
          emptyTitle: picking.isFiltered ? common('noMatch') : words.emptyTitle,
          emptyHint: picking.isFiltered ? '' : words.emptyHint,
          failed: words.failed,
          retry: common('retry'),
        }}
      />
      {hasItems && (
        <PickFooter
          count={picking.picked.length}
          isBusy={isBusy}
          label={actLabel(picking.picked.length)}
          onAct={() => {
            onAct(picking.picked);
          }}
          problem={problem}
        />
      )}
    </View>
  );
}
