import { ticketPlaces } from '@mela/buyer-core';
import type { CheckoutView } from '@mela/contracts';
import { Text } from '@mela/native/text';
import type { RefObject } from 'react';
import type { Control } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useTranslations } from 'use-intl';

import { measure, type AnchorTops } from './anchors';
import { AddressFields, AgeConfirm, AttendeeFields } from './checkout-extras';
import { BuyerFields, QuestionFields, SmsFields } from './checkout-fields';
import type { CheckoutForm, PlaceLabel } from './checkout-form';
import { EventLine, OrderSummary, PayBar } from './checkout-parts';

export type CheckoutScreenProps = {
  checkout: CheckoutView;
  control: Control<CheckoutForm>;
  labelOf: PlaceLabel;
  problem: string | null;
  isPaying: boolean;
  isProved: boolean;
  isEmailOptional: boolean;
  onPay: () => void;
  onApplyPromo: (code: string) => Promise<string | null>;
  onRemovePromo: () => void;
  onSendCode: () => Promise<string | null>;
  onVerifyCode: () => Promise<string | null>;
  /** The page's scroll view, and where each of its parts sits, for Pay to show the first problem. */
  scrollRef: RefObject<ScrollViewInstance | null>;
  tops: AnchorTops;
};

/**
 * Checkout on one page (doc 23's B4, decision 1039), the fewest steps a buyer can take: what
 * they're buying and what it costs, all-in, then who they are and where the tickets go, then only
 * what this order needs (its questions, names on tickets, an invoice address, the age limit), and
 * Pay at the foot. Stripe's sheet takes the card or the wallet; Mela never sees either.
 */
export function CheckoutScreen({
  checkout,
  control,
  labelOf,
  problem,
  isPaying,
  isProved,
  isEmailOptional,
  onPay,
  onApplyPromo,
  onRemovePromo,
  onSendCode,
  onVerifyCode,
  scrollRef,
  tops,
}: CheckoutScreenProps) {
  const t = useTranslations('checkout');

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <ScrollView
        contentContainerClassName="gap-7 px-5 pb-8 pt-4"
        ref={scrollRef}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <EventLine checkout={checkout} />
        <OrderSummary
          checkout={checkout}
          onApplyPromo={onApplyPromo}
          onRemovePromo={onRemovePromo}
        />
        <View onLayout={measure(tops, 'buyer')}>
          <BuyerFields control={control} isEmailOptional={isEmailOptional} />
        </View>
        <View onLayout={measure(tops, 'sms')}>
          <SmsFields
            checkout={checkout}
            control={control}
            isProved={isProved}
            onSend={onSendCode}
            onVerify={onVerifyCode}
          />
        </View>
        <View onLayout={measure(tops, 'questions')}>
          <QuestionFields checkout={checkout} control={control} />
        </View>
        <View onLayout={measure(tops, 'attendees')}>
          <AttendeeFields control={control} places={ticketPlaces(checkout, labelOf)} />
        </View>
        <View onLayout={measure(tops, 'address')}>
          <AddressFields control={control} />
        </View>
        {checkout.minimumAge !== null && (
          <View onLayout={measure(tops, 'age')}>
            <AgeConfirm age={checkout.minimumAge} control={control} />
          </View>
        )}
        <View className="gap-1">
          <Text className="text-xs leading-5 text-muted">{t('terms')}</Text>
        </View>
      </ScrollView>
      <PayBar checkout={checkout} isPaying={isPaying} onPay={onPay} problem={problem} />
    </KeyboardAvoidingView>
  );
}
