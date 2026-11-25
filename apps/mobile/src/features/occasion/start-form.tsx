import {
  MAX_GUEST_ESTIMATE,
  OCCASION_KINDS,
  type CreateOccasion,
  type Language,
  type OccasionKind,
} from '@mela/contracts';
import { countFromTyped, minorFromLakh } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { FormField, Notice } from '@mela/native/ui/form-field';
import { FormGroup } from '@mela/native/ui/form-group';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { PlaceOption } from '../../shared/place-words';
import { SelectField } from '../../shared/select-field';

import { WhenGroup, WhereGroup, type DayChoice, type WhereChoice } from './start-fields';

/** The most a budget may be, in lakh: Rs 100 crore, as the API holds it (decision 1107). */
const MOST_LAKH = 10_000;

type TypedValues = { title: string; guests: string; budget: string };

/** A function at home is somewhere: its local level, and the ward if the family chose one. */
const placeOf = ({ setting, localLevelId, ward }: WhereChoice) =>
  setting === 'HOME' && localLevelId !== null ? { localLevelId, ward } : null;

export type StartFormProps = {
  language: Language;
  kind: OccasionKind | null;
  onKind: (kind: OccasionKind) => void;
  /** The kind's saait days still to come, or none while they load. */
  saait: readonly string[];
  /** Nepal's local levels, or null while they load. */
  places: readonly PlaceOption[] | null;
  /** Starts it; a problem to show, or null once it's started. */
  onStart: (input: CreateOccasion) => Promise<string | null>;
};

/**
 * Starting a function on the phone (decision 1115), as on the storefront: only what it is is asked;
 * its name, day, where and size are the family's to add now or later. Each group is a card of rows,
 * as Mela's forms are (decision 1080), and a day at home opens its own calendar.
 */
export function StartForm({ language, kind, onKind, saait, places, onStart }: StartFormProps) {
  const t = useTranslations('occasion.start');
  const kinds = useTranslations('occasion.kind');
  const [day, setDay] = useState<DayChoice>({ date: null, isOther: false });
  const [where, setWhere] = useState<WhereChoice>({
    setting: null,
    localLevelId: null,
    ward: null,
  });
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<TypedValues>({
    defaultValues: { title: '', guests: '', budget: '' },
  });

  // What's missing that the API would refuse, said here before anything is sent.
  const missing =
    kind === null
      ? t('kindNeeded')
      : where.setting === 'HOME' && where.localLevelId === null
        ? t('placeNeeded')
        : null;

  const start = handleSubmit(async ({ title, guests, budget }) => {
    const guestEstimate = countFromTyped(guests, MAX_GUEST_ESTIMATE);
    const budgetMinor = minorFromLakh(budget, MOST_LAKH);
    const badGuests = Number.isNaN(guestEstimate);
    const badBudget = Number.isNaN(budgetMinor);

    if (badGuests) {
      setError('guests', { message: t('guestsNotValid') });
    }

    if (badBudget) {
      setError('budget', { message: t('budgetNotValid') });
    }

    setProblem(missing);

    if (kind === null || missing !== null || badGuests || badBudget) {
      return;
    }

    setProblem(
      await onStart({
        kind,
        title: title.trim(),
        date: day.date,
        setting: where.setting ?? 'UNDECIDED',
        place: placeOf(where),
        guestEstimate,
        budgetMinor,
      }),
    );
  });

  return (
    <View className="gap-6">
      <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
        {t('title')}
      </Text>
      <FormGroup>
        <SelectField
          label={t('kind')}
          onChange={(value) => {
            const chosen = OCCASION_KINDS.find((each) => each === value);

            if (chosen) {
              onKind(chosen);
            }
          }}
          options={OCCASION_KINDS.map((value) => ({ value, label: kinds(value) }))}
          value={kind}
        />
        <FormField
          control={control}
          kind="itemName"
          label={t('name')}
          name="title"
          placeholder={t('namePlaceholder')}
        />
      </FormGroup>
      <WhenGroup day={day} language={language} onDay={setDay} saait={saait} />
      <WhereGroup onWhere={setWhere} places={places} where={where} />
      <FormGroup footer={t('budgetHint')}>
        <FormField
          control={control}
          kind="count"
          label={t('guests')}
          name="guests"
          placeholder={t('guestsPlaceholder')}
        />
        <FormField
          control={control}
          kind="amount"
          label={t('budget')}
          name="budget"
          placeholder={t('budgetPlaceholder')}
        />
      </FormGroup>
      {problem !== null && <Notice status="danger" title={problem} />}
      <Button isDisabled={formState.isSubmitting} onPress={() => void start()} size="lg">
        {t('submit')}
      </Button>
    </View>
  );
}
