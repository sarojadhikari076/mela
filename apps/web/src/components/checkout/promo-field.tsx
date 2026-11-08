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
import { Announce } from '@mela/ui';
import { useState, type SyntheticEvent } from 'react';

import { browserApi } from '../../lib/browser-api';

const UNREACHABLE = "We couldn't reach the server. Try that again.";

export type PromoFieldProps = {
  checkout: CheckoutView;
  token: string;
  onChange: (checkout: CheckoutView) => Promise<void>;
};

/** Beside the summary on every step, so a buyer never has to go back to use a code. */
export function PromoField({ checkout, token, onChange }: PromoFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const request = { client: browserApi, path: { id: checkout.id } };
  const headers = { 'x-checkout-token': token };

  async function send(call: () => ReturnType<typeof checkoutsControllerRemovePromoCode>) {
    setError(null);
    setIsSending(true);

    const result = await attempt(call, UNREACHABLE);

    if (result.ok) {
      setCode('');
      await onChange(checkoutSchema.parse(result.data));
    } else {
      setError(result.message);
    }

    setIsSending(false);
  }

  function apply(event: SyntheticEvent) {
    event.preventDefault();
    void send(() => checkoutsControllerApplyPromoCode({ ...request, headers, body: { code } }));
  }

  /*
   * A failure is said out loud and a success wasn't: the total changes elsewhere on the page and
   * this field is replaced by the chip, so nothing told anyone it had worked. It is in all three
   * branches because a live region that arrives with its own words is often missed.
   */
  const applied = (
    <Announce message={checkout.promoCode ? `Promo code ${checkout.promoCode} applied.` : ''} />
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
          <Button
            isIconOnly
            aria-label={`Remove ${checkout.promoCode}`}
            isPending={isSending}
            size="sm"
            variant="ghost"
            onPress={() => {
              void send(() => checkoutsControllerRemovePromoCode({ ...request, headers }));
            }}
          >
            {({ isPending }) =>
              isPending ? <Spinner color="current" size="sm" /> : <Xmark aria-hidden />
            }
          </Button>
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
          variant="ghost"
          onPress={() => {
            setIsOpen(true);
          }}
        >
          <Tag aria-hidden />
          Add a promo code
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
          <Label>Promo code</Label>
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
                  Apply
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
