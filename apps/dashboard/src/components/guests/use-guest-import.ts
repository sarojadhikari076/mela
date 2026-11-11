'use client';

import { toast } from '@heroui/react';
import { attempt, guestsControllerConfirmImport, guestsControllerPreview } from '@mela/api-client';
import { GUEST_IMPORT_MAX_BYTES, guestImportPreviewSchema } from '@mela/contracts';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { UseFormGetValues } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

export type Choices = { ticketTypeId: string; sendEmail: boolean };
type Upload = { name: string; text: string };

export type UseGuestImportArgs = {
  organizationId: string;
  eventId: string;
  ticketTypeId: string;
  getValues: UseFormGetValues<Choices>;
  onSaved: () => void;
};

export function useGuestImport({
  organizationId,
  eventId,
  ticketTypeId,
  getValues,
  onSaved,
}: UseGuestImportArgs) {
  const t = useTranslations('guest.import');
  const sayProblem = useProblem();
  const path = { orgId: organizationId, eventId };
  const [upload, setUpload] = useState<Upload | null>(null);
  const [clientKey, setClientKey] = useState(() => crypto.randomUUID());
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  /*
   * The server reads the file and says what it would add. Keyed on the upload's own key rather
   * than its text, which can be half a megabyte, and asked again when the ticket changes.
   */
  const checked = useQuery({
    queryKey: ['guest-import-preview', organizationId, eventId, clientKey, ticketTypeId],
    queryFn:
      upload === null
        ? skipToken
        : async () => {
            const result = await attempt(() =>
              guestsControllerPreview({
                client: browserApi,
                path,
                body: {
                  csv: upload.text,
                  fileName: upload.name,
                  ticketTypeId: ticketTypeId || null,
                },
              }),
            );

            if (!result.ok) {
              throw new Error(sayProblem(result));
            }

            return guestImportPreviewSchema.parse(result.data);
          },
    // A refusal is about the file, and asking again won't change it.
    retry: false,
  });
  const preview = upload === null ? null : (checked.data ?? null);

  async function pick(file: File) {
    setProblem(null);

    if (file.size > GUEST_IMPORT_MAX_BYTES) {
      setUpload(null);
      setProblem(t('tooLarge'));
      return;
    }

    const text = await file.text();

    // Together, so the preview's key never pairs a new upload's key with the old file.
    setClientKey(crypto.randomUUID());
    setUpload({ name: file.name, text });
  }

  async function confirm() {
    if (!upload) {
      return;
    }

    setIsSaving(true);
    setProblem(null);

    const result = await attempt(() =>
      guestsControllerConfirmImport({
        client: browserApi,
        path,
        body: {
          csv: upload.text,
          fileName: upload.name,
          ticketTypeId: getValues('ticketTypeId') || null,
          clientKey,
          sendEmail: getValues('sendEmail'),
        },
      }),
    );

    setIsSaving(false);

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    toast.success(t('added', { count: result.data?.guests ?? 0, file: upload.name }));
    onSaved();
  }

  return {
    upload,
    preview,
    isChecking: checked.isFetching,
    isSaving,
    problem: problem ?? checked.error?.message ?? null,
    pick,
    confirm,
  };
}
