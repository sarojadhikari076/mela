import { zodResolver } from '@hookform/resolvers/zod';
import {
  MAX_PAYERS,
  PAYER_MAX_LENGTH,
  shareBpOf,
  sharesMakeWhole,
  type BookingTerms,
  type ScheduleInput,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { formatAmount, parseAmount } from '@mela/pricing';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useFieldArray, useForm, type Control, type UseFieldArrayReturn } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

type MoneyWords = ReturnType<typeof useTranslations<'money'>>;

/** The dashboard's rules for a schedule (decision 722), in the account's words. */
const scheduleFormSchema = (t: MoneyWords) =>
  z.object({
    total: z.string().refine((value) => (parseAmount(value) ?? 0) > 0, t('schedule.totalRequired')),
    payers: z
      .array(
        z.object({
          name: z.string().trim().min(1, t('record.payerRequired')).max(PAYER_MAX_LENGTH),
          share: z
            .string()
            .regex(/^\d{1,3}(\.\d{1,2})?$/, t('schedule.sharesMustAdd'))
            .refine((share) => shareBpOf(share) > 0, t('schedule.sharesMustAdd')),
        }),
      )
      .min(1)
      .max(MAX_PAYERS)
      .refine(
        (payers) => sharesMakeWhole(payers.map(({ share }) => share)),
        t('schedule.sharesMustAdd'),
      ),
  });

type ScheduleValues = z.infer<ReturnType<typeof scheduleFormSchema>>;

type ScheduleFormProps = {
  terms: Pick<BookingTerms, 'advanceBp' | 'balanceDueDays'>;
  /** The accepted quote's total, which the schedule keeps (P1e), or null before one. */
  quotedTotalMinor: number | null;
  totalMinor: number | null;
  /** The payers agreed before, or none yet: then the family pays it all. */
  payers: { name: string; shareBp: number }[];
  familyName: string;
  onSend: (body: ScheduleInput) => Promise<string | null>;
};

/**
 * The payment schedule a family agrees (decision 722; decision 998): the all-in total, and who
 * among them pays what share. The advance and the balance's day come from the venue's terms.
 */
export function ScheduleForm({
  terms,
  quotedTotalMinor,
  totalMinor,
  payers,
  familyName,
  onSend,
}: ScheduleFormProps) {
  const t = useTranslations('money');
  const slot = useTranslations('slot');
  const schema = useMemo(() => scheduleFormSchema(t), [t]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      total: formatAmount(quotedTotalMinor ?? totalMinor ?? 0),
      payers:
        payers.length > 0
          ? payers.map(({ name, shareBp }) => ({ name, share: String(shareBp / 100) }))
          : [{ name: familyName, share: '100' }],
    },
  });
  useDiscardGuard(formState);
  const rows = useFieldArray({ control, name: 'payers' });
  const sharesProblem = formState.errors.payers?.root?.message ?? formState.errors.payers?.message;
  const submit = handleSubmit(async ({ total, payers: chosen }: ScheduleValues) => {
    setProblem(null);
    setProblem(
      await onSend({
        totalMinor: parseAmount(total) ?? 0,
        between: [],
        payers: chosen.map(({ name, share }) => ({ name: name.trim(), shareBp: shareBpOf(share) })),
      }),
    );
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        control={control}
        description={quotedTotalMinor === null ? undefined : t('schedule.quoted')}
        isDisabled={quotedTotalMinor !== null}
        kind="amount"
        label={t('schedule.total')}
        name="total"
      />
      <View className="flex-row gap-2 px-1">
        <View className="h-5 justify-center">
          <Icon name="info" size={15} tone="muted" />
        </View>
        <Text className="flex-1 text-sm text-muted">
          {t('schedule.terms', { advance: terms.advanceBp / 100, days: terms.balanceDueDays })}
        </Text>
      </View>
      <PayerRows control={control} problem={sharesProblem} rows={rows} />
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
      >
        {formState.isSubmitting ? slot('sending') : t('schedule.add')}
      </Button>
    </View>
  );
}

type PayerRowsProps = {
  control: Control<ScheduleValues>;
  rows: UseFieldArrayReturn<ScheduleValues, 'payers'>;
  problem: string | undefined;
};

/** The family's payers and their shares, a row each, adding up to the whole. */
function PayerRows({ control, rows, problem }: PayerRowsProps) {
  const t = useTranslations('money');
  const sharesProblem = problem;

  return (
    <>
      <Text accessibilityRole="header" className="text-base font-semibold text-foreground">
        {t('schedule.payers')}
      </Text>
      {rows.fields.map((row, index) => (
        <View key={row.id} className="flex-row items-end gap-3">
          <View className="flex-1">
            <FormField
              control={control}
              kind="familyName"
              label={t('schedule.payerName')}
              name={`payers.${index}.name`}
            />
          </View>
          <View className="w-24">
            <FormField
              control={control}
              kind="share"
              label={t('schedule.share')}
              name={`payers.${index}.share`}
            />
          </View>
          {rows.fields.length > 1 && (
            <Button
              accessibilityLabel={t('schedule.removePayer', { name: row.name })}
              className="mb-1"
              isIconOnly
              onPress={() => {
                rows.remove(index);
              }}
              size="sm"
              variant="ghost"
            >
              <Icon name="close" size={16} tone="default-foreground" />
            </Button>
          )}
        </View>
      ))}
      {sharesProblem !== undefined && <Text className="text-sm text-danger">{sharesProblem}</Text>}
      {rows.fields.length < MAX_PAYERS && (
        <Button
          className="self-start"
          onPress={() => {
            rows.append({ name: '', share: '' });
          }}
          size="sm"
          variant="secondary"
        >
          <Icon name="addPerson" size={16} tone="accent-soft-foreground" />
          <Button.Label>{t('schedule.addPayer')}</Button.Label>
        </Button>
      )}
    </>
  );
}
