'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Form, Paragraph, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerSetVatSettings } from '@mela/api-client';
import {
  taxRulesFor,
  toCurrencyCode,
  vatSettingsSchema,
  type TaxRules,
  type VatSettings,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { calculatePrice, money, STANDARD_FEE_SCHEDULE } from '@mela/pricing';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';

/** A ticket's price in the example under the rate: £24, or Rs 1,500. */
const EXAMPLE_PRICE_MINOR: Record<TaxRules['country'], number> = {
  UK: 2400,
  NEPAL: 150_000,
  OTHER: 2400,
};

/** Checked as the API will, by the organisation's own country's rules (decision 467). */
function formSchemaFor(rules: TaxRules) {
  return z
    .object({ isRegistered: z.boolean(), vatNumber: z.string(), vatRateBp: z.string() })
    .superRefine(({ isRegistered, vatNumber }, context) => {
      if (isRegistered && !rules.pattern.test(rules.normalise(vatNumber))) {
        context.addIssue({ code: 'custom', path: ['vatNumber'], message: rules.message });
      }
    });
}

type VatFormValues = z.infer<ReturnType<typeof formSchemaFor>>;

function toFormValues({ vatNumber, vatRateBp }: VatSettings, rules: TaxRules): VatFormValues {
  return {
    isRegistered: vatNumber !== null,
    vatNumber: vatNumber ?? '',
    vatRateBp: String(vatNumber === null ? rules.ratesBp[0] : vatRateBp),
  };
}

function toInput(
  { isRegistered, vatNumber, vatRateBp }: VatFormValues,
  rules: TaxRules,
): VatSettings {
  const rate = rules.ratesBp.find((candidate) => String(candidate) === vatRateBp);

  return isRegistered
    ? { vatNumber: rules.normalise(vatNumber), vatRateBp: rate ?? rules.ratesBp[0] }
    : { vatNumber: null, vatRateBp: 0 };
}

type Words = {
  notRegistered: string;
  registered: (settings: VatSettings) => string;
  registeredLabel: string;
  registeredDescription: string;
  number: string;
  rate: string;
  rateLabel: (rate: number) => string;
  submit: string;
  saved: string;
};

/** The UK's words, or Nepal's, where the number is a PAN and 0% means a PAN alone. */
function useVatWords(rules: TaxRules): Words {
  const t = useTranslations('settings.vat');
  const n = useTranslations('settings.vat.nepal');

  if (rules.country === 'NEPAL') {
    return {
      notRegistered: n('notRegistered'),
      registered: ({ vatNumber, vatRateBp }) =>
        vatRateBp > 0
          ? n('registeredVat', { number: vatNumber ?? '' })
          : n('registeredPan', { number: vatNumber ?? '' }),
      registeredLabel: n('registeredLabel'),
      registeredDescription: n('registeredDescription'),
      number: n('number'),
      rate: n('rate'),
      rateLabel: (rate) => (rate > 0 ? n('rates.1300') : n('rates.0')),
      submit: n('submit'),
      saved: n('saved'),
    };
  }

  return {
    notRegistered: t('notRegistered'),
    registered: ({ vatNumber, vatRateBp }) =>
      t('registered', { number: vatNumber ?? '', rate: vatRateBp / 100 }),
    registeredLabel: t('registeredLabel'),
    registeredDescription: t('registeredDescription'),
    number: t('number'),
    rate: t('rate'),
    rateLabel: (rate) =>
      rate === 2000 ? t('rates.2000') : rate === 500 ? t('rates.500') : t('rates.0'),
    submit: t('submit'),
    saved: t('saved'),
  };
}

function useVatExample(rules: TaxRules, currency: string, vatRateBp: string): string {
  const t = useTranslations('settings.vat');
  const code = toCurrencyCode(currency);
  const price = EXAMPLE_PRICE_MINOR[rules.country];
  const { vatMinor } = calculatePrice({
    lines: [{ unitPriceMinor: price, quantity: 1 }],
    currency: code,
    feeMode: 'PASS_ON',
    feeSchedule: STANDARD_FEE_SCHEDULE,
    vatRateBp: Number(vatRateBp),
  });

  return t('example', {
    price: formatMoney(money(price, code)),
    vat: formatMoney(money(vatMinor, code)),
  });
}

export type VatSettingsFormProps = {
  organizationId: string;
  /** Which country's rules apply: Nepal's for rupees, the UK's otherwise (decision 467). */
  currency: string;
  settings: VatSettings;
  canEdit: boolean;
};

export function VatSettingsForm({
  organizationId,
  currency,
  settings,
  canEdit,
}: VatSettingsFormProps) {
  const t = useTranslations('settings.vat');
  const rules = taxRulesFor(currency);
  const words = useVatWords(rules);
  const sayProblem = useProblem();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const resolver = useMemo(() => zodResolver(formSchemaFor(rules)), [rules]);
  const { control, handleSubmit, formState, reset } = useForm<VatFormValues>({
    resolver: useResolver(resolver),
    defaultValues: toFormValues(settings, rules),
    mode: 'onTouched',
  });
  const isRegistered = useWatch({ control, name: 'isRegistered' });
  const vatRateBp = useWatch({ control, name: 'vatRateBp' });
  const example = useVatExample(rules, currency, vatRateBp);

  const rateOptions = rules.ratesBp.map((rate) => ({
    value: String(rate),
    label: words.rateLabel(rate),
  }));

  if (!canEdit) {
    return (
      <Paragraph size="sm">
        {settings.vatNumber === null ? words.notRegistered : words.registered(settings)}{' '}
        <span className="text-muted">{t('ownersOnly')}</span>
      </Paragraph>
    );
  }

  async function save(values: VatFormValues) {
    setFormError(null);

    const result = await attempt(() =>
      organizationsControllerSetVatSettings({
        client: browserApi,
        path: { orgId: organizationId },
        body: toInput(values, rules),
      }),
    );

    if (!result.ok) {
      setFormError(sayProblem(result));
      return;
    }

    // Shows the number as it was stored, not as it was typed.
    reset(toFormValues(vatSettingsSchema.parse(result.data), rules));
    toast.success(words.saved);
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      {formError && <Problem message={formError} />}
      <FormSwitch
        control={control}
        name="isRegistered"
        label={words.registeredLabel}
        description={words.registeredDescription}
      />
      {isRegistered && (
        <>
          <FormTextField control={control} name="vatNumber" label={words.number} />
          <FormSelectField
            control={control}
            name="vatRateBp"
            label={words.rate}
            description={example}
            options={rateOptions}
          />
        </>
      )}
      <PendingButton
        icon={FloppyDisk}
        className="self-start"
        type="submit"
        isPending={formState.isSubmitting}
      >
        {words.submit}
      </PendingButton>
    </Form>
  );
}
