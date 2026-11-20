'use client';

import {
  Button,
  Checkbox,
  FieldError,
  Form,
  Heading,
  Input,
  Label,
  TextField,
} from '@heroui/react';
import { attempt, familyControllerAddDelegate } from '@mela/api-client';
import { phoneSchema, type SmsCountry } from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';

import { familyHeaders } from './family-session';

/** Families are in Nepal; a relative abroad is P2e's page from abroad, with its own countries. */
const COUNTRY: SmsCountry = 'NP';

export type AddDelegateProps = {
  bookingId: string;
  token: string;
  onCancel: () => void;
  onAdded: (name: string) => void;
};

/** Someone the host trusts: a name, a mobile, and whether they may see the payments. */
export function AddDelegate({ bookingId, token, onCancel, onAdded }: AddDelegateProps) {
  const t = useTranslations('family.delegates');
  const gate = useTranslations('family.gate');
  const problemText = useProblemText();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [seesMoney, setSeesMoney] = useState(false);
  const [invalid, setInvalid] = useState({ name: false, phone: false });
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);

  async function add() {
    const checked = { name: name.trim() === '', phone: !phoneSchema.safeParse(phone).success };

    setInvalid(checked);
    setProblem(null);

    if (checked.name || checked.phone) {
      return;
    }

    setPending(true);

    const result = await attempt(() =>
      familyControllerAddDelegate({
        client: browserApi,
        path: { bookingId },
        headers: familyHeaders(token),
        body: {
          name: name.trim(),
          phone,
          country: COUNTRY,
          permissions: seesMoney ? ['MONEY'] : [],
        },
      }),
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
        <FieldError>{t('nameError')}</FieldError>
      </TextField>
      <TextField
        isInvalid={invalid.phone}
        isRequired
        value={phone}
        onChange={(typed) => {
          setPhone(typed);
          setInvalid((was) => ({ ...was, phone: false }));
        }}
      >
        <Label>{gate('phone')}</Label>
        <Input autoComplete="off" inputMode="tel" type="tel" />
        <FieldError>{gate('phoneError')}</FieldError>
      </TextField>
      <Checkbox isSelected={seesMoney} onChange={setSeesMoney}>
        <Checkbox.Content>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label>{t('canSeeMoney')}</Label>
        </Checkbox.Content>
      </Checkbox>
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
