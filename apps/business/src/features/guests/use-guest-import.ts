import { attempt, guestsControllerConfirmImport, guestsControllerPreview } from '@mela/api-client';
import { GUEST_IMPORT_MAX_BYTES, guestImportPreviewSchema } from '@mela/contracts';
import { skipToken, useQuery } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { useProblem, type Failure } from '../../shared/problem';
import { useRunningChange } from '../../shared/running-change';
import { api } from '../../shared/session';

/** A spreadsheet saved as CSV, however the app that saved it named the type. */
const CSV_TYPES = ['text/csv', 'text/comma-separated-values', 'text/plain'];

type Upload = { name: string; text: string };

/** A file from Files: its name and text, or why it can't be read; null when the picker closed. */
export type PickFile = () => Promise<{
  name: string;
  size: number;
  text: () => Promise<string>;
} | null>;

/** The phone's own picker, over Files, iCloud Drive and Google Drive (no extra module: SDK 58). */
const pickFromFiles: PickFile = async () => {
  const picked = await File.pickFileAsync({ mimeTypes: CSV_TYPES });

  return picked.canceled ? null : picked.result;
};

type CheckArgs = {
  path: { orgId: string; eventId: string };
  upload: Upload;
  ticketTypeId: string;
  sayProblem: (failure: Failure) => string;
};

/** What adding the file would do, as the server reads it: refused files throw their reason. */
async function checkFile({ path, upload, ticketTypeId, sayProblem }: CheckArgs) {
  const body = { csv: upload.text, fileName: upload.name, ticketTypeId: ticketTypeId || null };
  const answer = await attempt(() => guestsControllerPreview({ client: api, path, body }));

  if (answer.ok) {
    return guestImportPreviewSchema.parse(answer.data);
  }

  throw new Error(sayProblem(answer));
}

export type UseGuestImportArgs = {
  organizationId: string;
  eventId: string;
  /** The ticket for rows without one, at first. */
  firstTicketId: string;
  pick?: PickFile;
};

/**
 * Pick, check, then add (decisions 238 and 239): the server reads the file each time and says
 * what it would do, so what's shown is exactly that, and adding checks it all again. A key made
 * for each file keeps a repeated tap from adding anyone twice.
 */
export function useGuestImport({
  organizationId,
  eventId,
  firstTicketId,
  pick = pickFromFiles,
}: UseGuestImportArgs) {
  const t = useTranslations('guests.import');
  const sayProblem = useProblem();
  const change = useRunningChange(organizationId, eventId);
  const path = { orgId: organizationId, eventId };
  const [upload, setUpload] = useState<Upload | null>(null);
  const [clientKey, setClientKey] = useState(randomUUID);
  const [ticketTypeId, setTicketTypeId] = useState(firstTicketId);
  const [sendEmail, setSendEmail] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Keyed on the file's own key rather than its text, which can be half a megabyte.
  const checked = useQuery({
    queryKey: ['guest-import', organizationId, eventId, clientKey, ticketTypeId],
    queryFn:
      upload === null ? skipToken : () => checkFile({ path, upload, ticketTypeId, sayProblem }),
    // A refusal is about the file, and asking again won't change it.
    retry: false,
    gcTime: 0,
  });
  const preview = upload === null ? null : (checked.data ?? null);

  async function choose() {
    setProblem(null);

    const file = await pick().catch(() => 'failed' as const);

    // Closing the picker is no fault; one that couldn't open says so.
    if (file === 'failed') {
      setProblem(t('pickFailed'));
      return;
    }

    if (file === null) {
      return;
    }

    if (file.size > GUEST_IMPORT_MAX_BYTES) {
      setUpload(null);
      setProblem(t('tooLarge'));
      return;
    }

    const text = await file.text().catch(() => null);

    if (text === null) {
      setProblem(t('unreadable'));
      return;
    }

    // Together, so the check's key never pairs a new file's key with the old file.
    setClientKey(randomUUID());
    setUpload({ name: file.name, text });
  }

  async function confirm() {
    if (!upload) {
      return;
    }

    setProblem(null);
    setProblem(
      await change.send(
        () =>
          guestsControllerConfirmImport({
            client: api,
            path,
            body: {
              csv: upload.text,
              fileName: upload.name,
              ticketTypeId: ticketTypeId || null,
              clientKey,
              sendEmail,
            },
          }),
        t('added', { count: preview?.ready ?? 0, file: upload.name }),
      ),
    );
  }

  return {
    upload,
    preview,
    isChecking: checked.isFetching,
    isSaving: change.isBusy,
    problem: problem ?? checked.error?.message ?? null,
    ticketTypeId,
    setTicketTypeId,
    sendEmail,
    setSendEmail,
    choose,
    confirm,
  };
}
