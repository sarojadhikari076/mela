import type { Contact, ContactList } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { shownContacts } from './contact-picking';
import { useContactRow } from './contact-words';
import { TagChips } from './tag-chips';

/** Past this many contacts, the list offers a search; tags show whenever there are any. */
const FINDS_AT = 8;

export type ContactsScreenProps = {
  list: ContactList | undefined;
  isFailing: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onRetry: () => void;
  onAdd: () => void;
  onImport: () => void;
  onOpen: (contact: Contact) => void;
};

type TopProps = Pick<ContactsScreenProps, 'list' | 'onAdd' | 'onImport'> & {
  query: string;
  onQuery: (query: string) => void;
  tag: string | null;
  onTag: (tag: string | null) => void;
};

/** Over the list: what contacts are for, the two ways to add them, and finding one. */
function Top({ list, onAdd, onImport, query, onQuery, tag, onTag }: TopProps) {
  const t = useTranslations('contacts');
  const count = list?.contacts.length ?? 0;

  return (
    <View className="gap-5 pb-2">
      <Text className="text-base text-muted">{t('lead')}</Text>
      <View className="flex-row gap-3">
        <Button className="flex-1" onPress={onAdd} size="lg">
          {t('add')}
        </Button>
        <Button className="flex-1" onPress={onImport} size="lg" variant="secondary">
          {t('importFromPhone')}
        </Button>
      </View>
      {count > FINDS_AT && <ListSearch label={t('search')} onChange={onQuery} value={query} />}
      {list !== undefined && list.tags.length > 0 && (
        <TagChips onChange={onTag} tags={list.tags} value={tag} />
      )}
    </View>
  );
}

/**
 * The account's contacts in Mela (ADR 0015): the people it invites, kept once and picked for every
 * function, each with how many it usually invites, a mobile or an address, and the account's own
 * tags. Added by hand, or brought in from the phone's address book; each a tap from changing or
 * removing it.
 */
export function ContactsScreen(props: ContactsScreenProps) {
  const t = useTranslations('contacts');
  const common = useTranslations('common');
  const rowOf = useContactRow();
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const isFiltered = query.trim() !== '' || tag !== null;
  const rows = props.list && shownContacts(props.list.contacts, query, tag).map(rowOf);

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
      render={(row) => (
        <ListRow
          onPress={() => {
            props.onOpen(row.contact);
          }}
          pressOpens="menu"
          subtitle={row.subtitle}
          title={row.title}
        />
      )}
      rows={rows}
      top={
        <Top
          list={props.list}
          onAdd={props.onAdd}
          onImport={props.onImport}
          onQuery={setQuery}
          onTag={setTag}
          query={query}
          tag={tag}
        />
      }
      words={{
        emptyTitle: isFiltered ? common('noMatch') : t('none'),
        emptyHint: isFiltered ? '' : t('noneHint'),
        failed: t('loadFailed'),
        retry: common('retry'),
      }}
    />
  );
}
