'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizerCheckControllerSave } from '@mela/api-client';
import {
  ORGANIZER_KINDS,
  organizerCheckSchema,
  saveOrganizerCheckSchema,
  type OrganizerCheck,
  type SaveOrganizerCheck,
} from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { FormSection } from '../../shared/forms/form-section';
import { FormSelectField } from '../../shared/forms/form-select-field';

/** The form keeps the account number empty: one already saved is never sent to a browser. */
const formSchema = saveOrganizerCheckSchema.extend({
  accountNumber: saveOrganizerCheckSchema.shape.accountNumber.or(z.literal('')),
});

type FormValues = z.input<typeof formSchema>;

const RESOLVER = zodResolver(formSchema);

function toValues(check: OrganizerCheck): FormValues {
  return {
    kind: check.kind,
    legalName: check.legalName,
    panNumber: check.panNumber,
    registrationNumber: check.registrationNumber,
    address: check.address,
    phone: check.phone,
    bankName: check.bankName,
    bankBranch: check.bankBranch,
    accountName: check.accountName,
    accountNumber: '',
  };
}

function toInput({ accountNumber, ...values }: FormValues): SaveOrganizerCheck {
  return saveOrganizerCheckSchema.parse({
    ...values,
    ...(accountNumber ? { accountNumber } : {}),
  });
}

type BankFieldsProps = { control: Control<FormValues>; last4: string };

/** Where Mela pays them. The number already saved is named by its last four, never filled in. */
function BankFields({ control, last4 }: BankFieldsProps) {
  const t = useTranslations('payoutCheck');

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormTextField control={control} label={t('bankName')} name="bankName" />
      <FormTextField control={control} label={t('bankBranch')} name="bankBranch" />
      <FormTextField
        control={control}
        description={t('accountNameDescription')}
        label={t('accountName')}
        name="accountName"
      />
      <FormTextField
        autoComplete="off"
        control={control}
        description={last4 ? t('accountNumberSaved', { last4 }) : t('accountNumberDescription')}
        label={t('accountNumber')}
        name="accountNumber"
      />
    </div>
  );
}

export type OrganizerCheckFormProps = { organizationId: string; check: OrganizerCheck };

/** The owner's half of the check (decision 464): who they are and where Mela pays them. */
export function OrganizerCheckForm({ organizationId, check }: OrganizerCheckFormProps) {
  const t = useTranslations('payoutCheck');
  const sayProblem = useProblem();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<FormValues>({
    resolver: useResolver(RESOLVER),
    defaultValues: toValues(check),
    mode: 'onTouched',
  });
  const kind = useWatch({ control, name: 'kind' });

  async function save(values: FormValues) {
    setFormError(null);

    const result = await attempt(() =>
      organizerCheckControllerSave({
        client: browserApi,
        path: { orgId: organizationId },
        body: toInput(values),
        headers: { 'If-Match': String(check.version) },
      }),
    );

    if (!result.ok) {
      setFormError(sayProblem(result));
      return;
    }

    // Shows the details as they were stored, not as they were typed.
    reset(toValues(organizerCheckSchema.parse(result.data)));
    toast.success(t('saved'));
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-8"
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      {formError && <Problem message={formError} />}
      {/* Two short groups, not one run of ten fields: who is being paid, then where. */}
      <FormSection title={t('whoYouAre')}>
        <FormSelectField
          control={control}
          label={t('kind')}
          name="kind"
          options={ORGANIZER_KINDS.map((value) => ({ value, label: t(`kinds.${value}`) }))}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormTextField
            control={control}
            description={kind === 'COMPANY' ? t('legalNameCompany') : t('legalNamePerson')}
            label={t('legalName')}
            name="legalName"
          />
          <FormTextField
            control={control}
            description={t('panDescription')}
            inputMode="numeric"
            label={t('pan')}
            name="panNumber"
          />
          {kind === 'COMPANY' && (
            <FormTextField
              control={control}
              label={t('registrationNumber')}
              name="registrationNumber"
            />
          )}
          <FormTextField control={control} label={t('address')} name="address" />
          <FormTextField
            autoComplete="tel"
            control={control}
            inputMode="tel"
            label={t('phone')}
            name="phone"
          />
        </div>
      </FormSection>
      <FormSection title={t('whereWePay')}>
        <BankFields control={control} last4={check.accountNumberLast4} />
      </FormSection>
      <PendingButton
        className="self-start"
        icon={FloppyDisk}
        isPending={formState.isSubmitting}
        type="submit"
      >
        {t('save')}
      </PendingButton>
    </Form>
  );
}
