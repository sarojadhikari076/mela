'use client';

import { ChevronRight, Gift, Persons, Plus } from '@gravity-ui/icons';
import { SearchField } from '@heroui/react';
import { occasionsControllerList } from '@mela/api-client';
import {
  occasionListSchema,
  OCCASION_STATUSES,
  type OccasionStatus,
  type OccasionSummary,
} from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { usePathname, useRouter } from '../../../i18n/navigation';
import { browserApi } from '../../../lib/browser-api';
import { AppLink } from '../../app-link';
import { ButtonLink } from '../ui/links';
import { NavTabs } from '../ui/nav-tabs';
import { PageHeader } from '../ui/page-header';
import { ReadStates } from '../ui/read-states';
import { useRead } from '../use-read';

import { ROW_LINK, ROW_LIST } from './function-card-class';
import { useFunctionWords } from './function-words';
import { usePlaces } from './use-places';

/** A family has a handful of functions; past this many, a search helps find one. */
const SEARCH_FROM = 6;

const statusOf = (value: string | null): OccasionStatus =>
  OCCASION_STATUSES.find((status) => status === value) ?? 'PLANNING';

/** A state's tab keeps the search; planning, the first, has no parameter. */
function tabHref(status: OccasionStatus, q: string): string {
  const params = new URLSearchParams();

  if (status !== 'PLANNING') {
    params.set('status', status);
  }

  if (q !== '') {
    params.set('q', q);
  }

  const query = params.toString();

  return query ? `/me/functions?${query}` : '/me/functions';
}

type FunctionRowProps = { occasion: OccasionSummary };

/** "Aarav's bratabandha", its day in Bikram Sambat and AD, where, and the account's part in it. */
function FunctionRow({ occasion }: FunctionRowProps) {
  const t = useTranslations('functions');
  const words = useFunctionWords();
  const book = usePlaces();
  const { date } = occasion;
  const facts = [
    date === null ? t('list.noDay') : `${words.bsDay(date)} · ${words.adDay(date)}`,
    occasion.venueBooked ? t('list.palace') : words.place(occasion, book),
  ].join(' · ');

  return (
    <li>
      <AppLink className={ROW_LINK} href={`/me/functions/${occasion.id}`}>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold">{words.name(occasion)}</span>
          <span className="text-sm text-muted">{facts}</span>
        </span>
        <span className="shrink-0 text-sm text-muted">
          {t(`list.part.${occasion.access.role}`)}
        </span>
        <ChevronRight aria-hidden className="shrink-0 text-muted" />
      </AppLink>
    </li>
  );
}

/** Searching by name, the words kept in the address so a reload or a shared link keeps them. */
function FunctionsSearch() {
  const t = useTranslations('functions.list');
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  return (
    <SearchField
      aria-label={t('search')}
      className="max-w-sm"
      value={params.get('q') ?? ''}
      onChange={(value) => {
        const next = new URLSearchParams(params);

        if (value === '') {
          next.delete('q');
        } else {
          next.set('q', value);
        }

        const query = next.toString();

        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      }}
    >
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input placeholder={t('search')} />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}

/** No function at all yet: what makes one appear, and starting the first. */
function NoFunctions() {
  const t = useTranslations('functions');

  return (
    <EmptyState
      action={
        <ButtonLink href="/me/functions/new">
          <Plus aria-hidden />
          {t('startFirst')}
        </ButtonLink>
      }
      icon={Gift}
      size="lg"
      title={t('none')}
    >
      {t('noneHint')}
    </EmptyState>
  );
}

/**
 * The account's functions (ADR 0015), read through the mobiles it proved (decision 1124): a tab
 * a state with its count, planning first, each function a row that opens its console. A search by
 * name once there are enough to need one. Its parameters live in the address (decision 400).
 */
export function FunctionsList() {
  const t = useTranslations('functions');
  const params = useSearchParams();
  const words = useFunctionWords();
  const status = statusOf(params.get('status'));
  const typed = params.get('q') ?? '';
  const q = typed.trim().toLocaleLowerCase();
  const read = useRead(
    'functions',
    () => occasionsControllerList({ client: browserApi }),
    (data) => occasionListSchema.parse(data),
  );
  const actions = (
    <>
      <ButtonLink href="/me/contacts" variant="secondary">
        <Persons aria-hidden />
        {t('list.contacts')}
      </ButtonLink>
      <ButtonLink href="/me/functions/new">
        <Plus aria-hidden />
        {t('start')}
      </ButtonLink>
    </>
  );

  return (
    <ReadStates read={read}>
      {({ occasions }) => {
        const shown = occasions.filter(
          (occasion) =>
            occasion.status === status &&
            (q === '' || words.name(occasion).toLocaleLowerCase().includes(q)),
        );

        if (occasions.length === 0) {
          return (
            <>
              <PageHeader actions={actions} title={t('list.title')} />
              <NoFunctions />
            </>
          );
        }

        return (
          <>
            {/* The title is 8px over the tabs, as every title with tabs under it is (decision 901). */}
            <div className="flex flex-col gap-2">
              <PageHeader actions={actions} title={t('list.title')} />
              <NavTabs
                label={t('list.label')}
                tabs={OCCASION_STATUSES.map((each) => ({
                  href: tabHref(each, typed),
                  label: t(`status.${each}`),
                  count: occasions.filter((occasion) => occasion.status === each).length,
                  isCurrent: each === status,
                }))}
              />
            </div>
            {occasions.length >= SEARCH_FROM && <FunctionsSearch />}
            {shown.length > 0 ? (
              <ul aria-label={t('list.name')} className={ROW_LIST}>
                {shown.map((occasion) => (
                  <FunctionRow key={occasion.id} occasion={occasion} />
                ))}
              </ul>
            ) : q !== '' ? (
              <EmptyState title={t('list.noMatch')}>{t('list.noMatchHint')}</EmptyState>
            ) : (
              <EmptyState title={t(`list.noneIn.${status}`)} />
            )}
          </>
        );
      }}
    </ReadStates>
  );
}
