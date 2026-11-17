'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Form, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, platformSaaitControllerAdd } from '@mela/api-client';
import { SAAIT_KINDS, saaitKindSchema } from '@mela/contracts';
import { bikramSambatMonth } from '@mela/i18n';
import { FormSheet, FormTextField, Problem } from '@mela/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useResolver } from '../../lib/browser/use-resolver';
import { SAAIT_KIND_LABELS } from '../../lib/labels/platform-labels';
import { FormSelectField } from '../../shared/forms/form-select-field';

import { UNREACHABLE, useDone } from './use-staff-action';

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);
const DAY_LIST = /^\d{1,2}([\s,]+\d{1,2})*$/;

/** "9, 10, 16" or "9 10 16", as a patro's line is copied. */
const daysOf = (text: string) =>
  text
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number);

const formSchema = z.object({
  kind: saaitKindSchema,
  month: z.string().min(1, 'Choose the month'),
  days: z
    .string()
    .trim()
    .min(1, 'Write at least one day')
    .regex(DAY_LIST, 'Write the days as numbers, such as 9, 10, 16'),
});

const RESOLVER = zodResolver(formSchema);

type SaaitValues = z.infer<typeof formSchema>;

export type SaaitFormProps = { year: number; onClose: () => void };

/**
 * One month's days of one kind, typed as the patro prints them (decision 676). The server finds
 * each day's AD date and refuses a day the month doesn't have; a day already listed stays as it was.
 */
export function SaaitForm({ year, onClose }: SaaitFormProps) {
  const done = useDone();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<SaaitValues>({
    resolver: useResolver(RESOLVER),
    defaultValues: { kind: 'MARRIAGE', month: '', days: '' },
    mode: 'onTouched',
  });

  async function save({ kind, month, days }: SaaitValues) {
    setProblem(null);

    const numbers = [...new Set(daysOf(days))];
    const result = await attempt(
      () =>
        platformSaaitControllerAdd({
          client: browserApi,
          body: { kind, year, month: Number(month), days: numbers },
        }),
      UNREACHABLE,
    );

    if (!result.ok) {
      setProblem(result.message);
      return;
    }

    const added = result.data?.added ?? 0;
    const kept = numbers.length - added;

    onClose();
    done(
      `Added ${String(added)} ${SAAIT_KIND_LABELS[kind].toLowerCase()} date${added === 1 ? '' : 's'}` +
        (kept > 0 ? `; ${String(kept)} already listed` : ''),
    );
  }

  return (
    <FormSheet title={`Add saait dates to BS ${String(year)}`} onClose={onClose}>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        {problem && <Problem message={problem} />}
        <FormSelectField
          control={control}
          name="kind"
          label="For"
          options={SAAIT_KINDS.map((value) => ({ value, label: SAAIT_KIND_LABELS[value] }))}
        />
        <FormSelectField
          control={control}
          name="month"
          label="Month"
          options={MONTHS.map((month) => ({
            value: String(month),
            label: `${bikramSambatMonth(month)} · ${bikramSambatMonth(month, 'ne')}`,
          }))}
        />
        <FormTextField
          control={control}
          name="days"
          label="Days"
          inputMode="numeric"
          description="As the patro lists them, such as 9, 10, 16, 17. Each one's AD date is found for you."
        />
        <Button fullWidth type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <Plus aria-hidden />}
              Add the dates
            </>
          )}
        </Button>
      </Form>
    </FormSheet>
  );
}
