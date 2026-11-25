import {
  MAX_INVITED,
  phoneSchema,
  SMS_DIAL_CODES,
  type HouseholdInput,
  type HouseholdView,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import { FormField, Notice } from '@mela/native/ui/form-field';
import { PhoneField } from '@mela/native/ui/phone-field';
import { Stepper } from '@mela/native/ui/stepper';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

/** Guests are texted in Nepal; a household abroad is sent its link by WhatsApp or Viber. */
const COUNTRY = 'NP';
const PEOPLE_BY_DEFAULT = 4;
const NEPAL_DIAL = `+${SMS_DIAL_CODES[COUNTRY]}`;

type HouseholdFormValues = { name: string; phone: string; country: typeof COUNTRY };

export type HouseholdFormProps = {
  /** The invitation being changed; none for a new one. */
  household?: HouseholdView;
  /** Whether to ask for their mobile: only where Mela texts the link, a palace's function. */
  asksPhone?: boolean;
  /** Saves it; a problem to show, or null once it's kept. */
  onSave: (input: HouseholdInput) => Promise<string | null>;
};

/** A mobile as the field shows it: the national number, without Nepal's code. */
const nationalOf = (phone: string | null) =>
  phone?.startsWith(NEPAL_DIAL) === true ? phone.slice(NEPAL_DIAL.length) : (phone ?? '');

type PeopleProps = { people: number; onChange: (people: number) => void };

/** How many the invitation is for, a thumb's stepper from one to a joint family's thirty. */
function People({ people, onChange }: PeopleProps) {
  const t = useTranslations('family.guests');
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
          onChange(people + direction);
        }}
        shown={words.digits(String(people))}
        value={people}
      />
    </View>
  );
}

/**
 * One invitation (doc 22's P2b): the household's name, how many it invites, and its mobile if the
 * family has it, so the venue can text the link once. A household with no number, or of a function
 * no venue booked (decision 1121), is sent its link from the family's own phone.
 */
export function HouseholdForm({ household, asksPhone = true, onSave }: HouseholdFormProps) {
  const t = useTranslations('family.guests');
  const [people, setPeople] = useState(household?.invited ?? PEOPLE_BY_DEFAULT);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<HouseholdFormValues>({
    defaultValues: {
      name: household?.name ?? '',
      phone: nationalOf(household?.phone ?? null),
      country: COUNTRY,
    },
  });

  const save = handleSubmit(async ({ name, phone }) => {
    const typed = phone.replace(/\s/g, '');

    if (name.trim() === '') {
      setError('name', { message: t('nameError') });
      return;
    }

    if (typed !== '' && !phoneSchema.safeParse(typed).success) {
      setError('phone', { message: t('phoneError') });
      return;
    }

    setProblem(
      await onSave({ name: name.trim(), invited: people, phone: typed, country: COUNTRY }),
    );
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        autoFocus={household === undefined}
        control={control}
        kind="name"
        label={t('name')}
        name="name"
        placeholder={t('nameHint')}
      />
      <People onChange={setPeople} people={people} />
      {asksPhone && (
        <PhoneField
          control={control}
          countries={[{ value: COUNTRY, label: COUNTRY, dial: SMS_DIAL_CODES[COUNTRY] }]}
          countryName="country"
          description={t('phoneHint')}
          label={t('phone')}
          name="phone"
        />
      )}
      <Button isDisabled={formState.isSubmitting} onPress={() => void save()} size="lg">
        {household ? t('saveChange') : t('save')}
      </Button>
    </View>
  );
}
