import {
  organizerCheckControllerConfirm,
  organizerCheckControllerGet,
  organizerCheckControllerPrepare,
  problemMessage,
} from '@mela/api-client';
import { organizerCheckSchema, type VerificationDocumentKind } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

import type { DocumentType, PickedFile } from './check-files';

/** The organisation's check, as Mela's staff will see it. */
export const checkQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ['rupee-check', organizationId] as const,
    queryFn: async () => {
      const reply = await organizerCheckControllerGet({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return organizerCheckSchema.parse(reply.data);
    },
  });

type UploadArgs = { organizationId: string; kind: VerificationDocumentKind; file: PickedFile };

/**
 * A document straight to private storage, then the API checks it arrived whole (decision 464), as
 * the dashboard sends one; the phone reads the picked file into the body first. Null once
 * confirmed, else the API's words, or empty for "it didn't upload".
 */
export async function uploadDocument({
  organizationId,
  kind,
  file,
}: UploadArgs): Promise<string | null> {
  const path = { orgId: organizationId };
  const body = await (await fetch(file.uri)).blob();
  const { data: prepared, error } = await organizerCheckControllerPrepare({
    client: api,
    path,
    body: {
      kind,
      fileName: file.name,
      contentType: file.type as DocumentType,
      sizeBytes: file.size ?? body.size,
    },
  });

  if (!prepared) {
    return problemMessage(error, '');
  }

  const { ok } = await fetch(prepared.uploadUrl, {
    method: 'PUT',
    headers: prepared.uploadHeaders,
    body,
  });

  if (!ok) {
    return '';
  }

  const { error: problem } = await organizerCheckControllerConfirm({
    client: api,
    path: { ...path, documentId: prepared.id },
  });

  return problem ? problemMessage(problem, '') : null;
}
