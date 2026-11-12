'use client';

import { CircleCheck } from '@gravity-ui/icons';
import {
  Button,
  Checkbox,
  Description,
  FieldError,
  Input,
  Label,
  Paragraph,
  Spinner,
  TextField,
} from '@heroui/react';
import {
  attempt,
  checkoutsControllerRequestPhoneCode,
  checkoutsControllerVerifyPhoneCode,
} from '@mela/api-client';
import {
  checkoutSchema,
  toNepaliMobile,
  type CheckoutDetails,
  type CheckoutView,
} from '@mela/contracts';
import { Announce } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useWatch, type Control } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';

type SmsChoiceProps = {
  control: Control<CheckoutDetails>;
  isRequired: boolean;
  onChange: () => void;
};

/** The buyer's choice of SMS, which can't be unticked when the organiser sends nothing else. */
function SmsChoice({ control, isRequired, onChange }: SmsChoiceProps) {
  const t = useTranslations('checkout.sms');

  return (
    <Controller
      control={control}
      name="phoneChannel"
      render={({ field, fieldState }) => (
        <Checkbox
          isDisabled={isRequired}
          isInvalid={fieldState.invalid}
          isSelected={field.value === 'SMS'}
          validationBehavior="aria"
          onChange={(isSelected) => {
            field.onChange(isSelected ? 'SMS' : null);
            onChange();
          }}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label>{t('choose')}</Label>
          </Checkbox.Content>
          <Description>{isRequired ? t('onlyWay') : t('chooseHint')}</Description>
          <FieldError>{fieldState.error?.message}</FieldError>
        </Checkbox>
      )}
    />
  );
}

type CodeEntryProps = {
  code: string;
  error: string | null;
  isBusy: boolean;
  sentTo: string | null;
  onChange: (code: string) => void;
  onConfirm: () => void;
};

/** Six digits from the SMS, typed on a phone's number pad or filled in from the message. */
function CodeEntry({ code, error, isBusy, sentTo, onChange, onConfirm }: CodeEntryProps) {
  const t = useTranslations('checkout.sms');

  return (
    <TextField
      isInvalid={error !== null}
      name="phoneCode"
      validationBehavior="aria"
      value={code}
      onChange={onChange}
    >
      <Label>{t('codeLabel')}</Label>
      <div className="flex gap-2">
        <Input
          autoComplete="one-time-code"
          className="min-w-0 flex-1"
          inputMode="numeric"
          maxLength={6}
        />
        <Button
          isDisabled={!/^\d{6}$/.test(code.trim())}
          isPending={isBusy}
          variant="secondary"
          onPress={onConfirm}
        >
          {({ isPending }) => (
            <>
              {isPending && <Spinner color="current" size="sm" />}
              {t('confirm')}
            </>
          )}
        </Button>
      </div>
      <Description>{t('sent', { phone: sentTo ?? '' })}</Description>
      <FieldError>{error}</FieldError>
    </TextField>
  );
}

/** A call on the checkout that answers with it, with its failure said in the buyer's language. */
function useCheckoutCall(unreachable: string) {
  const problemText = useProblemText();
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function call(work: () => ReturnType<typeof checkoutsControllerVerifyPhoneCode>) {
    setError(null);
    setIsBusy(true);

    const result = await attempt(work, unreachable);

    setIsBusy(false);

    if (!result.ok) {
      setError(problemText(result));

      return null;
    }

    return checkoutSchema.parse(result.data);
  }

  return { call, error, setError, isBusy };
}

export type SmsTicketsFieldProps = {
  checkout: CheckoutView;
  token: string;
  control: Control<CheckoutDetails>;
  /** The number the buyer has proved, as the API keeps it, or null. */
  provedNumber: string | null;
  onProved: (checkout: CheckoutView) => void;
  /** The organiser turned email off, so SMS is the only way and can't be unticked. */
  isRequired: boolean;
};

/**
 * Tickets by SMS to a Nepali mobile, proved by a texted code first (decision 448): a mistyped
 * number would send someone else's tickets to a stranger. Each code is an SMS the organiser pays
 * for, so the button asks for one only when the buyer means it.
 */
export function SmsTicketsField({
  checkout,
  token,
  control,
  provedNumber,
  onProved,
  isRequired,
}: SmsTicketsFieldProps) {
  const t = useTranslations('checkout.sms');
  const phone = useWatch({ control, name: 'phone' });
  const phoneChannel = useWatch({ control, name: 'phoneChannel' });
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { call, error, setError, isBusy } = useCheckoutCall(t('unreachable'));
  const mobile = toNepaliMobile(phone.replace(/[\s().-]/g, ''));
  const isProved = mobile !== null && mobile === provedNumber;
  const request = { client: browserApi, path: { id: checkout.id } };
  const headers = { 'x-checkout-token': token };

  async function sendCode() {
    if (!mobile) {
      setError(t('notNepali'));

      return;
    }

    const sent = await call(() =>
      checkoutsControllerRequestPhoneCode({ ...request, headers, body: { phone, channel: 'SMS' } }),
    );

    if (sent) {
      setSentTo(mobile);
      setCode('');
    }
  }

  async function confirm() {
    const proved = await call(() =>
      checkoutsControllerVerifyPhoneCode({ ...request, headers, body: { code: code.trim() } }),
    );

    if (proved) {
      setSentTo(null);
      onProved(proved);
    }
  }

  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <SmsChoice
        control={control}
        isRequired={isRequired}
        onChange={() => {
          setError(null);
        }}
      />

      {phoneChannel === 'SMS' &&
        (isProved ? (
          <Paragraph className="flex items-center gap-2 text-sm text-success">
            <CircleCheck aria-hidden />
            {t('proved')}
          </Paragraph>
        ) : (
          <div className="flex flex-col gap-3">
            <Announce message={sentTo ? t('sent', { phone: sentTo }) : ''} />
            {sentTo === mobile && mobile !== null ? (
              <CodeEntry
                code={code}
                error={error}
                isBusy={isBusy}
                sentTo={sentTo}
                onChange={(value) => {
                  setCode(value);
                  setError(null);
                }}
                onConfirm={() => void confirm()}
              />
            ) : null}
            <Button
              className="self-start"
              isPending={isBusy && sentTo !== mobile}
              size="sm"
              variant={sentTo === mobile ? 'ghost' : 'secondary'}
              onPress={() => void sendCode()}
            >
              {sentTo === mobile ? t('sendAgain') : t('sendCode')}
            </Button>
            {error && sentTo !== mobile && (
              <Paragraph size="sm" className="text-danger" role="alert">
                {error}
              </Paragraph>
            )}
          </div>
        ))}
    </div>
  );
}
