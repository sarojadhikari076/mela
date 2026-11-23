import { isComplete, rupeesTyped, type GiftFields } from '@mela/buyer-core';
import {
  GIFT_METHODS,
  GIFT_NOTE_MAX_LENGTH,
  GIVER_MAX_LENGTH,
  type GiftMethod,
} from '@mela/contracts';
import { FormField } from '@mela/native/ui/form-field';
import { Segment } from '@mela/native/ui/segment';
import { Button } from 'heroui-native';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

type GiftValues = { giver: string; amount: string; note: string };

export type GiftFormProps = {
  /** An entry being changed or corrected; none for a new one. */
  initial?: GiftFields;
  submitLabel: string;
  /** "Who gave it" by default; "Which household" for a gift the family gave. */
  giverLabel?: string;
  /** Keeps the gift; the form then empties for the next household, unless it was a change. */
  onSubmit: (fields: GiftFields) => Promise<void>;
  onCancel?: () => void;
  /** Between the fields and the button, such as the day a given gift was given. */
  children?: ReactNode;
  /** On a card, the fields take the contrasting fill. */
  isOnCard?: boolean;
};

/** The field a gift that isn't complete lacks first: who gave it, then what it was. */
const missingOf = ({ giver, method }: GiftFields): keyof GiftValues => {
  if (giver === '') {
    return 'giver';
  }

  return method === 'GOODS' ? 'note' : 'amount';
};

const MISSING_WORDS = { giver: 'giverError', note: 'goodsError', amount: 'amountError' } as const;

const EMPTY: GiftValues = { giver: '', amount: '', note: '' };

/** What the fields start with: an entry's own words and amount, or nothing for a new gift. */
const valuesOf = (initial: GiftFields | undefined): GiftValues =>
  initial === undefined
    ? EMPTY
    : {
        giver: initial.giver,
        amount: initial.amountMinor === null ? '' : String(initial.amountMinor / 100),
        note: initial.note ?? '',
      };

/** The gift the fields make: trimmed, an amount only for cash and QR, a blank note none. */
const giftOf = ({ giver, amount, note }: GiftValues, method: GiftMethod): GiftFields => ({
  giver: giver.trim().slice(0, GIVER_MAX_LENGTH),
  method,
  amountMinor: method === 'GOODS' ? null : rupeesTyped(amount),
  note: note.trim() === '' ? null : note.trim().slice(0, GIFT_NOTE_MAX_LENGTH),
});

/**
 * One gift, as fast as an envelope is opened (doc 22's P2d): who gave, cash or QR or a gift in
 * kind, how much in whole rupees typed in either script, and a note. After a save the form empties
 * and goes back to who gave, keeping how they gave, since envelopes come in runs.
 */
export function GiftForm({
  initial,
  submitLabel,
  giverLabel,
  onSubmit,
  onCancel,
  children,
  isOnCard = false,
}: GiftFormProps) {
  const t = useTranslations('gifts.form');
  const [method, setMethod] = useState<GiftMethod>(initial?.method ?? 'CASH');
  const [formKey, setFormKey] = useState(0);
  const { control, handleSubmit, setError, reset, formState } = useForm<GiftValues>({
    defaultValues: valuesOf(initial),
  });
  const isGoods = method === 'GOODS';

  const save = handleSubmit(async (values) => {
    const fields = giftOf(values, method);

    if (!isComplete(fields)) {
      const missing = missingOf(fields);

      setError(missing, { message: t(MISSING_WORDS[missing]) });

      return;
    }

    await onSubmit(fields);

    if (initial === undefined) {
      reset(EMPTY);
      // A fresh field set takes the focus back to who gave, for the next envelope.
      setFormKey((count) => count + 1);
    }
  });

  return (
    <View className="gap-4">
      <FormField
        key={`giver-${String(formKey)}`}
        autoFocus={formKey > 0}
        control={control}
        isOnCard={isOnCard}
        kind="name"
        label={giverLabel ?? t('giver')}
        name="giver"
        placeholder={t('giverHint')}
      />
      <Segment
        label={t('method')}
        onChange={setMethod}
        options={GIFT_METHODS.map((value) => ({ value, label: t(`methods.${value}`) }))}
        value={method}
      />
      {!isGoods && (
        <FormField
          control={control}
          isOnCard={isOnCard}
          kind="count"
          label={t('amount')}
          name="amount"
          placeholder="5001"
        />
      )}
      <FormField
        control={control}
        isOnCard={isOnCard}
        kind="note"
        label={isGoods ? t('goodsNote') : t('note')}
        name="note"
        placeholder={isGoods ? t('goodsHint') : undefined}
      />
      {children}
      <View className="flex-row gap-2">
        <Button
          className="flex-1"
          isDisabled={formState.isSubmitting}
          onPress={() => void save()}
          size="lg"
        >
          {submitLabel}
        </Button>
        {onCancel && (
          <Button onPress={onCancel} size="lg" variant="ghost">
            {t('cancel')}
          </Button>
        )}
      </View>
    </View>
  );
}
