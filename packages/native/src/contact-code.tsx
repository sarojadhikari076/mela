import { emailInput, SMS_COUNTRY_CODES, SMS_DIAL_CODES, type SmsCountry } from '@mela/contracts';
import { useState } from 'react';
import { useForm, type Control } from 'react-hook-form';

import { phoneText } from './phone-text';
import { FormField } from './ui/form-field';
import { PhoneField } from './ui/phone-field';
import { Segment } from './ui/segment';

/** Where a code goes: an address, or a mobile read in its field's country (ADR 0015). */
export type CodeContact = { email: string } | { phone: string; country: SmsCountry };

export type CodeMode = 'email' | 'phone';

/** A refusal to show, in the reader's words, or null when the call went through. */
export type CodeOutcome = { problem: string | null };

export type ContactFieldValues = {
  email: string;
  phone: string;
  country: SmsCountry;
  code: string;
};

/** What a field says when the address or number doesn't look like one, in the app's words. */
export type ContactCodeWords = { emailError: string; phoneError: string };

export type ContactCodeOptions = {
  words: ContactCodeWords;
  /** The one way the screen takes, as a family's page takes a mobile; else both, email first. */
  only?: CodeMode;
  /** An address to start from, such as the one an invitation was sent to. */
  initialEmail?: string;
};

const EMAIL = emailInput();

/**
 * What every "email or mobile, then a code" screen in both apps holds (signing in or up, Find my
 * tickets, proving a contact, a family's page): which one, the form, the call in flight and its
 * refusal, and where the code went, kept as typed when it was sent, since the field itself is gone
 * on the code step. Each app brings its own words; the steps are the same everywhere (ADR 0015).
 */
export function useContactCode({ words, only, initialEmail = '' }: ContactCodeOptions) {
  const [mode, setMode] = useState<CodeMode>(only ?? 'email');
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const form = useForm<ContactFieldValues>({
    defaultValues: { email: initialEmail, phone: '', country: 'NP', code: '' },
  });
  const { getValues, setError, clearErrors } = form;

  const contact = (): CodeContact =>
    mode === 'email'
      ? { email: getValues('email').trim().toLowerCase() }
      : { phone: getValues('phone').trim(), country: getValues('country') };

  return {
    mode,
    problem,
    isBusy,
    sentTo,
    control: form.control,
    getValues,
    setError,
    contact,
    changeMode: (next: CodeMode) => {
      setMode(next);
      setProblem(null);
      clearErrors();
    },
    clearProblem: () => {
      setProblem(null);
    },
    /** Whether the address or number looks like one, saying so under its field if not. */
    isContactValid: (): boolean => {
      clearErrors();

      if (mode === 'email' && !EMAIL.safeParse(getValues('email')).success) {
        setError('email', { message: words.emailError });
        return false;
      }

      if (mode === 'phone' && getValues('phone').replace(/\D/g, '').length < 7) {
        setError('phone', { message: words.phoneError });
        return false;
      }

      return true;
    },
    /** Runs one call, holding the button down, and keeps the refusal it answers with. */
    run: async <Outcome extends CodeOutcome>(call: () => Promise<Outcome>) => {
      setIsBusy(true);
      setProblem(null);

      const outcome = await call();

      setIsBusy(false);
      setProblem(outcome.problem);

      return outcome.problem === null ? outcome : null;
    },
    /** Remembers where the code went, the number as it's read aloud. */
    markSent: () => {
      setSentTo(
        mode === 'email'
          ? getValues('email').trim()
          : phoneText(
              `+${SMS_DIAL_CODES[getValues('country')]}${getValues('phone').replace(/\D/g, '')}`,
            ),
      );
    },
  };
}

/** The fields' labels in the app's words, and each texting country's name in its language. */
export type ContactFieldsWords = {
  how: string;
  byEmail: string;
  byPhone: string;
  email: string;
  phone: string;
  countryName: (country: SmsCountry) => string;
};

/** The keys every app's code steps keep in their namespace, the same in both apps. */
export type CodeWordKey =
  'emailError' | 'phoneError' | 'how' | 'byEmail' | 'byPhone' | 'email' | 'phone';

/**
 * The code steps' words from an app's own namespaces (`useTranslations('code')` and its countries'
 * names), so each app keeps its words and both share one way of reading them.
 */
export function codeWordsOf(
  t: (key: CodeWordKey) => string,
  countryName: (country: SmsCountry) => string,
): ContactCodeWords & ContactFieldsWords {
  return {
    emailError: t('emailError'),
    phoneError: t('phoneError'),
    how: t('how'),
    byEmail: t('byEmail'),
    byPhone: t('byPhone'),
    email: t('email'),
    phone: t('phone'),
    countryName,
  };
}

export type ContactFieldsProps = {
  words: ContactFieldsWords;
  mode: CodeMode;
  onModeChange: (mode: CodeMode) => void;
  /** The one way the screen takes, with no choice shown. */
  only?: CodeMode;
  control: Control<ContactFieldValues>;
  onSend: () => void;
  /** Under the mobile: which number counts, where that matters. */
  phoneHint?: string;
};

/** Email or mobile as a choice, then the address, or the mobile with its country in the field. */
export function ContactFields({
  words,
  mode,
  onModeChange,
  only,
  control,
  onSend,
  phoneHint,
}: ContactFieldsProps) {
  return (
    <>
      {only === undefined && (
        <Segment
          label={words.how}
          onChange={onModeChange}
          options={[
            { value: 'email', label: words.byEmail },
            { value: 'phone', label: words.byPhone },
          ]}
          value={mode}
        />
      )}
      {mode === 'email' ? (
        <FormField
          control={control}
          kind="email"
          label={words.email}
          name="email"
          onReturn={{ send: onSend }}
        />
      ) : (
        <PhoneField
          control={control}
          countries={SMS_COUNTRY_CODES.map((value) => ({
            value,
            label: words.countryName(value),
            dial: SMS_DIAL_CODES[value],
          }))}
          countryName="country"
          description={phoneHint}
          label={words.phone}
          name="phone"
        />
      )}
    </>
  );
}
