import { SMS_COUNTRY_CODES, SMS_DIAL_CODES, type SmsCountry } from '@mela/contracts';
import { phoneText } from '@mela/native/phone-text';
import { FormField } from '@mela/native/ui/form-field';
import { PhoneField } from '@mela/native/ui/phone-field';
import { Segment } from '@mela/native/ui/segment';
import { useState } from 'react';
import { useForm, type Control } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

/** Where a code goes: an address, or a mobile read in its field's country (decisions 455, 1034). */
export type CodeContact = { email: string } | { phone: string; country: SmsCountry };

export type CodeMode = 'email' | 'phone';

/** A refusal to show, in the reader's words, or null when the call went through. */
export type CodeOutcome = { problem: string | null };

export type ContactFieldValues = {
  email: string;
  phone: string;
  country: SmsCountry;
  code: string;
  password: string;
};

const EMAIL = z.email();

/**
 * What every "email or mobile, then a code" screen holds (sign-in, Find my tickets, adding a
 * contact, a family's page): which one, the form, the call in flight and its refusal, and where the
 * code went, kept as typed when it was sent, since the field itself is gone on the code step. A
 * screen that takes `only` one of them, as a family's page takes a mobile, never offers the other.
 */
export function useContactCode(only?: CodeMode) {
  const t = useTranslations('code');
  const [mode, setMode] = useState<CodeMode>(only ?? 'email');
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const form = useForm<ContactFieldValues>({
    defaultValues: { email: '', phone: '', country: 'NP', code: '', password: '' },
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

      if (mode === 'email' && !EMAIL.safeParse(getValues('email').trim()).success) {
        setError('email', { message: t('emailError') });
        return false;
      }

      if (mode === 'phone' && getValues('phone').replace(/\D/g, '').length < 7) {
        setError('phone', { message: t('phoneError') });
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

type ContactFieldsProps = {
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
  mode,
  onModeChange,
  only,
  control,
  onSend,
  phoneHint,
}: ContactFieldsProps) {
  const t = useTranslations('code');
  const names = useTranslations('countries');

  return (
    <>
      {only === undefined && (
        <Segment
          label={t('how')}
          onChange={onModeChange}
          options={[
            { value: 'email', label: t('byEmail') },
            { value: 'phone', label: t('byPhone') },
          ]}
          value={mode}
        />
      )}
      {mode === 'email' ? (
        <FormField
          control={control}
          kind="email"
          label={t('email')}
          name="email"
          onReturn={{ send: onSend }}
        />
      ) : (
        <PhoneField
          control={control}
          countries={SMS_COUNTRY_CODES.map((value) => ({
            value,
            label: names(value),
            dial: SMS_DIAL_CODES[value],
          }))}
          countryName="country"
          description={phoneHint}
          label={t('phone')}
          name="phone"
        />
      )}
    </>
  );
}
