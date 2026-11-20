'use client';

import { Button, FieldError, Form, Input, Label, TextField } from '@heroui/react';
import {
  GIFT_METHODS,
  GIFT_NOTE_MAX_LENGTH,
  GIVER_MAX_LENGTH,
  type GiftMethod,
} from '@mela/contracts';
import { Segmented } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useRef, useState, type ReactNode, type RefObject } from 'react';

import { isComplete, rupeesTyped, type GiftFields } from '../../lib/gift-table';

export type GiftFormProps = {
  /** An entry being corrected; empty for a new one. */
  initial?: GiftFields;
  submitLabel: string;
  /** "Who gave it" by default; "Which household" for a gift the family gave. */
  giverLabel?: string;
  /** Resolves once the gift is kept; the form then empties for the next household. */
  onSubmit: (fields: GiftFields) => Promise<void>;
  onCancel?: () => void;
  /** Anything to say beside the button, such as where the gift was kept. */
  children?: ReactNode;
};

const typedAmount = (amountMinor: number | null | undefined) =>
  amountMinor === null || amountMinor === undefined ? '' : String(amountMinor / 100);

/** What is typed, and the gift it makes. */
function useGiftFields(initial: GiftFields | undefined) {
  const [giver, setGiver] = useState(initial?.giver ?? '');
  const [amount, setAmount] = useState(typedAmount(initial?.amountMinor));
  const [method, setMethod] = useState<GiftMethod>(initial?.method ?? 'CASH');
  const [note, setNote] = useState(initial?.note ?? '');
  const fields: GiftFields = {
    giver: giver.trim(),
    method,
    amountMinor: method === 'GOODS' ? null : rupeesTyped(amount),
    note: note.trim() === '' ? null : note.trim(),
  };

  return {
    typed: { giver, amount, method, note },
    set: { giver: setGiver, amount: setAmount, method: setMethod, note: setNote },
    fields,
    /** Empty for the next household, keeping how they gave: envelopes come in runs. */
    clear: () => {
      setGiver('');
      setAmount('');
      setNote('');
    },
  };
}

type Typed = ReturnType<typeof useGiftFields>;

type FieldsProps = {
  gift: Typed;
  isChecked: boolean;
  giverLabel: string | undefined;
  giverRef: RefObject<HTMLInputElement | null>;
};

function GiftFieldset({ gift, isChecked, giverLabel, giverRef }: FieldsProps) {
  const t = useTranslations('gifts.form');
  const { typed, set, fields } = gift;
  const isGoods = typed.method === 'GOODS';

  return (
    <>
      <TextField
        isInvalid={isChecked && fields.giver === ''}
        isRequired
        maxLength={GIVER_MAX_LENGTH}
        value={typed.giver}
        onChange={set.giver}
      >
        <Label>{giverLabel ?? t('giver')}</Label>
        <Input ref={giverRef} autoComplete="off" placeholder={t('giverHint')} />
        <FieldError>{t('giverError')}</FieldError>
      </TextField>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">{t('method')}</span>
        <Segmented
          label={t('method')}
          options={GIFT_METHODS.map((id) => ({ id, label: t(`methods.${id}`) }))}
          size="md"
          value={typed.method}
          onChange={(id) => {
            set.method(id as GiftMethod);
          }}
        />
      </div>
      {!isGoods && (
        <TextField
          isInvalid={isChecked && fields.amountMinor === null}
          isRequired
          value={typed.amount}
          onChange={set.amount}
        >
          <Label>{t('amount')}</Label>
          <Input autoComplete="off" inputMode="numeric" placeholder="5001" />
          <FieldError>{t('amountError')}</FieldError>
        </TextField>
      )}
      <TextField
        isInvalid={isChecked && isGoods && fields.note === null}
        isRequired={isGoods}
        maxLength={GIFT_NOTE_MAX_LENGTH}
        value={typed.note}
        onChange={set.note}
      >
        <Label>{isGoods ? t('goodsNote') : t('note')}</Label>
        <Input autoComplete="off" placeholder={isGoods ? t('goodsHint') : ''} />
        <FieldError>{t('goodsError')}</FieldError>
      </TextField>
    </>
  );
}

/**
 * One gift, as fast as an envelope is opened (P2d): who gave, how much, cash or QR or a gift in
 * kind, and a note. Amounts are whole rupees, in either script. After a save the form empties
 * and goes back to the household's name, keeping the method, since envelopes come in runs.
 */
export function GiftForm({
  initial,
  submitLabel,
  giverLabel,
  onSubmit,
  onCancel,
  children,
}: GiftFormProps) {
  const t = useTranslations('gifts.form');
  const giverRef = useRef<HTMLInputElement>(null);
  const gift = useGiftFields(initial);
  const [isChecked, setChecked] = useState(false);
  const [isPending, setPending] = useState(false);

  async function submit() {
    setChecked(true);

    if (!isComplete(gift.fields)) {
      return;
    }

    setPending(true);
    await onSubmit(gift.fields);
    setPending(false);
    setChecked(false);

    if (!initial) {
      gift.clear();
      giverRef.current?.focus();
    }
  }

  return (
    <Form
      aria-label={submitLabel}
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <GiftFieldset gift={gift} giverLabel={giverLabel} giverRef={giverRef} isChecked={isChecked} />
      <div className="flex flex-wrap items-center gap-2">
        <Button className="grow sm:grow-0" isPending={isPending} type="submit">
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="tertiary" onPress={onCancel}>
            {t('cancel')}
          </Button>
        )}
        {children}
      </div>
    </Form>
  );
}
