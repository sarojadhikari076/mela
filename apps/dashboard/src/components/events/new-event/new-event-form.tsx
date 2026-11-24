'use client';

import { ArrowLeft, ArrowRight, FloppyDisk } from '@gravity-ui/icons';
import { Button, Card, Form, Heading, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { parseDateTime } from '@internationalized/date';
import type { CurrencyCode, RefundPolicy } from '@mela/contracts';
import { PendingButton, Problem } from '@mela/ui';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';

import { useResolver } from '../../../lib/browser/use-resolver';
import { StepIndicator } from '../../../shared/forms/step-indicator';
import { useUnsavedGuard } from '../../../shared/forms/use-unsaved-guard';
import { EMPTY_VALUES, eventFormSchema, type EventFormValues } from '../event-form-values';
import { useEventSave } from '../use-event-save';

import { BasicsStep } from './basics-step';
import { SellingStep } from './selling-step';
import { WhereStep } from './where-step';

const STEPS = ['basics', 'where', 'selling'] as const;

type StepId = (typeof STEPS)[number];

/** What each step checks before Next moves on. */
const STEP_FIELDS: Record<StepId, readonly (keyof EventFormValues)[]> = {
  basics: ['name', 'eventType'],
  where: ['startsAt', 'endsAt', 'timezone', 'venueName', 'venueAddress', 'city'],
  selling: ['refundPolicy', 'refundPolicyDetails', 'minimumAge', 'feeMode', 'isListed'],
};

/** An evening's length: the end follows the start until someone sets it. */
const DEFAULT_LENGTH_HOURS = 3;

export type NewEventFormProps = {
  organizationId: string;
  currency: CurrencyCode;
  homeTimeZone: string;
  /** The organisation's newest event's, else refunds up to 7 days before. */
  refundPolicy: RefundPolicy | null;
  canList: boolean;
};

function useEndFollowsStart({ control, getFieldState, setValue }: UseFormReturn<EventFormValues>) {
  const startsAt = useWatch({ control, name: 'startsAt' });

  useEffect(() => {
    if (startsAt && !getFieldState('endsAt').isDirty) {
      try {
        const ends = parseDateTime(startsAt).add({ hours: DEFAULT_LENGTH_HOURS }).toString();

        setValue('endsAt', ends, { shouldValidate: getFieldState('endsAt').isTouched });
      } catch {
        // A half-typed date isn't one yet; the end waits for it.
      }
    }
  }, [getFieldState, setValue, startsAt]);
}

type StepFooterProps = {
  step: number;
  total: number;
  problem: string | null;
  isPending: boolean;
  onBack: () => void;
};

/** Where you are on the left; Back and Next, or Create draft on the last step, on the right. */
function StepFooter({ step, total, problem, isPending, onBack }: StepFooterProps) {
  const t = useTranslations('eventForm');
  const words = useTranslations('newEvent');
  const isLast = step === total - 1;

  return (
    <div className="-mx-5 -mb-5 flex flex-col gap-3 border-t border-separator px-5 py-4">
      {problem && <Problem message={problem} />}
      <div className="flex items-center gap-2">
        <Paragraph className="text-muted max-sm:hidden" size="sm">
          {isLast ? words('draftNote') : t('step', { current: step + 1, total })}
        </Paragraph>
        <div className="ms-auto flex items-center gap-2">
          {step > 0 && (
            <Button variant="secondary" onPress={onBack}>
              <ArrowLeft aria-hidden />
              {t('back')}
            </Button>
          )}
          {isLast ? (
            <PendingButton icon={FloppyDisk} isPending={isPending} type="submit">
              {words('createDraft')}
            </PendingButton>
          ) : (
            <Button type="submit">
              {t('next')}
              <ArrowRight aria-hidden />
            </Button>
          )}
        </div>
      </div>
      {isLast && (
        <Paragraph className="text-muted sm:hidden" size="sm">
          {words('draftNote')}
        </Paragraph>
      )}
    </div>
  );
}

/**
 * Creating an event in three short steps that look like steps (UX-17): what it is, when and where,
 * how it sells. Four answers are required; the rest start at a sensible default and can be changed
 * on the event afterwards. Next checks only the step it leaves, and the draft opens on its first
 * ticket.
 */
/** The form is a page, not a sheet: discarding only lets the link go on (decision 1069). */
const STAYS_OPEN = () => undefined;

export function NewEventForm({
  organizationId,
  currency,
  homeTimeZone,
  refundPolicy,
  canList,
}: NewEventFormProps) {
  const words = useTranslations('newEvent');
  const errors = useTranslations('eventForm.errors');
  const resolver = useMemo(() => zodResolver(eventFormSchema(errors)), [errors]);
  const form = useForm<EventFormValues>({
    resolver: useResolver(resolver),
    defaultValues: {
      ...EMPTY_VALUES,
      timezone: homeTimeZone,
      refundPolicy: refundPolicy ?? 'UP_TO_7_DAYS',
      isListed: canList,
    },
    mode: 'onTouched',
  });
  const { control, formState, handleSubmit, reset, trigger } = form;
  const [step, setStep] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { formError, save } = useEventSave({
    organizationId,
    reset,
    createdHref: (slug) => `/events/${slug}?new=1` as Route,
  });
  // A link away asks while there are changes; the save resets the form before it opens the event.
  const guard = useUnsavedGuard(formState.isDirty, STAYS_OPEN);
  const stepId = STEPS[step] ?? 'basics';
  const isLast = step === STEPS.length - 1;

  useEndFollowsStart(form);

  const goTo = (index: number) => {
    setStep(index);
    // The new step's title takes focus, so a screen reader hears where it is.
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  async function next() {
    if (await trigger([...STEP_FIELDS[stepId]], { shouldFocus: true })) {
      goTo(step + 1);
    }
  }

  const bodies: Record<StepId, ReactNode> = {
    basics: <BasicsStep control={control} />,
    where: (
      <WhereStep control={control} homeTimeZone={homeTimeZone} organizationId={organizationId} />
    ),
    selling: <SellingStep canList={canList} control={control} currency={currency} />,
  };

  return (
    <Form
      className="flex max-w-2xl flex-col gap-5"
      validationBehavior="aria"
      onSubmit={(submitEvent) => {
        if (isLast) {
          void handleSubmit(save)(submitEvent);
        } else {
          submitEvent.preventDefault();
          void next();
        }
      }}
    >
      <StepIndicator
        current={step}
        steps={STEPS.map((id) => ({ id, label: words(`steps.${id}`) }))}
        onSelect={goTo}
      />
      <Card className="gap-5 p-5">
        <Heading ref={headingRef} className="text-lg outline-none" level={2} tabIndex={-1}>
          {words(`steps.${stepId}`)}
        </Heading>
        <div className="flex flex-col gap-4">{bodies[stepId]}</div>
        <StepFooter
          isPending={formState.isSubmitting}
          problem={formError}
          step={step}
          total={STEPS.length}
          onBack={() => {
            goTo(step - 1);
          }}
        />
      </Card>
      {guard.dialog}
    </Form>
  );
}
