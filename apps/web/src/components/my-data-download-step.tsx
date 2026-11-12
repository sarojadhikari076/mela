'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { Form, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, buyerDataControllerExportFor } from '@mela/api-client';
import { buyerDataExportSchema, lookupCodeSchema, type LookupContactInput } from '@mela/contracts';
import { Announce, Problem, saveBlob, PendingButton, FieldsetUntilHydrated } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../lib/browser-api';
import { inLanguage } from '../lib/field-messages';

import { CodeField, CodeSent } from './my-data-code';

const codeFormSchema = z.object({ code: lookupCodeSchema });
const RESOLVER = zodResolver(codeFormSchema);

type CodeForm = z.infer<typeof codeFormSchema>;

export type DownloadStepProps = { contact: LookupContactInput };

export function DownloadStep({ contact }: DownloadStepProps) {
  const t = useTranslations('myData');
  const language = useLocale();
  const [error, setError] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);
  const { control, handleSubmit, formState } = useForm<CodeForm>({
    resolver: inLanguage(RESOLVER, language, () => t('errors.code')),
    defaultValues: { code: '' },
  });

  async function download({ code }: CodeForm) {
    setError(null);

    const result = await attempt(
      () => buyerDataControllerExportFor({ client: browserApi, body: { ...contact, code } }),
      t('unreachable'),
    );

    if (!result.ok) {
      setError(result.message);
      return;
    }

    // Parsed before it is saved, so a changed contract fails here rather than in the file.
    const data = buyerDataExportSchema.parse(result.data);

    saveBlob(
      'my-mela-data.json',
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    setIsDone(true);
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(download)(event)}
    >
      <FieldsetUntilHydrated>
        <CodeSent contact={contact} />
        <CodeField control={control} isTexted={'phone' in contact} name="code" />
        {error && <Problem message={error} />}
        {/* A file saving is the one thing on this page with nothing on screen to show it. */}
        <Announce message={isDone ? t('downloaded') : ''} />
        {isDone && (
          <Paragraph size="sm" className="text-success-soft-foreground">
            {t('downloaded')}
          </Paragraph>
        )}
        <PendingButton
          icon={ArrowDownToLine}
          fullWidth
          isPending={formState.isSubmitting}
          size="lg"
          type="submit"
        >
          {t('download')}
        </PendingButton>
      </FieldsetUntilHydrated>
    </Form>
  );
}
