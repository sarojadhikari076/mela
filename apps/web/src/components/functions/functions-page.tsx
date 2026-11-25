'use client';

import { CircleExclamation, Plus } from '@gravity-ui/icons';
import { Button, buttonVariants, Paragraph, Skeleton } from '@heroui/react';
import { attempt, occasionsControllerList } from '@mela/api-client';
import { familyFailure } from '@mela/buyer-core';
import { occasionListSchema, type OccasionSummary } from '@mela/contracts';
import { EmptyState, PageTitle } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { Link } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';
import { FamilyGate } from '../family/family-gate';
import { familyHeaders } from '../family/family-session';
import { useFamilyData, type FamilyLoaded } from '../family/use-family-data';

import { FunctionHeading } from './function-card';
import { usePlaces, type PlaceBook } from './use-places';

/** The page's placeholder while it loads, and while the countries Mela texts stream in. */
export function FunctionsLoading() {
  const t = useTranslations('functions');

  return <Skeleton aria-label={t('loading')} className="h-96 w-full rounded-2xl" />;
}

type FunctionsGateProps = { title: string; onProved: (token: string) => void };

/** The heading, what it is, and the number's proof, for a phone that hasn't proved one. */
export function FunctionsGate({ title, onProved }: FunctionsGateProps) {
  const t = useTranslations('functions.gate');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <PageTitle density="public">{title}</PageTitle>
        <Paragraph className="text-muted">{t('intro')}</Paragraph>
      </div>
      <FamilyGate purpose="function" onProved={onProved} />
    </div>
  );
}

type UnreachableProps = { onRetry: () => void };

export function FunctionsUnreachable({ onRetry }: UnreachableProps) {
  const t = useTranslations('family');

  return (
    <EmptyState
      action={
        <Button variant="secondary" onPress={onRetry}>
          {t('gate.open')}
        </Button>
      }
      icon={CircleExclamation}
      title={t('unreachable')}
    />
  );
}

function StartLink() {
  const t = useTranslations('functions');

  return (
    <Link className={buttonVariants({ className: 'press shrink-0' })} href="/functions/new">
      <Plus aria-hidden />
      {t('start')}
    </Link>
  );
}

type FunctionListProps = {
  occasions: OccasionSummary[];
  book: PlaceBook | null;
  onSignOut: () => void;
};

function FunctionList({ occasions, book, onSignOut }: FunctionListProps) {
  const t = useTranslations('functions');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle density="public">{t('title')}</PageTitle>
        {occasions.length > 0 && <StartLink />}
      </div>
      {occasions.length === 0 ? (
        <EmptyState action={<StartLink />} icon={Plus} title={t('none')}>
          {t('noneHint')}
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {occasions.map((occasion) => (
            <li key={occasion.id}>
              <Link
                className="block rounded-2xl border border-separator bg-surface p-4 text-surface-foreground transition-colors hover:bg-default sm:p-5"
                href={`/functions/${occasion.id}`}
              >
                <FunctionHeading book={book} level={2} occasion={occasion} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="text-sm" href="/f">
          {t('bookings')}
        </Link>
        <Button size="sm" variant="tertiary" onPress={onSignOut}>
          {t('signOut')}
        </Button>
      </div>
    </div>
  );
}

/** `/ne/functions`: every function the proved number belongs to, what comes next first. */
export function FunctionsPage() {
  const t = useTranslations('functions');
  const book = usePlaces();
  const load = useCallback(async (token: string): Promise<FamilyLoaded<OccasionSummary[]>> => {
    const result = await attempt(() =>
      occasionsControllerList({ client: browserApi, headers: familyHeaders(token) }),
    );

    return result.ok
      ? { state: 'ready', data: occasionListSchema.parse(result.data).occasions }
      : { state: familyFailure(result.status) };
  }, []);
  const { loaded, proved, reload, signOut } = useFamilyData(load);

  switch (loaded.state) {
    case 'loading':
      return <FunctionsLoading />;
    case 'gate':
      return <FunctionsGate title={t('gate.title')} onProved={proved} />;
    case 'unreachable':
    case 'missing':
      return <FunctionsUnreachable onRetry={reload} />;
    case 'ready':
      return <FunctionList book={book} occasions={loaded.data} onSignOut={signOut} />;
  }
}
