'use client';

import { Tag, Xmark } from '@gravity-ui/icons';
import {
  Button,
  FieldError,
  Form,
  Input,
  Label,
  Paragraph,
  Spinner,
  TextField,
} from '@heroui/react';
import {
  attempt,
  checkoutsControllerApplyPromoCode,
  checkoutsControllerRemovePromoCode,
} from '@mela/api-client';
import { checkoutSchema, type CheckoutView } from '@mela/contracts';
import { Announce, IconButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type SyntheticEvent } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';

export type PromoFieldProps = {
  checkout: CheckoutView;
  token: string;
  onChange: (checkout: CheckoutView) => Promise<void>;
};

/** Beside the summary on every step, so a buyer never has to go back to use a code. */
export function PromoField({ checkout, token, onChange }: PromoFieldProps) {
  const t = useTranslations('checkout.promo');
  const problemText = useProblemText();
  const [isOpen, setIsOpen] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const request = { client: browserApi, path: { id: checkout.id } };
  const headers = { 'x-checkout-token': token };

  async function send(call: () => ReturnType<typeof checkoutsControllerRemovePromoCode>) {
    setError(null);
    setIsSending(true);

    const result = await attempt(call, t('unreachable'));

    if (result.ok) {
      setCode('');
      await onChange(checkoutSchema.parse(result.data));
    } else {
      setError(problemText(result));
    }

    setIsSending(false);
  }

  function apply(event: SyntheticEvent) {
    event.preventDefault();
    void send(() => checkoutsControllerApplyPromoCode({ ...request, headers, body: { code } }));
  }

  /*
   * A success is said out loud, as a failure is: the total changes elsewhere on the page and this
   * field is replaced by the chip, so nothing else tells anyone it worked. It is in all three
   * branches because a live region that arrives with its own words is often missed.
   */
  const applied = (
    <Announce message={checkout.promoCode ? t('applied', { code: checkout.promoCode }) : ''} />
  );

  if (checkout.promoCode) {
    return (
      <div className="flex flex-col gap-1">
        {applied}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-2 text-sm">
          <span className="flex min-w-0 items-center gap-2">
            <Tag aria-hidden className="size-4 shrink-0 text-muted" />
            <span className="truncate font-medium">{checkout.promoCode}</span>
          </span>
          <IconButton
            icon={Xmark}
            isPending={isSending}
            label={t('remove', { code: checkout.promoCode })}
            size="sm"
            variant="ghost"
            onPress={() => {
              void send(() => checkoutsControllerRemovePromoCode({ ...request, headers }));
            }}
          />
        </div>
        {error && (
          <Paragraph size="xs" className="text-danger">
            {error}
          </Paragraph>
        )}
      </div>
    );
  }

  if (!isOpen) {
    return (
      <>
        {applied}
        <Button
          className="self-start"
          size="sm"
          variant="tertiary"
          onPress={() => {
            setIsOpen(true);
          }}
        >
          <Tag aria-hidden />
          {t('add')}
        </Button>
      </>
    );
  }

  return (
    <>
      {applied}
      <Form method="post" onSubmit={apply}>
        <TextField
          fullWidth
          autoFocus
          isInvalid={error !== null}
          name="promoCode"
          validationBehavior="aria"
          value={code}
          onChange={(value) => {
            setCode(value);
            setError(null);
          }}
        >
          <Label>{t('label')}</Label>
          <div className="flex gap-2">
            <Input autoCapitalize="characters" autoComplete="off" className="min-w-0 flex-1" />
            <Button
              isDisabled={code.trim() === ''}
              isPending={isSending}
              type="submit"
              variant="secondary"
            >
              {({ isPending }) => (
                <>
                  {isPending && <Spinner color="current" size="sm" />}
                  {t('apply')}
                </>
              )}
            </Button>
          </div>
          <FieldError>{error}</FieldError>
        </TextField>
      </Form>
    </>
  );
}
