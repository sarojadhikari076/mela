import { Circle, CircleCheckFill, Clock } from '@gravity-ui/icons';
import { Card, Chip, Disclosure, Heading, Label, ProgressBar } from '@heroui/react';
import type { Membership, ReadinessStep } from '@mela/contracts';
import type { Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { getReadiness } from '../../lib/server/readiness';
import { ActionLink } from '../../shared/action-link';

import { HideSetupSteps } from './hide-setup-steps';

type Words = Awaited<ReturnType<typeof getTranslations<'getStarted'>>>;

/** Rupee payments have a title of their own, as nothing about Stripe applies to them (UX-4). */
const titleKey = (step: ReadinessStep, currency: string) =>
  step.id === 'payments' && currency === 'NPR' ? 'rupees' : step.id;

/** The few steps whose line says a fact, kept to eight words (decision 765). */
const WHY = new Set(['payments', 'rupees', 'twoStep']);

type StepRowProps = { step: ReadinessStep; currency: string; t: Words };

function StepRow({ step, currency, t }: StepRowProps) {
  const key = titleKey(step, currency);
  const title = t(`steps.${key}.title`);
  const isDone = step.status === 'done';
  const Icon = isDone ? CircleCheckFill : step.status === 'comingSoon' ? Clock : Circle;

  return (
    <li className="flex min-h-12 items-center gap-3 py-2.5">
      <Icon aria-hidden className={`size-5 shrink-0 ${isDone ? 'text-success' : 'text-muted'}`} />
      <span className="flex min-w-0 grow flex-col">
        <span className={`text-sm font-medium ${isDone ? 'text-muted' : ''}`}>
          <span className="sr-only">{isDone ? t('done') : t('toDo')}</span>
          {title}
        </span>
        {!isDone && WHY.has(key) && (
          <span className="text-xs text-muted">
            {t(`steps.${key}.why` as 'steps.payments.why')}
          </span>
        )}
      </span>
      {step.status === 'comingSoon' && (
        <Chip className="shrink-0 whitespace-nowrap" size="sm" variant="soft">
          {t('comingSoon')}
        </Chip>
      )}
      {step.status === 'todo' && step.href !== null && (
        <ActionLink href={step.href as Route}>
          {t(`steps.${key}.action` as 'steps.event.action')}
          <span className="sr-only">: {title}</span>
        </ActionLink>
      )}
    </li>
  );
}

export type GetStartedProps = { organization: Membership };

/**
 * The steps from a new organisation to a first sale or booking (decisions 598, 765), read from
 * the one readiness source an event's checklist reads too. Done steps fold into one line, so the
 * card shrinks as it fills; it goes once the required steps are done, the first order or booking
 * exists, or the member hides it.
 */
export async function GetStarted({ organization }: GetStartedProps) {
  const [t, readiness] = await Promise.all([
    getTranslations('getStarted'),
    getReadiness(organization.id).catch(() => null),
  ]);

  if (!readiness || readiness.isHidden) {
    return null;
  }

  const required = readiness.steps.filter((step) => step.required);
  const done = readiness.steps.filter((step) => step.status === 'done');
  const requiredDone = required.filter((step) => step.status === 'done').length;
  const open = readiness.steps.filter((step) => step.required && step.status !== 'done');
  const optional = readiness.steps.filter((step) => !step.required && step.status !== 'done');
  const row = (step: ReadinessStep) => (
    <StepRow key={step.id} currency={organization.currency} step={step} t={t} />
  );
  const progress = t('progress', { done: requiredDone, total: required.length });

  return (
    <section aria-label={t('title')}>
      <Card className="gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 grow flex-col gap-2">
            <Heading className="text-base font-semibold" level={2}>
              {t('title')}
            </Heading>
            <ProgressBar
              aria-label={progress}
              aria-valuetext={t('progressLabel', { done: requiredDone, total: required.length })}
              className="max-w-sm"
              maxValue={required.length}
              size="sm"
              value={requiredDone}
            >
              <Label className="text-xs text-muted">{progress}</Label>
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
          </div>
          <HideSetupSteps organizationId={organization.id} />
        </div>
        <ol className="flex flex-col divide-y divide-separator">{open.map(row)}</ol>
        {optional.length > 0 && (
          <div className="flex flex-col">
            <Heading className="text-xs font-medium text-muted uppercase" level={3}>
              {t('optional')}
            </Heading>
            <ol className="flex flex-col divide-y divide-separator">{optional.map(row)}</ol>
          </div>
        )}
        {done.length > 0 && (
          <Disclosure>
            <Disclosure.Heading>
              <Disclosure.Trigger className="text-xs text-muted">
                {t('doneCount', { count: done.length })}
                <Disclosure.Indicator />
              </Disclosure.Trigger>
            </Disclosure.Heading>
            <Disclosure.Content>
              <Disclosure.Body>
                <ol className="flex flex-col divide-y divide-separator">{done.map(row)}</ol>
              </Disclosure.Body>
            </Disclosure.Content>
          </Disclosure>
        )}
      </Card>
    </section>
  );
}
