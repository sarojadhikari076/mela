import type { CheckoutView } from '@mela/contracts';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, useWatch, type FieldPath, type UseFormReturn } from 'react-hook-form';
import type { ScrollViewInstance } from 'react-native';
import { useTranslations } from 'use-intl';

import { useCurrentSession } from '../../shared/session';

import { anchorOf, scrollToAnchor, type AnchorTops } from './anchors';
import {
  formFor,
  isProvedNumber,
  problemsOf,
  toDetails,
  type CheckoutForm,
  type PlaceLabel,
} from './checkout-form';
import { CheckoutScreen } from './checkout-screen';
import { useRefusalWords } from './refusal-words';
import type { useCheckout } from './use-checkout';

type Flow = ReturnType<typeof useCheckout>;

/**
 * The checkout's form, started from what the checkout holds, else the signed-in buyer's own name
 * and email, which may arrive after the form opens: they fill only what's still blank.
 */
function useCheckoutForm(checkout: CheckoutView) {
  const t = useTranslations('checkout');
  const { user } = useCurrentSession();
  const labelOf: PlaceLabel = useCallback((name, number) => t('ticketN', { name, number }), [t]);
  const form = useForm<CheckoutForm>({ defaultValues: formFor(checkout, user, labelOf) });
  const [phone, phoneCountry, wantsSms] = useWatch({
    control: form.control,
    name: ['phone', 'phoneCountry', 'wantsSms'],
  });
  const isProved = isProvedNumber({ phone, phoneCountry }, checkout);
  const { getValues, setValue, subscribe, clearErrors } = form;

  // A field's problem goes as soon as the buyer edits it, rather than waiting for Pay again.
  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ name }) => {
          if (isFormPath(name)) {
            clearErrors(name);
          }
        },
      }),
    [subscribe, clearErrors],
  );

  useEffect(() => {
    if (user === null) {
      return;
    }

    const fresh = formFor(checkout, user, labelOf);

    for (const field of ['firstName', 'lastName', 'email'] as const) {
      if (getValues(field) === '' && fresh[field] !== '') {
        setValue(field, fresh[field]);
      }
    }
  }, [user, checkout, labelOf, getValues, setValue]);

  return { form, labelOf, isProved, isEmailOptional: wantsSms && isProved };
}

/** React Hook Form only ever names its own fields' paths to a subscriber. */
function isFormPath(name: string | undefined): name is FieldPath<CheckoutForm> {
  return name !== undefined && name !== '';
}

type PayArgs = {
  /** Where Pay takes the buyer to the first problem. */
  toProblem: (field: Parameters<typeof anchorOf>[0]) => void;
  flow: Flow;
  form: UseFormReturn<CheckoutForm>;
  checkout: CheckoutView;
  labelOf: PlaceLabel;
  organiserName: string;
};

/**
 * Pay, checked first (decision 1039): anything the API would refuse is said against its own
 * field, with one line at the foot to look up, and nothing is sent until it's put right.
 */
function usePay({ toProblem, flow, form, checkout, labelOf, organiserName }: PayArgs) {
  const t = useTranslations('checkout');
  const [problem, setProblem] = useState<string | null>(null);

  return {
    problem: problem ?? flow.problem,
    pay: () => {
      const details = toDetails(form.getValues(), checkout, labelOf);
      const problems = problemsOf(details, checkout);

      form.clearErrors();
      setProblem(null);
      flow.clearProblem();

      if (problems.length > 0) {
        for (const { field, key } of problems) {
          form.setError(field, { message: t(`errors.${key}`) });
        }

        // To the first, with its keyboard up where it's a field to type in.
        const [first] = problems;

        if (first !== undefined) {
          toProblem(first.field);
          form.setFocus(first.field, { shouldSelect: false });
        }

        setProblem(t('fixFields'));
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }

      void flow.pay(details, organiserName);
    },
  };
}

type OpenProps = { flow: Flow; checkout: CheckoutView; organiserName: string };

/** An open checkout: its form, its promo code, the SMS number's code, and Pay. */
export function OpenCheckout({ flow, checkout, organiserName }: OpenProps) {
  const refusalWords = useRefusalWords();
  const { form, labelOf, isProved, isEmailOptional } = useCheckoutForm(checkout);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [tops] = useState<AnchorTops>(() => new Map());
  const payment = usePay({
    toProblem: (field) => {
      scrollToAnchor(scrollRef, tops, anchorOf(field));
    },
    flow,
    form,
    checkout,
    labelOf,
    organiserName,
  });
  /** Shows the checkout a call returned, or says why there isn't one. */
  const shown = (outcome: Awaited<ReturnType<Flow['calls']['applyPromo']>>) => {
    if (!outcome.ok) {
      return refusalWords(outcome.refusal);
    }

    flow.setCheckout(outcome.data);

    return null;
  };

  return (
    <CheckoutScreen
      checkout={checkout}
      control={form.control}
      isEmailOptional={isEmailOptional}
      isPaying={flow.isPaying}
      isProved={isProved}
      labelOf={labelOf}
      onApplyPromo={async (code) => {
        const refused = shown(await flow.calls.applyPromo(code));

        if (refused === null) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }

        return refused;
      }}
      onPay={payment.pay}
      onRemovePromo={() => {
        void flow.calls.removePromo().then(shown);
      }}
      onSendCode={async () => {
        const { phone, phoneCountry } = form.getValues();
        const sent = await flow.calls.requestPhoneCode(phone.trim(), phoneCountry);

        return sent.ok ? null : refusalWords(sent.refusal);
      }}
      onVerifyCode={async () =>
        shown(await flow.calls.verifyPhoneCode(form.getValues('smsCode').trim()))
      }
      problem={payment.problem}
      scrollRef={scrollRef}
      tops={tops}
    />
  );
}
