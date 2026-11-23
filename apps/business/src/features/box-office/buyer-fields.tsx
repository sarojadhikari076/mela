import { SMS_DIAL_CODES, type SmsCountry } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { PhoneField } from '@mela/native/ui/phone-field';
import { Accordion } from 'heroui-native';
import type { Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FormField } from '../../shared/form-parts';

import type { SaleValues } from './sale-values';

export type BuyerFieldsProps = {
  control: Control<SaleValues>;
  /** The countries Mela can text, or none, when no SMS is offered. */
  smsCountries: readonly SmsCountry[];
  /** What texting the tickets adds for the country chosen, or null with nothing chosen yet. */
  smsFee: string | null;
};

/**
 * Who bought, to email or text them their tickets (decision 458): folded away on a card of its own
 * until wanted, as most cash sales at a gate need none of it, its row led by its mark as the
 * screen's other rows are.
 */
export function BuyerFields({ control, smsCountries, smsFee }: BuyerFieldsProps) {
  const t = useTranslations('boxOffice.buyer');

  return (
    <Accordion selectionMode="single" variant="surface">
      <Accordion.Item value="buyer">
        <Accordion.Trigger className="gap-3 px-4 py-3">
          <IconTile name="send" />
          <Text className="flex-1 text-base font-medium text-foreground">{t('heading')}</Text>
          <Accordion.Indicator />
        </Accordion.Trigger>
        <Accordion.Content className="px-4">
          <View className="gap-4 pb-2 pt-1">
            <View className="flex-row gap-3">
              <View className="flex-1">
                <FormField
                  control={control}
                  isOnCard
                  kind="familyName"
                  label={t('firstName')}
                  name="firstName"
                />
              </View>
              <View className="flex-1">
                <FormField
                  control={control}
                  isOnCard
                  kind="familyName"
                  label={t('lastName')}
                  name="lastName"
                />
              </View>
            </View>
            <FormField
              control={control}
              isOnCard
              kind="theirEmail"
              label={t('email')}
              name="email"
            />
            {smsCountries.length > 0 && (
              <PhoneField
                control={control}
                countries={smsCountries.map((value) => ({
                  value,
                  label: t(`countries.${value}`),
                  dial: SMS_DIAL_CODES[value],
                }))}
                countryName="phoneCountry"
                isOnCard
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
