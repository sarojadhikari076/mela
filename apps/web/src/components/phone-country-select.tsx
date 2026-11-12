'use client';

import { Label, ListBox, Select } from '@heroui/react';
import { SMS_COUNTRY_CODES, SMS_DIAL_CODES, type SmsCountry } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { useLocale } from 'next-intl';
import { useMemo } from 'react';

function isSmsCountry(key: unknown): key is SmsCountry {
  return (SMS_COUNTRY_CODES as readonly unknown[]).includes(key);
}

export type PhoneCountrySelectProps = {
  /** The countries to offer, in Mela's order: the ones this server can text (decision 454). */
  countries: readonly SmsCountry[];
  value: SmsCountry;
  onChange: (country: SmsCountry) => void;
  label: string;
};

/**
 * The country a mobile is in, beside the number, so a number typed the way people write it at home
 * (`07400 123456`, `98XXXXXXXX`) reads right. Each is named in the page's language with its dial
 * code; the API decides whether the number is a mobile Mela can text.
 */
export function PhoneCountrySelect({ countries, value, onChange, label }: PhoneCountrySelectProps) {
  const language = useLocale();
  const items = useMemo(() => {
    const names = new Intl.DisplayNames([LANGUAGE_LOCALES[language]], { type: 'region' });

    return countries.map((id) => ({
      id,
      text: `${names.of(id) ?? id} (+${SMS_DIAL_CODES[id]})`,
    }));
  }, [countries, language]);

  return (
    <Select
      className="w-full sm:w-52 sm:shrink-0"
      value={value}
      onChange={(key) => {
        if (isSmsCountry(key)) {
          onChange(key);
        }
      }}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox items={items}>
          {(item) => (
            <ListBox.Item id={item.id} textValue={item.text}>
              {item.text}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
