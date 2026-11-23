import {
  phoneSchema,
  SMS_COUNTRY_CODES,
  SMS_DIAL_CODES,
  type DelegatePermission,
  type DelegateView,
  type NewDelegate,
  type SmsCountry,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import { FormField, Notice } from '@mela/native/ui/form-field';
import { PhoneField } from '@mela/native/ui/phone-field';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { DelegatePermissions } from './delegate-permissions';

type PersonFormValues = { name: string; phone: string; country: SmsCountry };

export type PersonFormProps = {
  /** Someone already trusted, whose permissions change; none to add someone. */
  delegate?: DelegateView;
  /** Saves it; a problem to show, or null once it's kept. */
  onAdd: (input: NewDelegate) => Promise<string | null>;
  onChange: (permissions: DelegatePermission[]) => Promise<string | null>;
};

/**
 * Someone the host trusts (decision 924): their name and their own mobile, which they prove with
 * a code, and what they may do beyond seeing the function. Someone already trusted keeps their
 * name and number; only what they may do changes.
 */
export function PersonForm({ delegate, onAdd, onChange }: PersonFormProps) {
  const t = useTranslations('family.delegates');
  const countries = useTranslations('countries');
  const [permissions, setPermissions] = useState<DelegatePermission[]>(delegate?.permissions ?? []);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<PersonFormValues>({
    defaultValues: { name: '', phone: '', country: 'NP' },
  });

  const save = handleSubmit(async ({ name, phone, country }) => {
    if (delegate) {
      setProblem(await onChange(permissions));
      return;
    }

    const typed = phone.replace(/\s/g, '');

    if (name.trim() === '') {
      setError('name', { message: t('nameError') });
      return;
    }

    if (!phoneSchema.safeParse(typed).success) {
      setError('phone', { message: t('phoneError') });
      return;
    }

    setProblem(await onAdd({ name: name.trim(), phone: typed, country, permissions }));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      {delegate === undefined && (
        <>
          <FormField autoFocus control={control} kind="name" label={t('name')} name="name" />
          <PhoneField
            control={control}
            countries={SMS_COUNTRY_CODES.map((value) => ({
              value,
              label: countries(value),
              dial: SMS_DIAL_CODES[value],
            }))}
            countryName="country"
            description={t('phoneHint')}
            label={t('phone')}
            name="phone"
          />
        </>
      )}
      <View className="gap-2">
        {/* Changing them, the sheet's own title already says what this is. */}
        {delegate === undefined && (
          <Text className="text-base font-medium text-foreground">{t('mayTitle')}</Text>
        )}
        <DelegatePermissions onChange={setPermissions} value={permissions} />
      </View>
      <Button isDisabled={formState.isSubmitting} onPress={() => void save()} size="lg">
        {delegate ? t('saveChange') : t('save')}
      </Button>
    </View>
  );
}
