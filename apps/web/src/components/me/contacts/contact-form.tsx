'use client';

import { Check } from '@gravity-ui/icons';
import { attempt, contactsControllerAdd, contactsControllerChange } from '@mela/api-client';
import {
  contactSchema,
  MAX_INVITED,
  phoneSchema,
  SMS_COUNTRY_CODES,
  SMS_DIAL_CODES,
  type Contact,
  type SmsCountry,
} from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm, type Control } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../../lib/browser-api';
import { MobileField } from '../ui/mobile-field';
import { useProblem } from '../use-problem';

type ContactValues = {
  name: string;
  invited: string;
  country: SmsCountry;
  phone: string;
  email: string;
  tags: string;
};

/** A stored E.164 mobile as it was typed: its country, and the number after the dialling code. */
function typedPhone(phone: string | null): Pick<ContactValues, 'country' | 'phone'> {
  const country = SMS_COUNTRY_CODES.find((code) => phone?.startsWith(`+${SMS_DIAL_CODES[code]}`));

  return phone && country
    ? { country, phone: phone.slice(SMS_DIAL_CODES[country].length + 1) }
    : { country: 'NP', phone: '' };
}

const valuesOf = (contact: Contact | undefined): ContactValues => ({
  name: contact?.name ?? '',
  invited: String(contact?.invited ?? 4),
  ...typedPhone(contact?.phone ?? null),
  email: contact?.email ?? '',
  tags: contact?.tags.join(', ') ?? '',
});

const tagsOf = (typed: string) =>
  typed
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '');

type ContactMobileProps = { control: Control<ContactValues> };

/** The mobile and its country, two fields of the form drawn as one. */
function ContactMobile({ control }: ContactMobileProps) {
  const t = useTranslations('contacts.form');

  return (
    <Controller
      control={control}
      name="phone"
      render={({ field, fieldState }) => (
        <Controller
          control={control}
          name="country"
          render={({ field: country }) => (
            <MobileField
              country={country.value}
              countryLabel={t('country')}
              description={t('phoneHint')}
              error={fieldState.error?.message ?? null}
              label={t('phone')}
              value={field.value}
              onChange={field.onChange}
              onCountry={country.onChange}
            />
          )}
        />
      )}
    />
  );
}

type FormWords = (key: 'nameError' | 'invitedError' | 'phoneError' | 'emailError') => string;

/** The body to send, or each field's refusal: a name, 1 to 30 people, a real mobile or address. */
function checked(values: ContactValues, t: FormWords) {
  const name = values.name.trim();
  const invited = Number(values.invited);
  const phone = values.phone.replace(/\s/g, '');
  const email = values.email.trim();
  const refusals = [
    name === '' && (['name', t('nameError')] as const),
    !(Number.isInteger(invited) && invited >= 1 && invited <= MAX_INVITED) &&
      (['invited', t('invitedError')] as const),
    phone !== '' && !phoneSchema.safeParse(phone).success && (['phone', t('phoneError')] as const),
    email !== '' && !z.email().safeParse(email).success && (['email', t('emailError')] as const),
  ].filter((refusal) => refusal !== false);
  const body = { name, invited, phone, country: values.country, email, tags: tagsOf(values.tags) };

  return { refusals, body };
}

export type ContactFormProps = {
  /** The contact being changed, or none for a new one. */
  contact?: Contact;
  onSaved: (contact: Contact) => void;
};

/**
 * A household the account keeps (decision 1126): its name, how many it usually invites, a mobile
 * and an address if the family has them, which is how its invitations reach it (ADR 0015), and
 * the account's own tags, typed with commas between them.
 */
export function ContactForm({ contact, onSaved }: ContactFormProps) {
  const t = useTranslations('contacts.form');
  const sayProblem = useProblem();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<ContactValues>({
    defaultValues: valuesOf(contact),
  });

  async function save(values: ContactValues) {
    setProblem(null);

    const { refusals, body } = checked(values, t);

    for (const [field, message] of refusals) {
      setError(field, { message });
    }

    if (refusals.length > 0) {
      return;
    }

    const result = await attempt(() =>
      contact
        ? contactsControllerChange({ client: browserApi, path: { contactId: contact.id }, body })
        : contactsControllerAdd({ client: browserApi, body }),
    );

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    onSaved(contactSchema.parse(result.data));
  }

  return (
    <Form
      method="post"
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(save)(event)}
    >
      {problem && <Problem message={problem} />}
      <FormTextField
        autoComplete="off"
        control={control}
        description={t('nameHint')}
        label={t('name')}
        name="name"
      />
      <FormTextField control={control} inputMode="numeric" label={t('invited')} name="invited" />
      <ContactMobile control={control} />
      <FormTextField
        autoComplete="off"
        control={control}
        description={t('emailHint')}
        inputMode="email"
        isRequired={false}
        label={t('email')}
        name="email"
        type="email"
      />
      <FormTextField
        autoComplete="off"
        control={control}
        description={t('tagsHint')}
        isRequired={false}
        label={t('tags')}
        name="tags"
      />
      <PendingButton
        className="self-start"
        icon={Check}
        isPending={formState.isSubmitting}
        type="submit"
      >
        {t('save')}
      </PendingButton>
    </Form>
  );
}
