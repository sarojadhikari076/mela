'use client';

import { Button, Skeleton } from '@heroui/react';
import { EmptyState, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import type { Read } from '../use-read';

import { TextLink } from './links';

export type ReadStatesProps<Data> = {
  read: Read<Data>;
  /** What stands in while it loads: the shape of what is coming (doc 04). */
  skeleton?: ReactNode;
  /** Where to go back to when it is none of the account's. */
  back?: { href: string; label: string };
  children: (data: Data) => ReactNode;
};

/**
 * A read's every state on a page of `/me`: its skeleton, a problem with Try again, "Not found"
 * for one that isn't the account's, then the page itself once the data has arrived.
 */
export function ReadStates<Data>({ read, skeleton, back, children }: ReadStatesProps<Data>) {
  const t = useTranslations('me');
  const { loaded, data, reload } = read;

  if (data !== null) {
    return children(data);
  }

  if (loaded.state === 'failed') {
    return (
      <div className="flex flex-col items-start gap-3">
        <Problem message={loaded.problem} />
        <Button size="sm" variant="secondary" onPress={reload}>
          {t('retry')}
        </Button>
      </div>
    );
  }

  if (loaded.state === 'missing') {
    return (
      <EmptyState
        action={back && <TextLink href={back.href}>{back.label}</TextLink>}
        title={t('missing')}
      >
        {t('missingHint')}
      </EmptyState>
    );
  }

  return (
    skeleton ?? (
      <div aria-busy className="flex flex-col gap-4">
        <Skeleton className="h-8 w-56 rounded-md" />
        <Skeleton className="h-32 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
    )
  );
}
