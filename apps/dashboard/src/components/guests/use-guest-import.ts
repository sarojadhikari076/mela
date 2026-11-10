'use client';

import { toast } from '@heroui/react';
import { attempt, guestsControllerConfirmImport, guestsControllerPreview } from '@mela/api-client';
import {
  GUEST_IMPORT_MAX_BYTES,
  guestImportPreviewSchema,
  type GuestImportPreview,
} from '@mela/contracts';
import { useEffect, useState } from 'react';
import type { UseFormGetValues } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';

import { plural } from './guest-import-preview';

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
  const path = { orgId: organizationId, eventId };
  const [upload, setUpload] = useState<Upload | null>(null);
  const [preview, setPreview] = useState<GuestImportPreview | null>(null);
  const [clientKey, setClientKey] = useState(() => crypto.randomUUID());
  const [isChecking, setIsChecking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!upload) {
      return;
    }

    let isCurrent = true;

    async function check(file: Upload) {
      setIsChecking(true);
      setProblem(null);

      const result = await attempt(() =>
        guestsControllerPreview({
          client: browserApi,
          path,
          body: { csv: file.text, fileName: file.name, ticketTypeId: ticketTypeId || null },
        }),
      );

      if (!isCurrent) {
        return;
      }

      setIsChecking(false);

      if (result.ok) {
        setPreview(guestImportPreviewSchema.parse(result.data));
      } else {
        setPreview(null);
        setProblem(result.message);
      }
    }

    void check(upload);

    return () => {
      isCurrent = false;
    };
    // The path is rebuilt each render from props that don't change while it's open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upload, ticketTypeId]);

  async function pick(file: File) {
    setPreview(null);

    if (file.size > GUEST_IMPORT_MAX_BYTES) {
      setUpload(null);
      setProblem('Keep the file under 512 KB, or split it in two.');
      return;
    }

    setClientKey(crypto.randomUUID());
    setUpload({ name: file.name, text: await file.text() });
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
      setProblem(result.message);
      return;
    }

    const added = result.data?.guests ?? 0;

    toast.success(`${plural(added, 'guest', 'guests')} added from ${upload.name}`);
    onSaved();
  }

  return { upload, preview, isChecking, isSaving, problem, pick, confirm };
}
