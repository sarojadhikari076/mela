'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { Button, Form, Paragraph, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, buyerDataControllerExportFor } from '@mela/api-client';
import {
  buyerDataExportSchema,
  type VerifyBuyerData,
  verifyBuyerDataSchema,
} from '@mela/contracts';
import { Announce, Problem, saveBlob } from '@mela/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../lib/browser-api';

import { CodeField, CodeSent, UNREACHABLE } from './my-data-code';

const DOWNLOADED = 'Downloaded. Ask again whenever you like.';

export type DownloadStepProps = { email: string };

export function DownloadStep({ email }: DownloadStepProps) {
  const [error, setError] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);
  const { control, handleSubmit, formState } = useForm<VerifyBuyerData>({
    resolver: zodResolver(verifyBuyerDataSchema),
    defaultValues: { email, code: '' },
  });

  async function download(body: VerifyBuyerData) {
    setError(null);

    const result = await attempt(
      () => buyerDataControllerExportFor({ client: browserApi, body }),
      UNREACHABLE,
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
      <CodeSent email={email} />
      <CodeField control={control} name="code" />
      {error && <Problem message={error} />}
      {/* A file saving is the one thing on this page with nothing on screen to show it. */}
      <Announce message={isDone ? DOWNLOADED : ''} />
      {isDone && (
        <Paragraph size="sm" className="text-success-soft-foreground">
          {DOWNLOADED}
        </Paragraph>
      )}
      <Button fullWidth isPending={formState.isSubmitting} size="lg" type="submit">
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <ArrowDownToLine aria-hidden />}
            Download my data
          </>
        )}
      </Button>
    </Form>
  );
}
