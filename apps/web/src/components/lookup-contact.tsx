'use client';

import { Envelope, Smartphone } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import {
  lookupEmailSchema,
  phoneSchema,
  SMS_COUNTRY_CODES,
  SMS_DIAL_CODES,
  type LookupContactInput,
} from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import dynamic from 'next/dynamic';
import { Controller, useWatch, type Control } from 'react-hook-form';
import { z } from 'zod';

/**
 * Loaded only once someone picks a mobile: a select and its list box are a weight Find my tickets
 * can't carry for everyone (doc 11's budget), and most people look up by email.
 */
import { useSmsCountries } from './sms-countries';

const PhoneCountrySelect = dynamic(
  () => import('./phone-country-select').then(({ PhoneCountrySelect: Select }) => Select),
  { ssr: false, loading: () => <div aria-hidden className="h-[4.25rem] w-full sm:w-52" /> },
);

export const CONTACT_KINDS = ['email', 'phone'] as const;

export type ContactKind = (typeof CONTACT_KINDS)[number];

/**
 * What the two pages' first step holds: a switch, and the fields for whichever it is on. Checked
 * against the shared schemas for that half only, so a blank email doesn't stop someone who chose
 * their mobile (decision 455).
 */
export const lookupContactFormSchema = z
  .object({
    kind: z.enum(CONTACT_KINDS),
    email: z.string(),
    phone: z.string(),
    country: z.enum(SMS_COUNTRY_CODES),
  })
  .superRefine(({ kind, email, phone }, context) => {
    const field = kind === 'email' ? 'email' : 'phone';
    const result = (kind === 'email' ? lookupEmailSchema : phoneSchema).safeParse(
      kind === 'email' ? email : phone,
    );

    if (!result.success) {
      context.addIssue({
        code: 'custom',
        path: [field],
        message: result.error.issues[0]?.message ?? 'Check this',
      });
    }
  });

export type LookupContactForm = z.infer<typeof lookupContactFormSchema>;

/** Where a new form starts: email, and the page language's own country for a mobile. */
export function newContactForm(language: string): LookupContactForm {
  return { kind: 'email', email: '', phone: '', country: language === 'ne' ? 'NP' : 'GB' };
}

/** The body a request sends: the email, or the mobile with its country. */
export function toContactInput({
  kind,
  email,
  phone,
  country,
}: LookupContactForm): LookupContactInput {
  return kind === 'email' ? { email: lookupEmailSchema.parse(email) } : { phone, country };
}

/** The contact as a sentence names it: the address, or the number with its country's code. */
export function contactShown(contact: LookupContactInput): string {
  if ('email' in contact) {
    return contact.email;
  }

  const { phone, country } = contact;

  return phone.trim().startsWith('+')
    ? phone.trim()
    : `+${SMS_DIAL_CODES[country]} ${phone.trim()}`;
}

export type LookupContactFieldsProps = {
  control: Control<LookupContactForm>;
  labels: {
    switch: string;
    byEmail: string;
    byPhone: string;
    email: string;
    emailHint?: string;
    phone: string;
    phoneHint?: string;
    country: string;
  };
  /** Clears what the other half said, so its error doesn't linger. */
  onKindChange: (kind: ContactKind) => void;
};

/**
 * An email or a mobile, chosen by a switch above one field, with the mobile's country beside it
 * (decision 455). Two plain buttons rather than a toggle group, for the same budget as the select.
 */
export function LookupContactFields({ control, labels, onKindChange }: LookupContactFieldsProps) {
  const kind = useWatch({ control, name: 'kind' });
  const countries = useSmsCountries();

  return (
    <div className="flex flex-col gap-4">
      {countries.length > 0 && (
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <div aria-label={labels.switch} className="flex gap-2" role="group">
              {CONTACT_KINDS.map((option) => (
                <Button
                  key={option}
                  aria-pressed={field.value === option}
                  size="sm"
                  variant={field.value === option ? 'secondary' : 'ghost'}
                  onPress={() => {
                    field.onChange(option);
                    onKindChange(option);
                  }}
                >
                  {option === 'email' ? <Envelope aria-hidden /> : <Smartphone aria-hidden />}
                  {option === 'email' ? labels.byEmail : labels.byPhone}
                </Button>
              ))}
            </div>
          )}
        />
      )}
      {kind === 'email' || countries.length === 0 ? (
        <FormTextField
          autoComplete="email"
          control={control}
          description={labels.emailHint}
          label={labels.email}
          name="email"
          type="email"
        />
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <Controller
            control={control}
            name="country"
            render={({ field }) => (
              <PhoneCountrySelect
                countries={countries}
                label={labels.country}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <div className="min-w-0 flex-1">
            <FormTextField
              autoComplete="tel-national"
              control={control}
              description={labels.phoneHint}
              label={labels.phone}
              name="phone"
              type="tel"
            />
          </div>
        </div>
      )}
    </div>
  );
}
