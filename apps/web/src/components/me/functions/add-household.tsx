'use client';

import {
  Button,
  Description,
  FieldError,
  Heading,
  Input,
  Label,
  NumberField,
  TextField,
} from '@heroui/react';
import { attempt } from '@mela/api-client';
import { MAX_INVITED, phoneSchema, type SmsCountry } from '@mela/contracts';
import { Form, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { z } from 'zod';

import { MobileField } from '../ui/mobile-field';
import { useProblem } from '../use-problem';

import type { GuestsCalls } from './guests-calls';

const PEOPLE_BY_DEFAULT = 4;
const isEmail = (typed: string) => z.email().safeParse(typed).success;

type PeopleFieldProps = { value: number; onChange: (people: number) => void };

/** How many the invitation is for, with steppers a thumb can press. */
function PeopleField({ value, onChange }: PeopleFieldProps) {
  const t = useTranslations('family.guests');

  return (
    <NumberField
      className="self-start"
      maxValue={MAX_INVITED}
      minValue={1}
      value={value}
      onChange={(people) => {
        onChange(Number.isFinite(people) ? people : 1);
      }}
    >
      <Label>{t('invited')}</Label>
      <NumberField.Group>
        <NumberField.DecrementButton />
        <NumberField.Input className="w-16 text-center" />
        <NumberField.IncrementButton />
      </NumberField.Group>
    </NumberField>
  );
}

type EmailFieldProps = { value: string; isInvalid: boolean; onChange: (typed: string) => void };

/** The household's address, if the family has one: an invitation is emailed there. */
function EmailField({ value, isInvalid, onChange }: EmailFieldProps) {
  const t = useTranslations('family.guests');

  return (
    <TextField isInvalid={isInvalid} type="email" value={value} onChange={onChange}>
      <Label>{t('email')}</Label>
      <Input autoComplete="off" inputMode="email" />
      <FieldError>{t('emailError')}</FieldError>
    </TextField>
  );
}

export type AddHouseholdProps = {
  add: GuestsCalls['add'];
  onCancel: () => void;
  onAdded: (name: string) => void;
};

/**
 * One invitation by hand: the household's name, how many it invites, and a mobile or an address
 * if the family has one, which is how Mela sends it its link (ADR 0015). With neither, the family
 * shares the link from their own phone.
 */
export function AddHousehold({ add: addCall, onCancel, onAdded }: AddHouseholdProps) {
  const t = useTranslations('family.guests');
  const problemText = useProblem();
  const [name, setName] = useState('');
  const [invited, setInvited] = useState(PEOPLE_BY_DEFAULT);
  const [country, setCountry] = useState<SmsCountry>('NP');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState({ name: false, phone: false, email: false });
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);

  async function add() {
    const typedPhone = phone.replace(/\s/g, '');
    const typedEmail = email.trim();
    const checked = {
      name: name.trim() === '',
      phone: typedPhone !== '' && !phoneSchema.safeParse(typedPhone).success,
      email: typedEmail !== '' && !isEmail(typedEmail),
    };

    setInvalid(checked);
    setProblem(null);

    if (checked.name || checked.phone || checked.email) {
      return;
    }

    setPending(true);

    const result = await attempt(
      addCall({ name: name.trim(), invited, phone: typedPhone, country, email: typedEmail }),
    );

    setPending(false);

    if (result.ok) {
      onAdded(name.trim());
    } else {
      setProblem(problemText(result));
    }
  }

  return (
    <Form
      aria-label={t('addTitle')}
      className="flex flex-col gap-4 border-t border-separator pt-4"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      <Heading className="text-base font-semibold" level={3}>
        {t('addTitle')}
      </Heading>
      <TextField
        isInvalid={invalid.name}
        isRequired
        value={name}
        onChange={(typed) => {
          setName(typed);
          setInvalid((was) => ({ ...was, name: false }));
        }}
      >
        <Label>{t('name')}</Label>
        <Input autoComplete="off" />
        <Description>{t('nameHint')}</Description>
        <FieldError>{t('nameError')}</FieldError>
      </TextField>
      <PeopleField value={invited} onChange={setInvited} />
      <MobileField
        country={country}
        countryLabel={t('country')}
        description={t('phoneHint')}
        error={invalid.phone ? t('phoneError') : null}
        label={t('phone')}
        value={phone}
        onChange={(typed) => {
          setPhone(typed);
          setInvalid((was) => ({ ...was, phone: false }));
        }}
        onCountry={setCountry}
      />
      <EmailField
        isInvalid={invalid.email}
        value={email}
        onChange={(typed) => {
          setEmail(typed);
          setInvalid((was) => ({ ...was, email: false }));
        }}
      />
      {problem && <Problem message={problem} />}
      <div className="flex flex-wrap gap-2">
        <Button isPending={isPending} type="submit">
          {t('save')}
        </Button>
        <Button variant="tertiary" onPress={onCancel}>
          {t('cancel')}
        </Button>
      </div>
    </Form>
  );
}
