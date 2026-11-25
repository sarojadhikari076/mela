'use client';

import {
  Button,
  Description,
  FieldError,
  Input,
  Label,
  ListBox,
  Select,
  TextField,
} from '@heroui/react';
import {
  MAX_GUEST_ESTIMATE,
  OCCASION_KINDS,
  OCCASION_TITLE_MAX_LENGTH,
  type OccasionKind,
  type OccasionSetting,
  type Place,
} from '@mela/contracts';
import { Form, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DayField } from './day-field';
import { PlaceFields } from './place-fields';
import { usePlaces } from './use-places';

/** A function's details as the family gives them, and as the API takes them. */
export type FunctionDetails = {
  kind: OccasionKind;
  title: string;
  date: string | null;
  setting: OccasionSetting;
  place: Place | null;
  guestEstimate: number | null;
  budgetMinor: number | null;
};

const PAISA_IN_LAKH = 100_000 * 100;
const MOST_LAKH = 10_000;

const isKind = (value: unknown): value is OccasionKind =>
  (OCCASION_KINDS as readonly unknown[]).includes(value);

/** "8.5" lakh as paisa, or null for an empty box; NaN for anything that isn't a sum. */
function lakhToMinor(typed: string): number | null {
  const trimmed = typed.trim();

  if (trimmed === '') {
    return null;
  }

  const lakh = Number(trimmed);

  return Number.isFinite(lakh) && lakh >= 0 && lakh <= MOST_LAKH
    ? Math.round(lakh * PAISA_IN_LAKH)
    : Number.NaN;
}

function guestsOf(typed: string): number | null {
  const trimmed = typed.trim();

  if (trimmed === '') {
    return null;
  }

  const count = Number(trimmed);

  return Number.isInteger(count) && count >= 1 && count <= MAX_GUEST_ESTIMATE ? count : Number.NaN;
}

const typedLakh = (minor: number | null) => (minor === null ? '' : String(minor / PAISA_IN_LAKH));

/** The form as typed: the sums as the boxes hold them, until they are read as numbers. */
type Draft = Omit<FunctionDetails, 'kind' | 'guestEstimate' | 'budgetMinor'> & {
  kind: OccasionKind | null;
  guests: string;
  budget: string;
};

const NEW_FUNCTION: Draft = {
  kind: null,
  title: '',
  date: null,
  setting: 'UNDECIDED',
  place: null,
  guests: '',
  budget: '',
};

function draftOf(initial: FunctionDetails | undefined): Draft {
  if (!initial) {
    return NEW_FUNCTION;
  }

  const { guestEstimate, budgetMinor, ...rest } = initial;

  return {
    ...rest,
    guests: guestEstimate === null ? '' : String(guestEstimate),
    budget: typedLakh(budgetMinor),
  };
}

/** What a draft still lacks, field by field. */
function problemsOf(draft: Draft) {
  return {
    kind: draft.kind === null,
    place: draft.setting === 'HOME' && draft.place === null,
    guests: Number.isNaN(guestsOf(draft.guests)),
    budget: Number.isNaN(lakhToMinor(draft.budget)),
  };
}

/** The details a draft with no problems stands for. */
function detailsOf(draft: Draft, kind: OccasionKind): FunctionDetails {
  return {
    kind,
    title: draft.title.trim(),
    date: draft.date,
    setting: draft.setting,
    place: draft.setting === 'HOME' ? draft.place : null,
    guestEstimate: guestsOf(draft.guests),
    budgetMinor: lakhToMinor(draft.budget),
  };
}

type KindFieldProps = {
  value: OccasionKind | null;
  isInvalid: boolean;
  onChange: (kind: OccasionKind) => void;
};

function KindField({ value, isInvalid, onChange }: KindFieldProps) {
  const t = useTranslations('functions');

  return (
    <Select
      fullWidth
      isInvalid={isInvalid}
      isRequired
      placeholder={t('form.choose')}
      validationBehavior="aria"
      value={value}
      onChange={(key) => {
        if (isKind(key)) {
          onChange(key);
        }
      }}
    >
      <Label>{t('form.kind')}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {OCCASION_KINDS.map((kind) => (
            <ListBox.Item key={kind} id={kind} textValue={t(`kind.${kind}`)}>
              {t(`kind.${kind}`)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

type Sizes = { guests?: string; budget?: string };

type SizeFieldsProps = {
  guests: string;
  budget: string;
  isGuestsInvalid: boolean;
  isBudgetInvalid: boolean;
  onChange: (sizes: Sizes) => void;
};

/** Roughly how many guests and how much, side by side, the budget in lakh as families say it. */
function SizeFields({
  guests,
  budget,
  isGuestsInvalid,
  isBudgetInvalid,
  onChange,
}: SizeFieldsProps) {
  const t = useTranslations('functions.form');

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextField
        isInvalid={isGuestsInvalid}
        value={guests}
        onChange={(typed) => {
          onChange({ guests: typed });
        }}
      >
        <Label>{t('guests')}</Label>
        <Input inputMode="numeric" />
        <FieldError />
      </TextField>
      <TextField
        isInvalid={isBudgetInvalid}
        value={budget}
        onChange={(typed) => {
          onChange({ budget: typed });
        }}
      >
        <Label>{t('budget')}</Label>
        <Input inputMode="decimal" />
        <Description>{t('budgetHint')}</Description>
      </TextField>
    </div>
  );
}

export type FunctionFormProps = {
  initial?: FunctionDetails;
  /** Once started, the kind shaped the ceremonies and stays. */
  isKindFixed?: boolean;
  /** A palace booking's function: its day and place are the venue's (decision 1112). */
  isVenueBooked?: boolean;
  submitLabel: string;
  /** Says what went wrong, or null once it is saved. */
  onSubmit: (details: FunctionDetails) => Promise<string | null>;
};

/**
 * Starting a function takes a minute (doc 24): the kind, a name if they like, the day, where,
 * and roughly how many guests and how much. Only the kind is asked; a home asks its municipality.
 */
export function FunctionForm({
  initial,
  isKindFixed = false,
  isVenueBooked = false,
  submitLabel,
  onSubmit,
}: FunctionFormProps) {
  const t = useTranslations('functions.form');
  const book = usePlaces();
  const [draft, setDraft] = useState(() => draftOf(initial));
  const [isChecked, setChecked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);
  const problems = problemsOf(draft);
  const shown = (field: keyof typeof problems) => isChecked && problems[field];
  const change = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };

  async function submit() {
    setChecked(true);
    setProblem(null);

    if (draft.kind === null || Object.values(problems).some(Boolean)) {
      return;
    }

    setPending(true);
    setProblem(await onSubmit(detailsOf(draft, draft.kind)));
    setPending(false);
  }

  return (
    <Form
      className="flex flex-col gap-5"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {!isKindFixed && (
        <KindField
          isInvalid={shown('kind')}
          value={draft.kind}
          // A saait day of one kind needn't be one of another's.
          onChange={(kind) => {
            change({ kind, date: null });
          }}
        />
      )}
      <TextField
        maxLength={OCCASION_TITLE_MAX_LENGTH}
        value={draft.title}
        onChange={(title) => {
          change({ title });
        }}
      >
        <Label>{t('title')}</Label>
        <Input autoComplete="off" />
        <Description>{t('titleHint')}</Description>
      </TextField>
      {isVenueBooked ? (
        <Description>{t('venueSets')}</Description>
      ) : (
        <>
          <DayField
            kind={draft.kind}
            value={draft.date}
            onChange={(date) => {
              change({ date });
            }}
          />
          <PlaceFields
            book={book}
            isPlaceInvalid={shown('place')}
            place={draft.place}
            setting={draft.setting}
            onPlace={(place) => {
              change({ place });
            }}
            onSetting={(setting) => {
              change({ setting });
            }}
          />
        </>
      )}
      <SizeFields
        budget={draft.budget}
        guests={draft.guests}
        isBudgetInvalid={shown('budget')}
        isGuestsInvalid={shown('guests')}
        onChange={change}
      />
      {problem && <Problem message={problem} />}
      <Button fullWidth isPending={isPending} size="lg" type="submit">
        {submitLabel}
      </Button>
    </Form>
  );
}
