'use client';

import { Persons, Plus } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { languageOf, type Contact } from '@mela/contracts';
import { digitsIn } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import type { Route } from 'next';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar, type ListFilter } from '../../shared/data/list-toolbar';
import { PageHeader } from '../../shared/shell/page-header';
import { ListTemplate } from '../../shared/templates/list-template';
import { TextLink } from '../../shared/text-link';

import { ContactSheet } from './contact-sheet';

const hrefOf = (id: string) => `/mine/contacts/${id}` as Route;

/** Household · Usually invites · Mobile · Tags; on a phone, the name over its count and tags. */
function useColumns(): DataColumn<Contact>[] {
  const t = useTranslations('contacts');
  const language = languageOf(useLocale());

  return [
    {
      id: 'name',
      header: t('column.name'),
      isRowHeader: true,
      cell: ({ id, name }) => (
        <TextLink className="font-medium" href={hrefOf(id)}>
          {name}
        </TextLink>
      ),
    },
    {
      id: 'invited',
      header: t('column.invited'),
      cell: ({ invited }) => t('people', { count: invited, shown: digitsIn(invited, language) }),
    },
    {
      id: 'phone',
      header: t('column.phone'),
      cell: ({ phone }) => (phone ? <span className="tabular-nums">{phone}</span> : null),
    },
    {
      id: 'tags',
      header: t('column.tags'),
      // Words, not chips: on a phone they run on the card's line after the count.
      cell: ({ tags }) =>
        tags.length > 0 ? <span className="text-muted">{tags.join(', ')}</span> : null,
    },
  ];
}

export type ContactsListProps = {
  contacts: readonly Contact[];
  /** Every tag the account uses, for the filter. */
  tags: readonly string[];
  hasAny: boolean;
  isSearched: boolean;
};

/**
 * The account's contacts (ADR 0014, A4): searched by name or mobile, cut by a tag, each opening
 * its own page with what it was invited to. A family keeps hundreds at most, so one page.
 */
export function ContactsList({ contacts, tags, hasAny, isSearched }: ContactsListProps) {
  const t = useTranslations('contacts');
  const columns = useColumns();
  const [isAdding, setAdding] = useState(false);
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
  const header = <PageHeader actions={add} description={t('lead')} title={t('title')} />;
  const filters: ListFilter[] =
    tags.length > 0
      ? [
          {
            param: 'tag',
            label: t('tag'),
            allLabel: t('allTags'),
            options: tags.map((tag) => ({ value: tag, label: tag })),
          },
        ]
      : [];
  const sheet = isAdding && (
    <ContactSheet
      onClose={() => {
        setAdding(false);
      }}
    />
  );

  if (!hasAny) {
    return (
      <ListTemplate aria-label={t('title')}>
        {header}
        <EmptyState icon={Persons} size="lg" title={t('none')}>
          {t('noneHint')}
        </EmptyState>
        {sheet}
      </ListTemplate>
    );
  }

  return (
    <ListTemplate aria-label={t('title')}>
      {header}
      <ListScope>
        <ListToolbar filters={filters} searchLabel={t('search')} />
        <DataGrid
          columns={columns}
          empty={
            <EmptyState isPlain size="sm" title={t('noMatch')}>
              {isSearched && t('noMatchHint')}
            </EmptyState>
          }
          getRowId={({ id }) => id}
          label={t('list')}
          page={{
            items: [...contacts],
            page: 1,
            pageSize: Math.max(contacts.length, 1),
            total: contacts.length,
          }}
          rowHref={({ id }) => hrefOf(id)}
        />
      </ListScope>
      {sheet}
    </ListTemplate>
  );
}
