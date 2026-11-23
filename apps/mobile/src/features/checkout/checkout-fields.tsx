import { SMS_COUNTRY_CODES, SMS_DIAL_CODES, type CheckoutView } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { FormField } from '@mela/native/ui/form-field';
import { PhoneField } from '@mela/native/ui/phone-field';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button, Input, Switch, TextField } from 'heroui-native';
import { useState } from 'react';
import { useController, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { CheckoutForm } from './checkout-form';
import { OptionChoice } from './item-options';

export type FormProps = { control: Control<CheckoutForm> };

/** Who's buying: the names on the order, and the email the tickets and receipt go to. */
export function BuyerFields({
  control,
  isEmailOptional,
}: FormProps & { isEmailOptional: boolean }) {
  const t = useTranslations('checkout');

  return (
    <Section title={t('yourDetails')}>
      <View className="gap-4">
        <View className="flex-row gap-3">
          <View className="flex-1">
            <FormField control={control} kind="givenName" label={t('firstName')} name="firstName" />
          </View>
          <View className="flex-1">
            <FormField control={control} kind="surname" label={t('lastName')} name="lastName" />
          </View>
        </View>
        <FormField
          control={control}
          description={isEmailOptional ? t('emailOptional') : t('emailHint')}
          kind="email"
          label={t('email')}
          name="email"
        />
      </View>
    </Section>
  );
}

type SmsProps = FormProps & {
  checkout: CheckoutView;
  isProved: boolean;
  onSend: () => Promise<string | null>;
  onVerify: () => Promise<string | null>;
};

/**
 * Tickets by SMS too (decision 453), for a phone without email, which many in Nepal are: the
 * fee named before it's chosen, then the number proved with a texted code, as the storefront does.
 */
export function SmsFields({ control, checkout, isProved, onSend, onVerify }: SmsProps) {
  const t = useTranslations('checkout');
  const names = useTranslations('countries');
  const wants = useController({ control, name: 'wantsSms' });
  const country = useController({ control, name: 'phoneCountry' });
  const [isSent, setIsSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const sms = checkout.sms;

  if (sms === null) {
    return (
      <FormField
        control={control}
        description={t('phoneHint')}
        kind="phone"
        label={t('phone')}
        name="phone"
      />
    );
  }

  const fee = country.field.value === sms.homeCountry ? sms.feeAtHome : sms.feeAbroad;
  const run = async (call: () => Promise<string | null>, after?: () => void) => {
    setIsBusy(true);
    setProblem(null);

    const refused = await call();

    setIsBusy(false);
    setProblem(refused);

    if (refused === null) {
      after?.();
    }
  };

  return (
    <View className="gap-4">
      <PhoneField
        control={control}
        countries={sms.countries
          .filter((code) => SMS_COUNTRY_CODES.includes(code))
          .map((value) => ({
            value,
            label: names(value),
            dial: SMS_DIAL_CODES[value],
          }))}
        countryName="phoneCountry"
        description={t('phoneHint')}
        label={t('phone')}
        name="phone"
      />
      <ListCard look="inset">
        <ListRow
          trailing={
            <Switch
              accessibilityLabel={t('smsTickets')}
              isSelected={wants.field.value}
              onSelectedChange={(isOn) => {
                wants.field.onChange(isOn);
              }}
            />
          }
          subtitle={
            wants.fieldState.error === undefined
              ? t('smsFee', { fee: formatMoney(fee) })
              : t('errors.smsFirst')
          }
          subtitleTone={wants.fieldState.error === undefined ? 'muted' : 'danger'}
          title={t('smsTickets')}
        />
      </ListCard>
      {wants.field.value && !isProved && (
        <View className="gap-3">
          {isSent ? (
            <CodeEntry
              control={control}
              isBusy={isBusy}
              onVerify={() => {
                void run(onVerify);
              }}
            />
          ) : (
            <Button
              isDisabled={isBusy}
              onPress={() => {
                void run(onSend, () => {
                  setIsSent(true);
                });
              }}
              variant="secondary"
            >
              {t('sendCode')}
            </Button>
          )}
          {problem !== null && <Text className="text-sm text-danger">{problem}</Text>}
        </View>
      )}
      {wants.field.value && isProved && (
        <Text className="text-sm font-medium text-success">{t('phoneProved')}</Text>
      )}
    </View>
  );
}

type CodeEntryProps = FormProps & { isBusy: boolean; onVerify: () => void };

/** The six digits the buyer was texted, filled from the message where the phone can. */
function CodeEntry({ control, isBusy, onVerify }: CodeEntryProps) {
  const t = useTranslations('checkout');
  const code = useController({ control, name: 'smsCode' });

  return (
    <View className="flex-row items-start gap-2">
      <View className="flex-1">
        <TextField>
          <Input
            accessibilityLabel={t('code')}
            autoComplete="one-time-code"
            keyboardType="number-pad"
            maxLength={6}
            onChangeText={code.field.onChange}
            placeholder={t('code')}
            textContentType="oneTimeCode"
            value={code.field.value}
          />
        </TextField>
      </View>
      <Button
        isDisabled={isBusy || !/^\d{6}$/.test(code.field.value)}
        onPress={onVerify}
        variant="secondary"
      >
        {t('check')}
      </Button>
    </View>
  );
}

type QuestionsProps = FormProps & { checkout: CheckoutView };

/** One question's answer as the form holds it. */
type Answer = CheckoutForm['answers'][string];

/** What the organiser asks once of the whole order, each choice in view. */
export function QuestionFields({ control, checkout }: QuestionsProps) {
  const t = useTranslations('checkout');
  const answers = useController({ control, name: 'answers' });

  if (checkout.questions.length === 0) {
    return null;
  }

  return (
    <Section title={t('questions')}>
      <View className="gap-5">
        {checkout.questions.map((question) => {
          const answer = answers.field.value[question.id] ?? { choiceIds: [], text: '' };
          const set = (next: Answer) => {
            answers.field.onChange({ ...answers.field.value, [question.id]: next });
          };

          return (
            <View className="gap-2" key={question.id}>
              <Text className="text-base font-medium text-foreground">
                {question.name}
                {!question.isRequired && <Text className="text-muted"> · {t('optional')}</Text>}
              </Text>
              {question.description !== '' && (
                <Text className="text-sm text-muted">{question.description}</Text>
              )}
              {question.type === 'TEXT' ? (
                <TextField>
                  <Input
                    accessibilityLabel={question.name}
                    onChangeText={(text) => {
                      set({ ...answer, text });
                    }}
                    value={answer.text}
                  />
                </TextField>
              ) : (
                <OptionChoice
                  answer={answer}
                  isInvalid={false}
                  onAnswer={set}
                  option={{
                    ...question,
                    choices: question.choices.map((choice) => ({
                      ...choice,
                      isAvailable: true,
                      priceChange: { amountMinor: 0, currency: checkout.total.currency },
                    })),
                  }}
                />
              )}
            </View>
          );
        })}
      </View>
    </Section>
  );
}
