import { Check } from '@gravity-ui/icons';
import { Card, Paragraph } from '@heroui/react';
import type { VenueSetup } from '@mela/contracts';
import type { Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { ActionLink } from '../../shared/action-link';
import { AppLink } from '../../shared/app-link';

const STEPS = ['halls', 'prices', 'terms'] as const;

type VenueSetupStripProps = { setup: VenueSetup; tab: string };

/**
 * A new venue's three steps over its tabs (doc 22, decision 765): halls, a price card, booking
 * terms, each a link to its tab. Once all three are done it points to the calendar instead.
 */
export async function VenueSetupStrip({ setup, tab }: VenueSetupStripProps) {
  const t = await getTranslations('venue.setup');
  const isDone = {
    halls: setup.halls.length > 0,
    prices: setup.packages.length > 0,
    terms: setup.terms !== null,
  };
  const done = STEPS.filter((step) => isDone[step]).length;

  if (done === STEPS.length) {
    return (
      <Card className="flex-row flex-wrap items-center justify-between gap-3 p-4">
        <Paragraph size="sm">{t('ready')}</Paragraph>
        <ActionLink href="/venue/calendar">{t('calendar')}</ActionLink>
      </Card>
    );
  }

  return (
    <Card className="gap-3 p-4">
      <Paragraph className="font-medium" size="sm">
        {t('title', { done, total: STEPS.length })}
      </Paragraph>
      <ol className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {STEPS.map((step, index) => (
          <li key={step} className="flex items-center gap-2">
            <span
              aria-hidden
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                isDone[step]
                  ? 'bg-foreground text-background'
                  : step === tab
                    ? 'text-accent ring-2 ring-accent'
                    : 'text-muted ring-1 ring-border'
              }`}
            >
              {isDone[step] ? <Check className="size-3.5" /> : index + 1}
            </span>
            <AppLink
              aria-current={step === tab ? 'step' : undefined}
              className={`whitespace-nowrap text-sm ${step === tab ? 'font-semibold' : 'text-muted'}`}
              href={`/venue?tab=${step}&setup=1` as Route}
            >
              <span className="sr-only">{isDone[step] ? t('done') : t('toDo')}</span>
              {t(`steps.${step}`)}
            </AppLink>
          </li>
        ))}
      </ol>
    </Card>
  );
}
