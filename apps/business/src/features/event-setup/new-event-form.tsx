import { zodResolver } from '@hookform/resolvers/zod';
import type { EventInput } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Button, cn } from 'heroui-native';
import { useMemo, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useDiscardGuard } from '../../shared/discard-guard';
import { Notice } from '../../shared/form-parts';
import { useSheetToTop } from '../../shared/sheet-to-top';

import { BasicsFields, SellingFields, WhereFields } from './event-fields';
import {
  eventFormSchema,
  eventInputOf,
  newEventValues,
  type EventOutput,
  type EventValues,
} from './event-values';

const STEPS = ['basics', 'where', 'selling'] as const;

type StepId = (typeof STEPS)[number];

/** What each step checks before Next moves on, as on the web. */
const STEP_FIELDS: Record<StepId, readonly (keyof EventValues)[]> = {
  basics: ['name', 'eventType'],
  where: ['startsAt', 'endsAt', 'timezone', 'venueName', 'venueAddress', 'city'],
  selling: ['refundPolicy', 'refundPolicyDetails', 'minimumAge', 'feeMode', 'isListed'],
};

export type NewEventFormProps = {
  /** The organisation's zone, which a new event starts in. */
  timeZone: string;
  /** Whether it may ask to be listed on Mela's own pages. */
  canList: boolean;
  /** Null once made, as the app moves on to it. */
  onCreate: (input: EventInput) => Promise<string | null>;
};

type ProgressProps = { step: number };

/** Three bars, the ones done and the one on in the accent, and which step it is in words. */
function Progress({ step }: ProgressProps) {
  const t = useTranslations('eventForm');

  return (
    <View className="gap-2">
      <View className="flex-row gap-1.5">
        {STEPS.map((id, index) => (
          <View
            className={cn('h-1 flex-1 rounded-full', index <= step ? 'bg-accent' : 'bg-default')}
            key={id}
          />
        ))}
      </View>
      <Text className="text-sm text-muted">
        {t('step', { current: step + 1, total: STEPS.length })}
      </Text>
    </View>
  );
}

/**
 * A new event in three short steps (decision 1023), the web's (UX-17) on a phone: what it is, when
 * and where, how it sells. Next checks only the step it leaves; the last makes a draft, and the
 * app goes on to its tickets.
 */
export function NewEventForm({ timeZone, canList, onCreate }: NewEventFormProps) {
  const words = useTranslations('newEvent');
  const t = useTranslations('eventForm');
  const errors = useTranslations('eventForm.errors');
  const resolver = useMemo(() => zodResolver(eventFormSchema(errors)), [errors]);
  const [step, setStep] = useState(0);
  const toTop = useSheetToTop();
  // Each step starts at its top, with the progress in sight, wherever the last one was left.
  const goTo = (next: number) => {
    setStep(next);
    toTop();
  };
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, trigger } = useForm<EventValues, unknown, EventOutput>({
    resolver,
    defaultValues: newEventValues(timeZone, canList),
    // Next checks a step with `trigger`, which never submits the form, so the usual re-check after
    // a submit never starts: checking each change is what takes a fixed field's message away.
    mode: 'onChange',
  });
  useDiscardGuard(formState);
  const stepId = STEPS[step] ?? 'basics';
  const isLast = step === STEPS.length - 1;
  const create = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onCreate(eventInputOf(values)));
  });
  const bodies: Record<StepId, ReactNode> = {
    basics: <BasicsFields control={control} isNew />,
    where: <WhereFields control={control} />,
    selling: <SellingFields canList={canList} control={control} />,
  };

  return (
    <View className="gap-6">
      <Progress step={step} />
      <Text accessibilityRole="header" className="text-2xl font-semibold text-foreground">
        {words(`steps.${stepId}`)}
      </Text>
      {problem !== null && <Notice status="danger" title={problem} />}
      <View className="gap-5">{bodies[stepId]}</View>
      <View className="gap-3">
        <Button
          isDisabled={formState.isSubmitting}
          onPress={() => {
            if (isLast) {
              void create();
            } else {
              void trigger([...STEP_FIELDS[stepId]], { shouldFocus: true }).then((isFine) => {
                if (isFine) {
                  goTo(step + 1);
                }
              });
            }
          }}
          size="lg"
        >
          {isLast ? words('createDraft') : t('next')}
        </Button>
        {step > 0 && (
          <Button
            onPress={() => {
              goTo(step - 1);
            }}
            size="lg"
            variant="ghost"
          >
            {t('back')}
          </Button>
        )}
        {isLast && <Text className="text-center text-sm text-muted">{words('draftNote')}</Text>}
      </View>
    </View>
  );
}
