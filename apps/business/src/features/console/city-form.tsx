import { zodResolver } from '@hookform/resolvers/zod';
import { cityInputSchema, type CityInput, type DiscoveryCity } from '@mela/contracts';
import { FormGroup } from '@mela/native/ui/form-group';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

export type CityFormProps = {
  /** The city to change, or undefined for a new one. */
  city: DiscoveryCity | undefined;
  /** Null once saved, else why not. */
  onSave: (input: CityInput) => Promise<string | null>;
};

/** A city's fields as they stand, or a new one's, in Nepal. */
const valuesOf = (city: DiscoveryCity | undefined): CityInput =>
  city === undefined
    ? { slug: '', name: '', nameNe: '', countryCode: 'NP', timezone: 'Asia/Kathmandu' }
    : {
        slug: city.slug,
        name: city.name,
        nameNe: city.nameNe,
        countryCode: city.countryCode,
        timezone: city.timezone,
      };

/**
 * A city buyers browse by (decision 1032): its address, its names in English and Nepali, its
 * country and its timezone, checked by the API's own rules. Two groups of rows (decision 1080).
 */
export function CityForm({ city, onSave }: CityFormProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(cityInputSchema),
    defaultValues: valuesOf(city),
  });
  useDiscardGuard(formState);
  const save = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSave(values));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer="Its address on Mela, such as kathmandu.">
        <FormField control={control} kind="itemName" label="Name" name="name" />
        <FormField control={control} kind="itemName" label="Name in Nepali" name="nameNe" />
        <FormField control={control} kind="address" label="Address" name="slug" />
      </FormGroup>
      <FormGroup title="Where">
        <FormField control={control} kind="reference" label="Country code" name="countryCode" />
        <FormField control={control} kind="address" label="Timezone" name="timezone" />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting || !formState.isDirty}
        onPress={() => {
          void save();
        }}
      >
        {city === undefined ? 'Add city' : 'Save changes'}
      </Button>
    </View>
  );
}
