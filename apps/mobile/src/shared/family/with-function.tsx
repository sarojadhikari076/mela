import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { FormSheet } from '@mela/native/ui/form-sheet';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import type { ComponentType, ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { Centred } from '../page-frame';

import { failureOf } from './family-api';
import type { FamilyProof } from './kept-proofs';
import { useFunctionAccess } from './use-family';

type NotReachedProps = { bookingId: string };

/** No number on this phone opens the function: a code to the one the venue has, then back here. */
function NotReached({ bookingId }: NotReachedProps) {
  const router = useRouter();
  const t = useTranslations('functions');

  return (
    <Centred>
      <EmptyState
        action={{
          label: t('prove'),
          icon: 'message',
          onPress: () => {
            router.push({ pathname: '/function-gate', params: { next: `/function/${bookingId}` } });
          },
        }}
        description={t('gateLead')}
        icon="function"
        title={t('gateTitle')}
      />
    </Centred>
  );
}

type WithFunctionProps = {
  bookingId: string;
  children: (proof: FamilyProof) => ReactNode;
};

/**
 * Each of a function's pages, opened by whichever number on this phone reaches it (decision 923):
 * while that's found, a placeholder; when none does, the way in by code; with no signal and
 * nothing kept, saying so. A link from Viber lands here as readily as a tap in the list.
 */
function WithFunction({ bookingId, children }: WithFunctionProps) {
  const access = useFunctionAccess(bookingId);
  const t = useTranslations('functions');
  const words = useTranslations('common');
  const router = useRouter();

  switch (access.state) {
    case 'reading':
      return (
        <Centred>
          <RowsSkeleton rows={4} />
        </Centred>
      );
    case 'gate':
      return <NotReached bookingId={bookingId} />;
    case 'unreachable':
      return (
        <Centred>
          <ErrorState
            onRetry={() => {
              router.replace({ pathname: '/function/[id]', params: { id: bookingId } });
            }}
            retry={words('retry')}
            title={t('loadFailed')}
          />
        </Centred>
      );
    case 'found':
      return children(access.proof);
  }
}

type FamilyLoadingProps = {
  query: { data: unknown; error: unknown; refetch: () => Promise<unknown> };
  /** What a refusal of this page says, such as "the host hasn't shared the ledger". */
  refusedTitle?: string;
  refusedHint?: string;
  children: ReactNode;
};

/**
 * A family read with nothing to show yet: its placeholder, a refusal said plainly, or no answer
 * with a way to ask again. With an answer, kept or fresh, the page itself.
 */
export function FamilyLoading({ query, refusedTitle, refusedHint, children }: FamilyLoadingProps) {
  const t = useTranslations('family');
  const words = useTranslations('common');

  if (query.data !== undefined) {
    return children;
  }

  if (query.error === null) {
    return (
      <Centred>
        <RowsSkeleton rows={4} />
      </Centred>
    );
  }

  if (failureOf(query.error) === 'unreachable') {
    return (
      <Centred>
        <ErrorState
          onRetry={() => {
            void query.refetch();
          }}
          retry={words('retry')}
          title={t('unreachable')}
        />
      </Centred>
    );
  }

  return (
    <FamilyRefused hint={refusedHint ?? t('missingHint')} title={refusedTitle ?? t('missing')} />
  );
}

type FamilyRefusedProps = { title: string; hint?: string };

/** A page this number may not see, said plainly with what to ask the family. */
export function FamilyRefused({ title, hint }: FamilyRefusedProps) {
  return (
    <Centred>
      <EmptyState description={hint} icon="function" title={title} />
    </Centred>
  );
}

/** What each of a function's own pages is given: the number that opens it, and the function. */
export type FunctionPageProps = { proof: FamilyProof; bookingId: string };

type FunctionPageArgs = { page: ComponentType<FunctionPageProps> };

/**
 * A function's own page as a route: the function from its address, the bar's way back with no
 * title (the page's own heading says it), and the page itself once a number opens it.
 */
export function FunctionPage({ page: Page }: FunctionPageArgs) {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <WithFunction bookingId={id}>{(proof) => <Page bookingId={id} proof={proof} />}</WithFunction>
    </>
  );
}

type FunctionSheetProps = {
  title: string;
  children: (args: FunctionPageProps) => ReactNode;
};

/**
 * A short form over a function's page, as a fitted sheet: its title and close, and the form once
 * the number that opens the function is known, which the page under it already found.
 */
export function FunctionSheet({ title, children }: FunctionSheetProps) {
  const common = useTranslations('common');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const access = useFunctionAccess(id);

  return (
    <FormSheet
      closeLabel={common('cancel')}
      onClose={() => {
        router.back();
      }}
      title={title}
    >
      {access.state === 'found' && children({ bookingId: id, proof: access.proof })}
    </FormSheet>
  );
}
