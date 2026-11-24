import { zodResolver } from '@hookform/resolvers/zod';
import {
  ORGANIZER_KINDS,
  saveOrganizerCheckSchema,
  type OrganizerCheck,
  type SaveOrganizerCheck,
} from '@mela/contracts';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, FormGroup, Notice } from '../../shared/form-parts';

/** The form keeps the account number empty: one already saved never leaves the API. */
const formSchema = saveOrganizerCheckSchema.extend({
  accountNumber: saveOrganizerCheckSchema.shape.accountNumber.or(z.literal('')),
});

type CheckValues = z.input<typeof formSchema>;

const RESOLVER = zodResolver(formSchema);

function checkValues(check: OrganizerCheck): CheckValues {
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

function toInput({ accountNumber, ...values }: CheckValues): SaveOrganizerCheck {
  return saveOrganizerCheckSchema.parse({ ...values, ...(accountNumber ? { accountNumber } : {}) });
}

type FieldsProps = { control: Control<CheckValues> };

/** Who gets paid (one group of rows, decision 1080): a person or a company, its legal name, PAN, registration, address and mobile. */
function WhoFields({ control }: FieldsProps) {
  const t = useTranslations('payoutCheck');
  const isCompany = useWatch({ control, name: 'kind' }) === 'COMPANY';

  return (
    <FormGroup title={t('whoYouAre')}>
      <ChoiceField
        control={control}
        label={t('kind')}
        name="kind"
        options={ORGANIZER_KINDS.map((value) => ({ value, label: t(`kinds.${value}`) }))}
      />
      <FormField
        control={control}
        description={isCompany ? t('legalNameCompany') : t('legalNamePerson')}
        kind="name"
        label={t('legalName')}
        name="legalName"
      />
      <FormField
        control={control}
        description={t('panDescription')}
        kind="count"
        label={t('pan')}
        name="panNumber"
      />
      {isCompany && (
        <FormField
          control={control}
          kind="reference"
          label={t('registrationNumber')}
          name="registrationNumber"
        />
      )}
      <FormField control={control} kind="note" label={t('address')} name="address" />
      <FormField control={control} kind="phone" label={t('phone')} name="phone" />
    </FormGroup>
  );
}

/** Where Mela pays them; the number already saved named by its last four, never filled in. */
function BankFields({ control, last4 }: FieldsProps & { last4: string }) {
  const t = useTranslations('payoutCheck');

  return (
    <FormGroup title={t('whereWePay')}>
      <FormField control={control} kind="organisation" label={t('bankName')} name="bankName" />
      <FormField control={control} kind="itemName" label={t('bankBranch')} name="bankBranch" />
      <FormField
        control={control}
        description={t('accountNameDescription')}
        kind="name"
        label={t('accountName')}
        name="accountName"
      />
      <FormField
        control={control}
        description={last4 ? t('accountNumberSaved', { last4 }) : t('accountNumberDescription')}
        kind="count"
        label={t('accountNumber')}
        name="accountNumber"
      />
    </FormGroup>
  );
}

export type CheckFormProps = {
  check: OrganizerCheck;
  /** The details as stored, or why not. */
  onSave: (input: SaveOrganizerCheck) => Promise<{ saved: OrganizerCheck } | { problem: string }>;
};

/** The owner's half of the check (decision 1027, as 464): who they are, and where Mela pays them. */
export function CheckForm({ check, onSave }: CheckFormProps) {
  const t = useTranslations('payoutCheck');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<CheckValues>({
    resolver: RESOLVER,
    defaultValues: checkValues(check),
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async (values) => {
    setProblem(null);

    const answer = await onSave(toInput(values));

    if ('saved' in answer) {
      reset(checkValues(answer.saved));
    } else {
      setProblem(answer.problem);
    }
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <WhoFields control={control} />
      <BankFields control={control} last4={check.accountNumberLast4} />
      <Button
        isDisabled={formState.isSubmitting || !formState.isDirty}
        onPress={() => {
          void submit();
        }}
        variant="secondary"
      >
        {t('save')}
      </Button>
    </View>
  );
}
