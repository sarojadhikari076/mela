'use client';

import { ChevronRight, Persons, Plus } from '@gravity-ui/icons';
import { Button, Label, ListBox, SearchField, Select } from '@heroui/react';
import { contactsControllerList } from '@mela/api-client';
import { contactListSchema, languageOf, type Contact } from '@mela/contracts';
import { digitsIn } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { usePathname, useRouter } from '../../../i18n/navigation';
import { browserApi } from '../../../lib/browser-api';
import { AppLink } from '../../app-link';
import { ROW_LINK, ROW_LIST } from '../functions/function-card-class';
import { PageHeader } from '../ui/page-header';
import { ReadStates } from '../ui/read-states';
import { useRead } from '../use-read';

import { ContactSheet } from './contact-sheet';

/** Every tag, as the filter's first choice. Empty strings can't be keys in a collection. */
const ALL = '__all__';

/** By name, by any part of a mobile or address, and by one of the account's tags. */
function matches(contact: Contact, q: string, tag: string | null): boolean {
  const digits = q.replace(/\D/g, '');

  return (
    (q === '' ||
      contact.name.toLocaleLowerCase().includes(q) ||
      (contact.email ?? '').includes(q) ||
      (digits !== '' && (contact.phone ?? '').includes(digits))) &&
    (tag === null ||
      contact.tags.some((each) => each.toLocaleLowerCase() === tag.toLocaleLowerCase()))
  );
}

type ContactRowProps = { contact: Contact };

/** "Thapa family, Baneshwor", how many it invites, how it's reached and its tags. */
function ContactRow({ contact }: ContactRowProps) {
  const t = useTranslations('contacts');
  const language = languageOf(useLocale());
  const facts = [
    t('people', { count: contact.invited, shown: digitsIn(contact.invited, language) }),
    contact.phone,
    contact.email,
    contact.tags.join(', ') || null,
  ]
    .filter((part) => part !== null)
    .join(' · ');

  return (
    <li>
      <AppLink className={ROW_LINK} href={`/me/contacts/${contact.id}`}>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold">{contact.name}</span>
          <span className="truncate text-sm text-muted">{facts}</span>
        </span>
        <ChevronRight aria-hidden className="shrink-0 text-muted" />
      </AppLink>
    </li>
  );
}

/** The list's search and tag, kept in the address (decision 400). */
function useFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const set = (name: string, value: string | null) => {
    const next = new URLSearchParams(params);

    if (value === null || value === '') {
      next.delete(name);
    } else {
      next.set(name, value);
    }

    const query = next.toString();

    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return {
    typed: params.get('q') ?? '',
    tag: params.get('tag'),
    setQuery: (value: string) => {
      set('q', value);
    },
    setTag: (value: string | null) => {
      set('tag', value);
    },
  };
}

type TagFilterProps = {
  tags: string[];
  value: string | null;
  onChange: (tag: string | null) => void;
};

/** One of the account's tags to cut the list by, or all of them. */
function TagFilter({ tags, value, onChange }: TagFilterProps) {
  const t = useTranslations('contacts');

  return (
    <Select
      className="w-48"
      value={value ?? ALL}
      onChange={(chosen) => {
        onChange(chosen === ALL || typeof chosen !== 'string' ? null : chosen);
      }}
    >
      <Label className="sr-only">{t('tag')}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {[ALL, ...tags].map((tag) => (
            <ListBox.Item key={tag} id={tag} textValue={tag === ALL ? t('allTags') : tag}>
              {tag === ALL ? t('allTags') : tag}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

/**
 * The account's contacts (ADR 0014's A4, in `/me` since ADR 0015): the households it keeps to
 * invite, searched by name, mobile or address and cut by one of its tags, each opening its own
 * page. A family keeps hundreds at most, so one list.
 */
export function ContactsList() {
  const t = useTranslations('contacts');
  const filters = useFilters();
  const [isAdding, setAdding] = useState(false);
  const read = useRead(
    'contacts',
    () => contactsControllerList({ client: browserApi }),
    (data) => contactListSchema.parse(data),
  );
  const q = filters.typed.trim().toLocaleLowerCase();
  const add = (
    <Button
      onPress={() => {
        setAdding(true);
      }}
    >
      <Plus aria-hidden />
      {t('add')}
    </Button>
  );

  return (
    <>
      <PageHeader actions={add} description={t('lead')} title={t('title')} />
      <ReadStates read={read}>
        {({ contacts, tags }) => {
          if (contacts.length === 0) {
            return (
              <EmptyState icon={Persons} size="lg" title={t('none')}>
                {t('noneHint')}
              </EmptyState>
            );
          }

          const shown = contacts.filter((contact) => matches(contact, q, filters.tag));

          return (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <SearchField
                  aria-label={t('search')}
                  className="min-w-0 grow basis-48"
                  value={filters.typed}
                  onChange={filters.setQuery}
                >
                  <SearchField.Group>
                    <SearchField.SearchIcon />
                    <SearchField.Input placeholder={t('search')} />
                    <SearchField.ClearButton />
                  </SearchField.Group>
                </SearchField>
                {tags.length > 0 && (
                  <TagFilter tags={tags} value={filters.tag} onChange={filters.setTag} />
                )}
              </div>
              {shown.length > 0 ? (
                <ul aria-label={t('list')} className={ROW_LIST}>
                  {shown.map((contact) => (
                    <ContactRow key={contact.id} contact={contact} />
                  ))}
                </ul>
              ) : (
                <EmptyState title={t('noMatch')}>{t('noMatchHint')}</EmptyState>
              )}
            </>
          );
        }}
      </ReadStates>
      {isAdding && (
        <ContactSheet
          onClose={() => {
            setAdding(false);
          }}
          onSaved={read.reload}
        />
      )}
    </>
  );
}
