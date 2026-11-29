'use client';

import { occasionsControllerRead } from '@mela/api-client';
import { occasionCan, occasionSchema, type Occasion } from '@mela/contracts';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { browserApi } from '../../../lib/browser-api';
import { NavTabs } from '../ui/nav-tabs';
import { ReadStates } from '../ui/read-states';
import { useRead } from '../use-read';

import { FunctionConsoleHeader } from './function-console-header';
import { FunctionProvider } from './function-context';

/** A console's pages, in the order its tabs list them. */
export const FUNCTION_TABS = ['overview', 'plan', 'guests', 'money', 'people', 'booking'] as const;

export type FunctionTab = (typeof FUNCTION_TABS)[number];

/**
 * Which of a function's pages this member sees: guests with GUESTS, money with the vendors or the
 * money, and a palace booking's own page where the function is one.
 */
export function functionTabs(occasion: Occasion): FunctionTab[] {
  const sees: Record<FunctionTab, boolean> = {
    overview: true,
    plan: true,
    guests: occasionCan(occasion.access, 'GUESTS'),
    money: occasionCan(occasion.access, 'VENDORS') || occasionCan(occasion.access, 'MONEY'),
    people: true,
    booking: occasion.venueBooked,
  };

  return FUNCTION_TABS.filter((tab) => sees[tab]);
}

export type FunctionConsoleProps = { children: ReactNode };

/**
 * One function's console (ADR 0015), as an event's is an organiser's: the function read once
 * through the account's mobiles (decision 1124), its header, and its pages as tabs. A function
 * none of the account's mobiles is on is "not found", with the way back to the list.
 */
export function FunctionConsole({ children }: FunctionConsoleProps) {
  const t = useTranslations('functions');
  const { occasionId } = useParams<{ occasionId: string }>();
  const read = useRead(
    `function:${occasionId}`,
    () => occasionsControllerRead({ client: browserApi, path: { occasionId } }),
    (data) => occasionSchema.parse(data),
  );
  const base = `/me/functions/${occasionId}`;

  return (
    <ReadStates back={{ href: '/me/functions', label: t('list.title') }} read={read}>
      {(occasion) => (
        <FunctionProvider occasion={occasion} reload={read.reload}>
          <div className="flex flex-col gap-2">
            <FunctionConsoleHeader />
            <NavTabs
              label={t('tabs.label')}
              tabs={functionTabs(occasion).map((tab) => ({
                href: tab === 'overview' ? base : `${base}/${tab}`,
                label: t(`tabs.${tab}`),
              }))}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-6">{children}</div>
        </FunctionProvider>
      )}
    </ReadStates>
  );
}
