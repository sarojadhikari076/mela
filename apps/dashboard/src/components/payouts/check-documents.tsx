'use client';

import { ArrowUpFromLine, CircleCheckFill, FileText } from '@gravity-ui/icons';
import { Button, Paragraph, Spinner, toast } from '@heroui/react';
import {
  organizerCheckControllerConfirm,
  organizerCheckControllerPrepare,
  problemMessage,
} from '@mela/api-client';
import {
  VERIFICATION_DOCUMENT_MAX_BYTES,
  VERIFICATION_DOCUMENT_TYPES,
  type OrganizerCheck,
  type OrganizerKind,
  type VerificationDocumentKind,
} from '@mela/contracts';
import { formatDateIn } from '@mela/i18n';
import { useRouter } from 'next/navigation';
import { useLocale, useTimeZone, useTranslations } from 'next-intl';
import { useState } from 'react';
import { FileTrigger } from 'react-aria-components';

import { browserApi } from '../../lib/browser/browser-api';

const NEEDED: Record<OrganizerKind, readonly VerificationDocumentKind[]> = {
  INDIVIDUAL: ['IDENTITY', 'PAN_CERTIFICATE', 'BANK_PROOF'],
  COMPANY: ['COMPANY_REGISTRATION', 'PAN_CERTIFICATE', 'BANK_PROOF'],
};

function isAccepted(type: string): type is (typeof VERIFICATION_DOCUMENT_TYPES)[number] {
  return (VERIFICATION_DOCUMENT_TYPES as readonly string[]).includes(type);
}

type UploadArgs = { organizationId: string; kind: VerificationDocumentKind; file: File };

/** Straight to private storage, then the API checks the file arrived whole (decision 464). */
async function upload({ organizationId, kind, file }: UploadArgs): Promise<string | null> {
  const path = { orgId: organizationId };
  const { data: prepared, error } = await organizerCheckControllerPrepare({
    client: browserApi,
    path,
    body: { kind, fileName: file.name, contentType: file.type as never, sizeBytes: file.size },
  });

  if (!prepared) {
    return problemMessage(error, '');
  }

  const { ok } = await fetch(prepared.uploadUrl, {
    method: 'PUT',
    headers: prepared.uploadHeaders,
    body: file,
  });

  if (!ok) {
    return '';
  }

  const { error: problem } = await organizerCheckControllerConfirm({
    client: browserApi,
    path: { ...path, documentId: prepared.id },
  });

  return problem ? problemMessage(problem, '') : null;
}

export type CheckDocumentsProps = {
  organizationId: string;
  check: OrganizerCheck;
  canEdit: boolean;
};

/** One row per document the organiser's kind needs, newest upload of each shown. */
export function CheckDocuments({ organizationId, check, canEdit }: CheckDocumentsProps) {
  const t = useTranslations('payoutCheck');
  const language = useLocale();
  const timeZone = useTimeZone();
  const router = useRouter();
  const [busy, setBusy] = useState<VerificationDocumentKind | null>(null);

  async function add(kind: VerificationDocumentKind, file: File) {
    if (!isAccepted(file.type)) {
      toast.danger(t('documents.wrongType'));
      return;
    }

    if (file.size > VERIFICATION_DOCUMENT_MAX_BYTES) {
      toast.danger(t('documents.tooBig'));
      return;
    }

    setBusy(kind);

    const failure = await upload({ organizationId, kind, file });

    setBusy(null);

    if (failure !== null) {
      toast.danger(failure || t('documents.failed'));
      return;
    }

    toast.success(t('documents.added'));
    router.refresh();
  }

  return (
    <ul className="flex flex-col divide-y divide-separator rounded-xl border border-separator">
      {NEEDED[check.kind].map((kind) => {
        const document = check.documents.find((candidate) => candidate.kind === kind);

        return (
          <li key={kind} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex min-w-0 items-start gap-3">
              {document ? (
                <CircleCheckFill aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
              ) : (
                <FileText aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
              )}
              <div className="min-w-0">
                <Paragraph className="font-medium" size="sm">
                  {t(`documents.kinds.${kind}`)}
                </Paragraph>
                <Paragraph className="truncate text-muted" size="xs">
                  {document
                    ? t('documents.uploaded', {
                        file: document.fileName,
                        date: formatDateIn(document.uploadedAt, { language, timeZone }),
                      })
                    : t(`documents.hints.${kind}`)}
                </Paragraph>
              </div>
            </div>
            {canEdit && (
              <FileTrigger
                acceptedFileTypes={[...VERIFICATION_DOCUMENT_TYPES]}
                onSelect={(files) => {
                  const file = files?.[0];

                  if (file) {
                    void add(kind, file);
                  }
                }}
              >
                <Button isDisabled={busy !== null} size="sm" variant="secondary">
                  {busy === kind ? <Spinner size="sm" /> : <ArrowUpFromLine aria-hidden />}
                  {document ? t('documents.replace') : t('documents.add')}
                </Button>
              </FileTrigger>
            )}
          </li>
        );
      })}
    </ul>
  );
}
