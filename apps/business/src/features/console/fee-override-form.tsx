import {
  createFeeOverrideSchema,
  SUPPORTED_CURRENCIES,
  type CreateFeeOverride,
  type CurrencyCode,
} from '@mela/contracts';
import { currencySymbol, HOME_TIME_ZONE, parsePercent } from '@mela/i18n';
import { FormGroup } from '@mela/native/ui/form-group';
import { parseAmount } from '@mela/pricing';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, Notice } from '../../shared/form-parts';
import { ZonedWhenField } from '../../shared/zoned-when-field';

export type FeeOverrideFormProps = {
  /** What its events sell in, chosen first. */
  currency: CurrencyCode;
  /** Null once added, else why not. */
  onAdd: (input: CreateFeeOverride) => Promise<string | null>;
};

type Values = {
  currency: CurrencyCode;
  percent: string;
  fixed: string;
  cap: string;
  validFrom: string | null;
  validTo: string | null;
  reason: string;
};

/** Which form field each of the API's refusals belongs to. */
const FIELD_OF: Partial<Record<string, keyof Values>> = {
  percentBp: 'percent',
  fixedMinor: 'fixed',
  capMinor: 'cap',
};

/**
 * A fee agreed with one organisation (decision 1031), the dashboard's dialog on a phone: in one
 * currency, a percentage, a fixed amount and a cap a ticket, from now or a day chosen, until ended
 * or a day chosen, with the reason the log keeps. The API's own rules check it. Three groups of
 * rows (decision 1080).
 */
export function FeeOverrideForm({ currency, onAdd }: FeeOverrideFormProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setError } = useForm<Values>({
    defaultValues: {
      currency,
      percent: '',
      fixed: '',
      cap: '',
      validFrom: null,
      validTo: null,
      reason: '',
    },
  });
  useDiscardGuard(formState);
  const chosen = useController({ control, name: 'currency' });
  const from = useController({ control, name: 'validFrom' });
  const to = useController({ control, name: 'validTo' });
  const symbol = currencySymbol(chosen.field.value);
  const add = handleSubmit(async (values) => {
    setProblem(null);

    const parsed = createFeeOverrideSchema.safeParse({
      currency: values.currency,
      percentBp: parsePercent(values.percent) ?? -1,
      fixedMinor: values.fixed.trim() === '' ? 0 : (parseAmount(values.fixed) ?? -1),
      capMinor: parseAmount(values.cap) ?? -1,
      validFrom: values.validFrom ?? undefined,
      validTo: values.validTo,
      reason: values.reason,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);

        setError(FIELD_OF[key] ?? (key as keyof Values), { message: issue.message });
      }

      return;
    }

    setProblem(await onAdd(parsed.data));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup title="Fee">
        <ChoiceField
          control={control}
          label="Currency"
          name="currency"
          options={SUPPORTED_CURRENCIES.map((value) => ({ value, label: value }))}
        />
        <FormField control={control} kind="share" label="Percentage of the ticket" name="percent" />
        <FormField
          control={control}
          kind="amount"
          label="Fixed amount"
          name="fixed"
          prefix={symbol}
        />
        <FormField
          control={control}
          kind="amount"
          label="At most, a ticket"
          name="cap"
          prefix={symbol}
        />
      </FormGroup>
      <FormGroup title="When">
        <ZonedWhenField
          canClear
          label="From"
          onChange={from.field.onChange}
          placeholder="Straight away"
          timeZone={HOME_TIME_ZONE}
          value={from.field.value}
        />
        <ZonedWhenField
          canClear
          error={to.fieldState.error?.message}
          label="Until"
          onChange={to.field.onChange}
          placeholder="Until it’s ended"
          timeZone={HOME_TIME_ZONE}
          value={to.field.value}
        />
      </FormGroup>
      <FormGroup footer="The log keeps it.">
        <FormField control={control} kind="note" label="Why" name="reason" />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void add();
        }}
      >
        Add fee override
      </Button>
    </View>
  );
}
