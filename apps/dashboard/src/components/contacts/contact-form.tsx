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
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { useSmsCountryOptions } from '../../shared/forms/sms-countries';

type ContactValues = {
  name: string;
  invited: string;
  country: SmsCountry;
  phone: string;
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
  tags: contact?.tags.join(', ') ?? '',
});

const tagsOf = (typed: string) =>
  typed
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '');

export type ContactFormProps = {
  /** The contact being changed, or none for a new one. */
  contact?: Contact;
  onSaved: (contact: Contact) => void;
};

/**
 * A household the account keeps (decision 1126): its name, how many it usually invites, its
 * mobile if the family has one, and the account's own tags, typed with commas between them.
 */
export function ContactForm({ contact, onSaved }: ContactFormProps) {
  const t = useTranslations('contacts.form');
  const sayProblem = useProblem();
  const countries = useSmsCountryOptions();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<ContactValues>({
    defaultValues: valuesOf(contact),
  });

  async function save(values: ContactValues) {
    setProblem(null);

    const name = values.name.trim();
    const invited = Number(values.invited);
    const phone = values.phone.replace(/\s/g, '');
    const fieldErrors = [
      name === '' && (['name', t('nameError')] as const),
      !(Number.isInteger(invited) && invited >= 1 && invited <= MAX_INVITED) &&
        (['invited', t('invitedError')] as const),
      phone !== '' &&
        !phoneSchema.safeParse(phone).success &&
        (['phone', t('phoneError')] as const),
    ].filter((error) => error !== false);

    for (const [field, message] of fieldErrors) {
      setError(field, { message });
    }

    if (fieldErrors.length > 0) {
      return;
    }

    const body = { name, invited, phone, country: values.country, tags: tagsOf(values.tags) };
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,12rem)_1fr]">
        <FormSelectField
          control={control}
          label={t('country')}
          name="country"
          options={countries}
        />
        <FormTextField
          autoComplete="off"
          control={control}
          description={t('phoneHint')}
          inputMode="tel"
          isRequired={false}
          label={t('phone')}
          name="phone"
          type="tel"
        />
      </div>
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
