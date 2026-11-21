import { SMS_DIAL_CODES, type SmsCountry } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Accordion } from 'heroui-native';
import type { Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { ChoiceField, FormField } from '../../shared/form-parts';

import type { SaleValues } from './sale-values';

export type BuyerFieldsProps = {
  control: Control<SaleValues>;
  /** The countries Mela can text, or none, when no SMS is offered. */
  smsCountries: readonly SmsCountry[];
  /** What texting the tickets adds for the country chosen, or null with nothing chosen yet. */
  smsFee: string | null;
};

/**
 * Who bought, to email or text them their tickets (decision 458): folded away until wanted, as
 * most cash sales at a gate need none of it.
 */
export function BuyerFields({ control, smsCountries, smsFee }: BuyerFieldsProps) {
  const t = useTranslations('boxOffice.buyer');

  return (
    <Accordion selectionMode="single">
      <Accordion.Item value="buyer">
        <Accordion.Trigger>
          <Text className="flex-1 text-base font-medium text-foreground">{t('heading')}</Text>
          <Accordion.Indicator />
        </Accordion.Trigger>
        <Accordion.Content>
          <View className="gap-4 pb-2">
            <FormField
              control={control}
              kind="familyName"
              label={t('firstName')}
              name="firstName"
            />
            <FormField control={control} kind="familyName" label={t('lastName')} name="lastName" />
            <FormField control={control} kind="theirEmail" label={t('email')} name="email" />
            {smsCountries.length > 1 && (
              <ChoiceField
                control={control}
                label={t('country')}
                name="phoneCountry"
                options={smsCountries.map((value) => ({
                  value,
                  label: `${t(`countries.${value}`)} +${SMS_DIAL_CODES[value]}`,
                }))}
              />
            )}
            {smsCountries.length > 0 && (
              <FormField
                control={control}
                kind="phone"
                label={smsFee === null ? t('phone') : t('phoneWithFee', { fee: smsFee })}
                name="phone"
              />
            )}
          </View>
        </Accordion.Content>
      </Accordion.Item>
    </Accordion>
  );
}
