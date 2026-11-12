'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Form, Paragraph, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { platformOrganizationPolicyControllerAddFeeOverride } from '@mela/api-client';
import {
  CURRENCY_NAMES,
  platformReasonTextSchema,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from '@mela/contracts';
import { HOME_TIME_ZONE } from '@mela/i18n';
import { parseAmount } from '@mela/pricing';
import { FormSheet, FormTextField, Problem } from '@mela/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useResolver } from '../../lib/browser/use-resolver';
import { wallClockToInstant } from '../../lib/event-times';
import { parsePercent } from '../../lib/fee-terms';
import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormSelectField } from '../../shared/forms/form-select-field';

import { run, useDone } from './use-staff-action';

const AMOUNT_HINT = 'An amount such as 0.30';

const formSchema = z
  .object({
    currency: z.enum(SUPPORTED_CURRENCIES),
    percent: z.string().refine((text) => parsePercent(text) !== null, 'A percentage such as 1.2'),
    fixed: z.string().refine((text) => parseAmount(text) !== null, AMOUNT_HINT),
    cap: z.string().refine((text) => parseAmount(text) !== null, AMOUNT_HINT),
    validFrom: z.string(),
    validTo: z.string(),
    reason: platformReasonTextSchema,
  })
  .refine(({ validFrom, validTo }) => !validFrom || !validTo || validTo > validFrom, {
    path: ['validTo'],
    message: 'End it after it starts',
  });

const RESOLVER = zodResolver(formSchema);

type FeeOverrideValues = z.infer<typeof formSchema>;

/** A wall-clock time in the UK, as the console shows every time, as an instant, or undefined. */
const instant = (wallClock: string) =>
  wallClock ? wallClockToInstant(wallClock, HOME_TIME_ZONE) : undefined;

/** What the API takes. The schema has checked each field parses, so none is null here. */
function toBody(values: FeeOverrideValues) {
  return {
    currency: values.currency,
    percentBp: parsePercent(values.percent) ?? 0,
    fixedMinor: parseAmount(values.fixed) ?? 0,
    capMinor: parseAmount(values.cap) ?? 0,
    validFrom: instant(values.validFrom),
    validTo: instant(values.validTo) ?? null,
    reason: values.reason,
  };
}

const EMPTY = { percent: '', fixed: '0.00', cap: '', validFrom: '', validTo: '', reason: '' };

export type FeeOverrideDialogProps = {
  organizationId: string;
  organizationName: string;
  currency: CurrencyCode;
  onClose: () => void;
};

/**
 * A negotiated fee for one currency (decision 494). It reaches checkouts opened from its start,
 * never one already open or an order already placed, which the form says before it is sent.
 */
export function FeeOverrideDialog({
  organizationId,
  organizationName,
  currency,
  onClose,
}: FeeOverrideDialogProps) {
  const done = useDone();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<FeeOverrideValues>({
    resolver: useResolver(RESOLVER),
    defaultValues: { currency, ...EMPTY },
    mode: 'onTouched',
  });

  async function save(values: FeeOverrideValues) {
    setProblem(null);

    const failure = await run(() =>
      platformOrganizationPolicyControllerAddFeeOverride({
        client: browserApi,
        path: { id: organizationId },
        body: toBody(values),
      }),
    );

    if (failure) {
      setProblem(failure);
    } else {
      onClose();
      done(`${organizationName} has a new fee in ${values.currency}`);
    }
  }

  return (
    <FormSheet title={`New fee for ${organizationName}`} onClose={onClose}>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        {problem && <Problem message={problem} />}
        <FormSelectField
          control={control}
          name="currency"
          label="Currency"
          options={SUPPORTED_CURRENCIES.map((value) => ({ value, label: CURRENCY_NAMES[value] }))}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <FormTextField control={control} name="percent" label="Percent" inputMode="decimal" />
          <FormTextField control={control} name="fixed" label="Plus" inputMode="decimal" />
          <FormTextField control={control} name="cap" label="At most" inputMode="decimal" />
        </div>
        <DateTimeField
          control={control}
          name="validFrom"
          label="Starts"
          description="UK time. Leave it empty to start now."
          isRequired={false}
        />
        <DateTimeField
          control={control}
          name="validTo"
          label="Ends"
          description="Leave it empty to keep it until someone ends it."
          isRequired={false}
        />
        <FormTextField
          control={control}
          multiline
          name="reason"
          label="Why?"
          description="Such as “Launch partner rate for the Dashain season”. The platform log keeps it."
        />
        <Paragraph size="sm" className="text-muted">
          Checkouts opened from its start pay it. Checkouts already open and orders already placed
          keep the fee they were given.
        </Paragraph>
        <Button fullWidth type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <Plus aria-hidden />}
              Add fee
            </>
          )}
        </Button>
      </Form>
    </FormSheet>
  );
}
