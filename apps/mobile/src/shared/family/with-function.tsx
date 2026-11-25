import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { FormSheet } from '@mela/native/ui/form-sheet';
import { DetailSkeleton } from '@mela/native/ui/skeletons';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { ComponentType, ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { Centred, Waiting } from '../page-frame';

import { failureOf } from './family-api';
import { useFunctionAccess, type FunctionAccess } from './use-family';

type NotOpenProps = { access: Exclude<FunctionAccess, 'found'>; retryTo: Href };

/**
 * A function the account can't open yet, and the way in (decision 1127): signed out, signing in,
 * a sheet that closes back onto the page; on none of the account's mobiles, adding the one the
 * venue or the family has; with no signal and nothing kept, saying so.
 */
export function FunctionNotOpen({ access, retryTo }: NotOpenProps) {
  const router = useRouter();
  const t = useTranslations('functions');
  const words = useTranslations('common');

  switch (access) {
    case 'reading':
      return (
        <Waiting>
          <DetailSkeleton />
        </Waiting>
      );
    case 'signedOut':
      return (
        <Centred>
          <EmptyState
            action={{
              label: t('signIn'),
              icon: 'person',
              onPress: () => {
                router.push('/sign-in');
              },
            }}
            description={t('openLead')}
            icon="function"
            title={t('openTitle')}
          />
        </Centred>
      );
    case 'gate':
      return (
        <Centred>
          <EmptyState
            action={{
              label: t('addMobile'),
              icon: 'message',
              onPress: () => {
                router.push('/function-gate');
              },
            }}
            description={t('gateAccountLead')}
            icon="function"
            title={t('gateTitle')}
          />
        </Centred>
      );
    case 'unreachable':
      return (
        <Centred>
          <ErrorState
            onRetry={() => {
              router.replace(retryTo);
            }}
            retry={words('retry')}
            title={t('loadFailed')}
          />
        </Centred>
      );
  }
}

type WithFunctionProps = { bookingId: string; children: ReactNode };

/** Each of a palace function's pages, once the account is found to reach it. */
function WithFunction({ bookingId, children }: WithFunctionProps) {
  const access = useFunctionAccess(bookingId);

  return access === 'found' ? (
    children
  ) : (
    <FunctionNotOpen
      access={access}
      retryTo={{ pathname: '/function/[id]', params: { id: bookingId } }}
    />
  );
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
      <Waiting>
        <DetailSkeleton />
      </Waiting>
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

/** A page the account may not see, said plainly with what to ask the family. */
export function FamilyRefused({ title, hint }: FamilyRefusedProps) {
  return (
    <Centred>
      <EmptyState description={hint} icon="function" title={title} />
    </Centred>
  );
}

/** What each of a function's own pages is given: the function. */
export type FunctionPageProps = { bookingId: string };

type FunctionPageArgs = { page: ComponentType<FunctionPageProps> };

/**
 * A function's own page as a route: the function from its address, the bar's way back with no
 * title (the page's own heading says it), and the page itself once the account opens it.
 */
export function FunctionPage({ page: Page }: FunctionPageArgs) {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <WithFunction bookingId={id}>
        <Page bookingId={id} />
      </WithFunction>
    </>
  );
}

type FunctionSheetProps = {
  title: string;
  children: (args: FunctionPageProps) => ReactNode;
};

/**
 * A short form over a function's page, as a fitted sheet: its title and close, and the form once
 * the account is known to open the function, which the page under it already found.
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
      {access === 'found' && children({ bookingId: id })}
    </FormSheet>
  );
}
