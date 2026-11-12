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
import { checkoutSchema, type CheckoutDetails, type CheckoutView } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Announce } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useWatch, type Control } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';

import { asStored } from './details-contact';

type SmsOffer = NonNullable<CheckoutView['sms']>;

type SmsChoiceProps = {
  control: Control<CheckoutDetails>;
  /** What SMS costs for the number as it stands, at home or abroad (decision 453). */
  fee: string;
  onChange: () => void;
};

/** The buyer's choice of SMS, with what it adds to the order. */
function SmsChoice({ control, fee, onChange }: SmsChoiceProps) {
  const t = useTranslations('checkout.sms');

  return (
    <Controller
      control={control}
      name="phoneChannel"
      render={({ field, fieldState }) => (
        <Checkbox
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
            <Label>{t('choose', { fee })}</Label>
          </Checkbox.Content>
          <Description>{t('chooseHint', { fee })}</Description>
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

type ProveNumberProps = {
  /** The number as the API would store it, or null while the field is empty. */
  number: string | null;
  sentTo: string | null;
  code: string;
  error: string | null;
  isBusy: boolean;
  onCodeChange: (code: string) => void;
  onSend: () => void;
  onConfirm: () => void;
};

/** Asking for a code, and typing it in once it has been sent to the number on screen. */
function ProveNumber({
  number,
  sentTo,
  code,
  error,
  isBusy,
  onCodeChange,
  onSend,
  onConfirm,
}: ProveNumberProps) {
  const t = useTranslations('checkout.sms');
  const isSent = number !== null && sentTo === number;

  return (
    <div className="flex flex-col gap-3">
      <Announce message={sentTo ? t('sent', { phone: sentTo }) : ''} />
      {isSent && (
        <CodeEntry
          code={code}
          error={error}
          isBusy={isBusy}
          sentTo={sentTo}
          onChange={onCodeChange}
          onConfirm={onConfirm}
        />
      )}
      <Button
        className="self-start"
        isPending={isBusy && !isSent}
        size="sm"
        variant={isSent ? 'ghost' : 'secondary'}
        onPress={onSend}
      >
        {isSent ? t('sendAgain') : t('sendCode')}
      </Button>
      {error && !isSent && (
        <Paragraph size="sm" className="text-danger" role="alert">
          {error}
        </Paragraph>
      )}
    </div>
  );
}

export type SmsTicketsFieldProps = {
  checkout: CheckoutView;
  sms: SmsOffer;
  token: string;
  control: Control<CheckoutDetails>;
  /** The number the buyer has proved, as the API keeps it, or null. */
  provedNumber: string | null;
  onProved: (checkout: CheckoutView) => void;
};

/**
 * Tickets by SMS, which the buyer pays for (decision 453), to a mobile proved by a texted code
 * first: a mistyped number would send someone else's tickets to a stranger. Each code is an SMS
 * Mela pays for until the order does, so the button asks for one only when the buyer means it.
 */
export function SmsTicketsField({
  checkout,
  sms,
  token,
  control,
  provedNumber,
  onProved,
}: SmsTicketsFieldProps) {
  const t = useTranslations('checkout.sms');
  const phone = useWatch({ control, name: 'phone' });
  const country = useWatch({ control, name: 'phoneCountry' }) ?? sms.homeCountry ?? 'NP';
  const phoneChannel = useWatch({ control, name: 'phoneChannel' });
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { call, error, setError, isBusy } = useCheckoutCall(t('unreachable'));
  const number = phone.trim() === '' ? null : asStored(phone, country);
  const fee = formatMoney(country === sms.homeCountry ? sms.feeAtHome : sms.feeAbroad);
  const request = { client: browserApi, path: { id: checkout.id } };
  const headers = { 'x-checkout-token': token };

  async function sendCode() {
    if (!number || !sms.countries.includes(country)) {
      setError(t('notTextable'));

      return;
    }

    const sent = await call(() =>
      checkoutsControllerRequestPhoneCode({
        ...request,
        headers,
        body: { phone, country, channel: 'SMS' },
      }),
    );

    if (sent) {
      setSentTo(number);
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
        fee={fee}
        onChange={() => {
          setError(null);
        }}
      />

      {phoneChannel === 'SMS' &&
        (number !== null && number === provedNumber ? (
          <Paragraph className="flex items-center gap-2 text-sm text-success">
            <CircleCheck aria-hidden />
            {t('proved', { fee })}
          </Paragraph>
        ) : (
          <ProveNumber
            code={code}
            error={error}
            isBusy={isBusy}
            number={number}
            sentTo={sentTo}
            onCodeChange={(value) => {
              setCode(value);
              setError(null);
            }}
            onConfirm={() => void confirm()}
            onSend={() => void sendCode()}
          />
        ))}
    </div>
  );
}
