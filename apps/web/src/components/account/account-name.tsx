'use client';

import { Button } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { FieldsetUntilHydrated, Form, FormTextField, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { saveBuyerName } from '../../lib/buyer-auth';

type NameForm = { name: string };

type EditorProps = { name: string; onSaved: () => void; onCancel: () => void };

function NameEditor({ name, onSaved, onCancel }: EditorProps) {
  const t = useTranslations('account.page');
  const [error, setError] = useState<string | null>(null);
  const resolver = zodResolver(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, { error: t('nameError') })
        .max(120),
    }),
  );
  const { control, handleSubmit, formState } = useForm<NameForm>({
    resolver,
    defaultValues: { name },
  });

  async function save(values: NameForm) {
    setError(null);

    const answer = await saveBuyerName(values.name.trim()).catch(() => null);

    if (answer?.error === null) {
      onSaved();
    } else {
      setError(t('saveFailed'));
    }
  }

  return (
    <Form
      className="flex flex-col gap-3"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(save)(event)}
    >
      <FieldsetUntilHydrated>
        <FormTextField
          autoComplete="name"
          control={control}
          description={t('nameLead')}
          label={t('name')}
          name="name"
        />
        {error && <Problem message={error} />}
        <div className="flex gap-2">
          <Button isPending={formState.isSubmitting} size="sm" type="submit">
            {t('save')}
          </Button>
          <Button size="sm" variant="tertiary" onPress={onCancel}>
            {t('cancel')}
          </Button>
        </div>
      </FieldsetUntilHydrated>
    </Form>
  );
}

export type AccountNameProps = { name: string; onSaved: () => void };

/** The name organisers and families see, and a way to change it in place. */
export function AccountName({ name, onSaved }: AccountNameProps) {
  const t = useTranslations('account.page');
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    return (
      <NameEditor
        name={name}
        onCancel={() => {
          setIsEditing(false);
        }}
        onSaved={() => {
          setIsEditing(false);
          onSaved();
        }}
      />
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm text-muted">{t('name')}</span>
        {name === '' ? (
          <span className="text-muted">{t('noName')}</span>
        ) : (
          <span className="truncate font-medium">{name}</span>
        )}
      </div>
      <Button
        size="sm"
        variant="tertiary"
        onPress={() => {
          setIsEditing(true);
        }}
      >
        {name === '' ? t('addName') : t('editName')}
      </Button>
    </div>
  );
}
