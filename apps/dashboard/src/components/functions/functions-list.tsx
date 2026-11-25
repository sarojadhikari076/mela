'use client';

import { Gift, Plus } from '@gravity-ui/icons';
import type { OccasionStatus, OccasionSummary } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { ButtonLink } from '../../shared/button-link';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar } from '../../shared/data/list-toolbar';
import { NavTabs, type NavTab } from '../../shared/nav-tabs';
import { PageHeader } from '../../shared/shell/page-header';
import { ListTemplate } from '../../shared/templates/list-template';
import { TextLink } from '../../shared/text-link';

import { useFunctionWords } from './function-words';
import { usePlaces, type PlaceBook } from './use-places';

export type FunctionsListProps = {
  functions: readonly OccasionSummary[];
  status: OccasionStatus;
  tabs: readonly NavTab[];
  /** Whether the account has any function at all, before the tab and the search cut the list. */
  hasAny: boolean;
  isSearched: boolean;
};

const hrefOf = (id: string) => `/mine/functions/${id}` as Route;

/** Function · Day · Where · You are; on a phone, the name over its day and place. */
function useColumns(book: PlaceBook | null): DataColumn<OccasionSummary>[] {
  const t = useTranslations('functions.mine');
  const words = useFunctionWords();

  return [
    {
      id: 'function',
      header: t('column.function'),
      isRowHeader: true,
      cell: (occasion) => (
        <TextLink className="font-medium" href={hrefOf(occasion.id)}>
          {words.name(occasion)}
        </TextLink>
      ),
    },
    {
      id: 'day',
      header: t('column.day'),
      cell: ({ date }) =>
        date === null ? (
          // Words, not a dash: on a phone the day is a line of the function's card.
          <span className="text-muted">{t('noDay')}</span>
        ) : (
          <span>
            {words.bsDay(date)}
            <span className="ms-2 text-xs text-muted">{words.adDay(date)}</span>
          </span>
        ),
    },
    {
      id: 'place',
      header: t('column.place'),
      cell: (occasion) => (occasion.venueBooked ? t('palace') : words.place(occasion, book)),
    },
    {
      id: 'part',
      header: t('column.part'),
      card: 'state',
      cell: ({ access }) => <span className="text-muted">{t(`part.${access.role}`)}</span>,
    },
  ];
}

/**
 * Mine's functions (ADR 0014, A3): a tab a state with its count, a search by name, then each
 * function a row that opens its console. A family has a handful, so the list is one page.
 */
export function FunctionsList({ functions, status, tabs, hasAny, isSearched }: FunctionsListProps) {
  const t = useTranslations('functions');
  const book = usePlaces();
  const columns = useColumns(book);
  const start = (
    <ButtonLink href="/mine/functions/new">
      <Plus aria-hidden />
      {t('start')}
    </ButtonLink>
  );
  const header = <PageHeader actions={start} title={t('mine.title')} />;

  if (!hasAny) {
    return (
      <ListTemplate aria-label={t('mine.title')}>
        {header}
        <EmptyState icon={Gift} size="lg" title={t('none')}>
          {t('noneHint')}
        </EmptyState>
      </ListTemplate>
    );
  }

  return (
    <ListTemplate aria-label={t('mine.title')}>
      {/* The title is 8px over the tabs, as every title with tabs under it is (decision 901). */}
      <div className="flex flex-col gap-2">
        {header}
        <NavTabs label={t('mine.label')} tabs={tabs} />
      </div>
      <ListScope>
        <ListToolbar searchLabel={t('mine.search')} />
        <DataGrid
          columns={columns}
          empty={
            isSearched ? (
              <EmptyState isPlain size="sm" title={t('mine.noMatch')}>
                {t('mine.noMatchHint')}
              </EmptyState>
            ) : (
              <EmptyState isPlain size="sm" title={t(`mine.noneIn.${status}`)} />
            )
          }
          getRowId={({ id }) => id}
          label={t('mine.list')}
          page={{
            items: [...functions],
            page: 1,
            pageSize: Math.max(functions.length, 1),
            total: functions.length,
          }}
          rowHref={({ id }) => hrefOf(id)}
        />
      </ListScope>
    </ListTemplate>
  );
}
