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

import { useProblemText } from '../../lib/use-problem-text';

import type { GuestsCalls } from './guests-calls';

/** Guests are texted in Nepal; a household abroad is sent its link by WhatsApp or Viber. */
const COUNTRY: SmsCountry = 'NP';
const PEOPLE_BY_DEFAULT = 4;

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

export type AddHouseholdProps = {
  add: GuestsCalls['add'];
  /**
   * Whether to ask for their mobile: only where Mela texts the link, a palace's function (1121).
   * Elsewhere the family sends the link from their own phone.
   */
  asksPhone: boolean;
  onCancel: () => void;
  onAdded: (name: string) => void;
};

/** One invitation: the household's name, how many it invites, and its mobile if Mela texts it. */
export function AddHousehold({ add: addCall, asksPhone, onCancel, onAdded }: AddHouseholdProps) {
  const t = useTranslations('family.guests');
  const problemText = useProblemText();
  const [name, setName] = useState('');
  const [invited, setInvited] = useState(PEOPLE_BY_DEFAULT);
  const [phone, setPhone] = useState('');
  const [invalid, setInvalid] = useState({ name: false, phone: false });
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);

  async function add() {
    const checked = {
      name: name.trim() === '',
      phone: phone.trim() !== '' && !phoneSchema.safeParse(phone).success,
    };

    setInvalid(checked);
    setProblem(null);

    if (checked.name || checked.phone) {
      return;
    }

    setPending(true);

    const result = await attempt(
      addCall({ name: name.trim(), invited, phone: phone.trim(), country: COUNTRY }),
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
      {asksPhone && (
        <TextField
          isInvalid={invalid.phone}
          value={phone}
          onChange={(typed) => {
            setPhone(typed);
            setInvalid((was) => ({ ...was, phone: false }));
          }}
        >
          <Label>{t('phone')}</Label>
          <Input autoComplete="off" inputMode="tel" type="tel" />
          <FieldError>{t('phoneError')}</FieldError>
        </TextField>
      )}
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
