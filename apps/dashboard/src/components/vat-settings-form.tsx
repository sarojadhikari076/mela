'use client';

import { Button, Form, Paragraph, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { organizationsControllerSetVatSettings } from '@ticketpulse/api-client';
import {
  VAT_RATES_BP,
  vatNumberSchema,
  vatSettingsSchema,
  type VatSettings,
} from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import { calculatePrice, money, STANDARD_FEE_SCHEDULE } from '@ticketpulse/pricing';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../lib/browser-api';
import { FormError } from './form-error';
import { FormSelectField } from './form-select-field';
import { FormSwitch } from './form-switch';
import { FormTextField } from './form-text-field';

const UNREACHABLE = "We couldn't reach the server. Your changes haven't been saved.";
const CURRENCY = 'GBP';
const EXAMPLE_PRICE_MINOR = 2400;
const DEFAULT_RATE_BP = VAT_RATES_BP[0];

const RATE_LABELS: Record<VatSettings['vatRateBp'], string> = {
  2000: 'Standard, 20%',
  500: 'Reduced, 5%',
  0: 'Zero, 0%',
};

const RATE_OPTIONS = VAT_RATES_BP.map((rate) => ({
  value: String(rate),
  label: RATE_LABELS[rate],
}));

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

function vatExample(vatRateBp: string): string {
  const display = (amountMinor: number) => formatMoney(money(amountMinor, CURRENCY));
  const { vatMinor } = calculatePrice({
    lines: [{ unitPriceMinor: EXAMPLE_PRICE_MINOR, quantity: 1 }],
    currency: CURRENCY,
    feeMode: 'PASS_ON',
    feeSchedule: STANDARD_FEE_SCHEDULE,
    vatRateBp: Number(vatRateBp),
  });

  return `Your prices include VAT, so a ${display(EXAMPLE_PRICE_MINOR)} ticket contains ${display(vatMinor)} of it. Reports show that figure, and each order keeps the rate it was sold at.`;
}

export function VatSettingsForm({
  organizationId,
  settings,
  canEdit,
}: {
  organizationId: string;
  settings: VatSettings;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<VatFormValues>({
    resolver: zodResolver(vatFormSchema),
    defaultValues: toFormValues(settings),
    mode: 'onTouched',
  });
  const isRegistered = useWatch({ control, name: 'isRegistered' });
  const vatRateBp = useWatch({ control, name: 'vatRateBp' });

  if (!canEdit) {
    return (
      <Paragraph size="sm">
        {settings.vatNumber === null
          ? 'Not VAT registered.'
          : `VAT registered as ${settings.vatNumber}, at ${String(settings.vatRateBp / 100)}%.`}{' '}
        <span className="text-muted">Only owners and admins can change this.</span>
      </Paragraph>
    );
  }

  async function save(values: VatFormValues) {
    setFormError(null);

    try {
      const { data } = await organizationsControllerSetVatSettings({
        client: browserApi,
        path: { orgId: organizationId },
        body: toInput(values),
      });

      if (!data) {
        setFormError(UNREACHABLE);
        return;
      }

      // Shows the number as it was stored, not as it was typed.
      reset(toFormValues(vatSettingsSchema.parse(data)));
      toast.success('VAT settings saved');
      router.refresh();
    } catch {
      setFormError(UNREACHABLE);
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      {formError && <FormError message={formError} />}
      <FormSwitch
        control={control}
        name="isRegistered"
        label="We're VAT registered"
        description="Turn this on once HMRC has given you a VAT number. Your accountant can confirm the rate."
      />
      {isRegistered && (
        <>
          <FormTextField
            control={control}
            name="vatNumber"
            label="VAT number"
            variant="secondary"
          />
          <FormSelectField
            control={control}
            name="vatRateBp"
            label="VAT rate"
            description={vatExample(vatRateBp)}
            options={RATE_OPTIONS}
          />
        </>
      )}
      <Button className="self-start" type="submit" isPending={formState.isSubmitting}>
        {({ isPending }) => (
          <>
            {isPending && <Spinner color="current" size="sm" />}
            Save VAT settings
          </>
        )}
      </Button>
    </Form>
  );
}
