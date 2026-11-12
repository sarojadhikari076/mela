'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Input, Label, ListBox, Select, TextField, toast } from '@heroui/react';
import {
  attempt,
  platformDiscoveryControllerAddCity,
  platformDiscoveryControllerChangeCity,
} from '@mela/api-client';
import { cityInputSchema, type CityInput, type PlatformDiscovery } from '@mela/contracts';
import { PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../../lib/browser/browser-api';
import { useProblem } from '../../../lib/browser/use-problem';

const NEW_CITY = 'new';
const BLANK: CityInput = { slug: '', name: '', nameNe: '', countryCode: '', timezone: '' };
const FIELDS: { key: keyof CityInput; label: string; hint?: string }[] = [
  { key: 'name', label: 'Name in English' },
  { key: 'nameNe', label: 'Name in Nepali' },
  { key: 'slug', label: 'Address', hint: 'melatickets.com/cities/<address>, which never changes' },
  { key: 'countryCode', label: 'Country code', hint: 'Two letters, such as NP or AU' },
  { key: 'timezone', label: 'Timezone', hint: 'Such as Asia/Kathmandu' },
];

type CityFieldsProps = {
  values: CityInput;
  errors: Partial<Record<keyof CityInput, string>>;
  isDisabled: boolean;
  /** A city's address is fixed once it exists, because links to its page use it. */
  isNew: boolean;
  onChange: (values: CityInput) => void;
};

function CityFields({ values, errors, isDisabled, isNew, onChange }: CityFieldsProps) {
  return (
    <>
      {FIELDS.map(({ key, label, hint }) => (
        <TextField
          key={key}
          isDisabled={isDisabled || (key === 'slug' && !isNew)}
          isInvalid={errors[key] !== undefined}
          value={values[key]}
          onChange={(value) => {
            onChange({ ...values, [key]: value });
          }}
        >
          <Label>{label}</Label>
          <Input />
          {(errors[key] ?? hint) && (
            <span className={`text-sm ${errors[key] ? 'text-danger' : 'text-muted'}`}>
              {errors[key] ?? hint}
            </span>
          )}
        </TextField>
      ))}
    </>
  );
}

type CityPickerProps = {
  cities: PlatformDiscovery['cities'];
  chosen: string;
  isDisabled: boolean;
  onChoose: (id: string) => void;
};

/** A new city, or one to change. */
function CityPicker({ cities, chosen, isDisabled, onChoose }: CityPickerProps) {
  return (
    <Select
      isDisabled={isDisabled}
      value={chosen}
      onChange={(key) => {
        if (typeof key === 'string') {
          onChoose(key);
        }
      }}
    >
      <Label>City</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id={NEW_CITY} textValue="A new city">
            A new city
          </ListBox.Item>
          {cities.map((city) => (
            <ListBox.Item key={city.id} id={city.id} textValue={city.name}>
              {city.name} · {city.nameNe} · {city.countryCode}
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export type CityEditorProps = { cities: PlatformDiscovery['cities']; canEdit: boolean };

/** Adds a city, or changes one's names, country or timezone. An address stays as it was made. */
export function CityEditor({ cities, canEdit }: CityEditorProps) {
  const router = useRouter();
  const sayProblem = useProblem();
  const [chosen, setChosen] = useState(NEW_CITY);
  const [values, setValues] = useState<CityInput>(BLANK);
  const [errors, setErrors] = useState<Partial<Record<keyof CityInput, string>>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function choose(id: string) {
    const city = cities.find((each) => each.id === id);

    setChosen(id);
    setErrors({});
    setValues(
      city
        ? {
            slug: city.slug,
            name: city.name,
            nameNe: city.nameNe,
            countryCode: city.countryCode,
            timezone: city.timezone,
          }
        : BLANK,
    );
  }

  async function save() {
    const parsed = cityInputSchema.safeParse(values);

    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map(({ path, message }) => [String(path[0]), message]),
        ),
      );
      return;
    }

    setErrors({});
    setProblem(null);
    setIsSaving(true);

    const result = await attempt(() =>
      chosen === NEW_CITY
        ? platformDiscoveryControllerAddCity({ client: browserApi, body: parsed.data })
        : platformDiscoveryControllerChangeCity({
            client: browserApi,
            path: { id: chosen },
            body: parsed.data,
          }),
    );

    setIsSaving(false);

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    toast.success(chosen === NEW_CITY ? `Added ${parsed.data.name}` : `Saved ${parsed.data.name}`);
    choose(NEW_CITY);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {problem && <Problem message={problem} />}
      <CityPicker chosen={chosen} cities={cities} isDisabled={!canEdit} onChoose={choose} />
      <CityFields
        errors={errors}
        isDisabled={!canEdit}
        isNew={chosen === NEW_CITY}
        values={values}
        onChange={setValues}
      />
      {canEdit && (
        <PendingButton
          className="self-start"
          icon={FloppyDisk}
          isPending={isSaving}
          onPress={() => void save()}
        >
          {chosen === NEW_CITY ? 'Add the city' : 'Save the city'}
        </PendingButton>
      )}
    </div>
  );
}
