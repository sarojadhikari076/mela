'use client';

import { Disclosure, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import { SMS_COUNTRY_CODES, SMS_DIAL_CODES, type SmsCountry } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { useMemo } from 'react';
import { useLocale, useTranslations } from 'use-intl';

/** Who bought, all of it optional: a queue at the gate can't wait for a form (decision 458). */
export type DoorBuyer = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  phoneCountry: SmsCountry;
};

export type BuyerFieldsProps = {
  buyer: DoorBuyer;
  /** The countries this server can text, or none, when no SMS is offered. */
  smsCountries: readonly SmsCountry[];
  /** What texting the tickets adds, for the country chosen, or null on a free sale. */
  smsFee: string | null;
  onChange: (buyer: DoorBuyer) => void;
};

function isSmsCountry(key: unknown): key is SmsCountry {
  return (SMS_COUNTRY_CODES as readonly unknown[]).includes(key);
}

type FieldProps = {
  label: string;
  value: string;
  type?: 'email' | 'tel' | 'text';
  autoComplete?: string;
  onChange: (value: string) => void;
};

function Field({ label, value, type = 'text', autoComplete, onChange }: FieldProps) {
  return (
    <TextField fullWidth type={type} value={value} onChange={onChange}>
      <Label>{label}</Label>
      <Input autoComplete={autoComplete} />
    </TextField>
  );
}

/** Folded away until wanted, because most cash sales at a gate need none of it. */
export function BuyerFields({ buyer, smsCountries, smsFee, onChange }: BuyerFieldsProps) {
  const t = useTranslations('sell.buyer');
  const language = useLocale();
  const countries = useMemo(() => {
    const names = new Intl.DisplayNames([LANGUAGE_LOCALES[language]], { type: 'region' });

    return smsCountries.map((id) => ({
      id,
      text: `${names.of(id) ?? id} (+${SMS_DIAL_CODES[id]})`,
    }));
  }, [smsCountries, language]);
  const set = (change: Partial<DoorBuyer>) => {
    onChange({ ...buyer, ...change });
  };

  return (
    <Disclosure>
      <Disclosure.Heading>
        <Disclosure.Trigger className="text-sm font-medium">
          {t('heading')}
          <Disclosure.Indicator />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content>
        <Disclosure.Body className="flex flex-col gap-3 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <Field
              label={t('firstName')}
              value={buyer.firstName}
              onChange={(firstName) => {
                set({ firstName });
              }}
            />
            <Field
              label={t('lastName')}
              value={buyer.lastName}
              onChange={(lastName) => {
                set({ lastName });
              }}
            />
          </div>
          <Field
            autoComplete="off"
            label={t('email')}
            type="email"
            value={buyer.email}
            onChange={(email) => {
              set({ email });
            }}
          />
          {smsCountries.length > 0 && (
            <div className="flex flex-col gap-3 sm:flex-row">
              <Select
                className="sm:w-48"
                value={buyer.phoneCountry}
                onChange={(key) => {
                  if (isSmsCountry(key)) {
                    set({ phoneCountry: key });
                  }
                }}
              >
                <Label>{t('country')}</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox items={countries}>
                    {(item) => (
                      <ListBox.Item id={item.id} textValue={item.text}>
                        {item.text}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    )}
                  </ListBox>
                </Select.Popover>
              </Select>
              <div className="min-w-0 flex-1">
                <Field
                  autoComplete="off"
                  label={smsFee ? t('phoneWithFee', { fee: smsFee }) : t('phone')}
                  type="tel"
                  value={buyer.phone}
                  onChange={(phone) => {
                    set({ phone });
                  }}
                />
              </div>
            </div>
          )}
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  );
}
