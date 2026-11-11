'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Form, Paragraph, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerSetVatSettings } from '@mela/api-client';
import { DEFAULT_CURRENCY } from '@mela/contracts';
import {
  VAT_RATES_BP,
  vatNumberSchema,
  vatSettingsSchema,
  type VatSettings,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { calculatePrice, money, STANDARD_FEE_SCHEDULE } from '@mela/pricing';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';

const CURRENCY = DEFAULT_CURRENCY;
const EXAMPLE_PRICE_MINOR = 2400;
const DEFAULT_RATE_BP = VAT_RATES_BP[0];

const vatFormSchema = z
  .object({ isRegistered: z.boolean(), vatNumber: z.string(), vatRateBp: z.string() })
  .superRefine(({ isRegistered, vatNumber }, context) => {
    const result = vatNumberSchema.safeParse(vatNumber);

    if (isRegistered && !result.success) {
      context.addIssue({
        code: 'custom',
        path: ['vatNumber'],
        message: 'Enter a VAT number like GB123456789',
      });
    }
  });

const RESOLVER = zodResolver(vatFormSchema);

type VatFormValues = z.infer<typeof vatFormSchema>;

function toFormValues({ vatNumber, vatRateBp }: VatSettings): VatFormValues {
  return {
    isRegistered: vatNumber !== null,
    vatNumber: vatNumber ?? '',
    vatRateBp: String(vatNumber === null ? DEFAULT_RATE_BP : vatRateBp),
  };
}

function toInput({ isRegistered, vatNumber, vatRateBp }: VatFormValues): VatSettings {
  const rate = VAT_RATES_BP.find((candidate) => String(candidate) === vatRateBp);

  return isRegistered
    ? { vatNumber, vatRateBp: rate ?? DEFAULT_RATE_BP }
    : { vatNumber: null, vatRateBp: 0 };
}

type VatWords = ReturnType<typeof useTranslations<'settings.vat'>>;

function vatExample(vatRateBp: string, t: VatWords): string {
  const display = (amountMinor: number) => formatMoney(money(amountMinor, CURRENCY));
  const { vatMinor } = calculatePrice({
    lines: [{ unitPriceMinor: EXAMPLE_PRICE_MINOR, quantity: 1 }],
    currency: CURRENCY,
    feeMode: 'PASS_ON',
    feeSchedule: STANDARD_FEE_SCHEDULE,
    vatRateBp: Number(vatRateBp),
  });

  return t('example', { price: display(EXAMPLE_PRICE_MINOR), vat: display(vatMinor) });
}

export type VatSettingsFormProps = {
  organizationId: string;
  settings: VatSettings;
  canEdit: boolean;
};

export function VatSettingsForm({ organizationId, settings, canEdit }: VatSettingsFormProps) {
  const t = useTranslations('settings.vat');
  const sayProblem = useProblem();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<VatFormValues>({
    resolver: useResolver(RESOLVER),
    defaultValues: toFormValues(settings),
    mode: 'onTouched',
  });
  const isRegistered = useWatch({ control, name: 'isRegistered' });
  const vatRateBp = useWatch({ control, name: 'vatRateBp' });

  const rateOptions = VAT_RATES_BP.map((rate) => ({
    value: String(rate),
    label: t(`rates.${rate}`),
  }));

  if (!canEdit) {
    return (
      <Paragraph size="sm">
        {settings.vatNumber === null
          ? t('notRegistered')
          : t('registered', { number: settings.vatNumber, rate: settings.vatRateBp / 100 })}{' '}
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
        body: toInput(values),
      }),
    );

    if (!result.ok) {
      setFormError(sayProblem(result));
      return;
    }

    // Shows the number as it was stored, not as it was typed.
    reset(toFormValues(vatSettingsSchema.parse(result.data)));
    toast.success(t('saved'));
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
        label={t('registeredLabel')}
        description={t('registeredDescription')}
      />
      {isRegistered && (
        <>
          <FormTextField control={control} name="vatNumber" label={t('number')} />
          <FormSelectField
            control={control}
            name="vatRateBp"
            label={t('rate')}
            description={vatExample(vatRateBp, t)}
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
        {t('submit')}
      </PendingButton>
    </Form>
  );
}
