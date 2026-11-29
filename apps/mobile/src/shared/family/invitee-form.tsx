import { MAX_INVITED, optionalEmailInput, phoneSchema, SMS_DIAL_CODES } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { FormField } from '@mela/native/ui/form-field';
import { PhoneField } from '@mela/native/ui/phone-field';
import { Stepper } from '@mela/native/ui/stepper';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { useFunctionWords } from './function-words';

/** Mela texts and finds people by Nepal's mobiles; a number abroad is kept by its address. */
const COUNTRY = 'NP';
const NEPAL_DIAL = `+${SMS_DIAL_CODES[COUNTRY]}`;

/** The words both forms keep in their own namespace (`contacts`, `family.guests`). */
export type InviteeWordKey =
  | 'name'
  | 'nameHint'
  | 'nameError'
  | 'invited'
  | 'invitedHint'
  | 'fewer'
  | 'more'
  | 'phone'
  | 'phoneHint'
  | 'phoneError'
  | 'email'
  | 'emailHint'
  | 'emailError';

type InviteeWords = (key: InviteeWordKey) => string;

type InviteeValues = { name: string; phone: string; email: string; country: typeof COUNTRY };

/** Who is invited, as both a contact and a household are saved. */
export type InviteeInput = {
  name: string;
  invited: number;
  phone: string;
  country: typeof COUNTRY;
  email: string;
};

type InviteeStart = { name: string; invited: number; phone: string | null; email: string | null };

type InviteeFormArgs = {
  start: InviteeStart;
  t: InviteeWords;
  /** Saves it; a problem to show, or null once it's kept. */
  onSave: (input: InviteeInput) => Promise<string | null>;
};

/** A mobile as the field shows it: the national number, without Nepal's code. */
const nationalOf = (phone: string | null) =>
  phone?.startsWith(NEPAL_DIAL) === true ? phone.slice(NEPAL_DIAL.length) : (phone ?? '');

/**
 * Someone the family invites, kept as a contact or on a function's guest list (decisions 1126,
 * 1121, ADR 0015): a name, how many it is for, and the mobile or address Mela reaches them by,
 * each checked as the API will before it is sent.
 */
export function useInviteeForm({ start, t, onSave }: InviteeFormArgs) {
  const [people, setPeople] = useState(start.invited);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<InviteeValues>({
    defaultValues: {
      name: start.name,
      phone: nationalOf(start.phone),
      email: start.email ?? '',
      country: COUNTRY,
    },
  });

  const save = handleSubmit(async ({ name, phone, email }) => {
    const typed = phone.replace(/\s/g, '');
    const address = email.trim().toLowerCase();

    if (name.trim() === '') {
      setError('name', { message: t('nameError') });
      return;
    }

    if (typed !== '' && !phoneSchema.safeParse(typed).success) {
      setError('phone', { message: t('phoneError') });
      return;
    }

    if (!optionalEmailInput().safeParse(address).success) {
      setError('email', { message: t('emailError') });
      return;
    }

    setProblem(
      await onSave({
        name: name.trim(),
        invited: people,
        phone: typed,
        country: COUNTRY,
        email: address,
      }),
    );
  });

  return { control, people, setPeople, problem, save, isSaving: formState.isSubmitting };
}

type InviteeForm = ReturnType<typeof useInviteeForm>;

type PeopleProps = { form: InviteeForm; t: InviteeWords };

/** How many are invited, a thumb's stepper from one to a joint family's thirty. */
function People({ form: { people, setPeople }, t }: PeopleProps) {
  const words = useFunctionWords();

  return (
    <View className="flex-row items-center justify-between gap-4">
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-medium text-foreground">{t('invited')}</Text>
        <Text className="text-sm text-muted">{t('invitedHint')}</Text>
      </View>
      <Stepper
        canDecrease={people > 1}
        canIncrease={people < MAX_INVITED}
        decreaseLabel={t('fewer')}
        increaseLabel={t('more')}
        label={t('invited')}
        onChange={(direction) => {
          setPeople(people + direction);
        }}
        shown={words.digits(String(people))}
        value={people}
      />
    </View>
  );
}

export type InviteeFieldsProps = { form: InviteeForm; t: InviteeWords; autoFocus: boolean };

/** The name, how many, the mobile and the address, in that order on both forms. */
export function InviteeFields({ form, t, autoFocus }: InviteeFieldsProps) {
  const { control } = form;

  return (
    <>
      <FormField
        autoFocus={autoFocus}
        control={control}
        kind="name"
        label={t('name')}
        name="name"
        placeholder={t('nameHint')}
      />
      <People form={form} t={t} />
      <PhoneField
        control={control}
        countries={[{ value: COUNTRY, label: COUNTRY, dial: SMS_DIAL_CODES[COUNTRY] }]}
        countryName="country"
        description={t('phoneHint')}
        label={t('phone')}
        name="phone"
      />
      <FormField
        control={control}
        description={t('emailHint')}
        kind="email"
        label={t('email')}
        name="email"
      />
    </>
  );
}
