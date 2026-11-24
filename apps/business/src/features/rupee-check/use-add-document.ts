import type { VerificationDocumentKind } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { getDocumentAsync } from 'expo-document-picker';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { checkQuery, uploadDocument } from './check-calls';
import { fileProblem } from './check-files';

/**
 * A document for the check from Files (decision 1027): a JPEG, PNG or PDF, refused before upload
 * when it's the wrong type or over 10 MB, then sent and confirmed, and the check read again.
 */
export function useAddDocument(orgId: string) {
  const t = useTranslations('payoutCheck');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState<VerificationDocumentKind | null>(null);
  const reread = () => queryClient.invalidateQueries({ queryKey: checkQuery(orgId).queryKey });

  const add = async (kind: VerificationDocumentKind) => {
    const picked = await getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'application/pdf'],
      copyToCacheDirectory: true,
    });
    const asset = picked.canceled ? undefined : picked.assets[0];

    if (asset === undefined) {
      return;
    }

    const file = {
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType ?? null,
      size: asset.size ?? null,
    };
    const refused = fileProblem(file);

    if (refused !== null) {
      toast.show({ variant: 'danger', label: t(`documents.${refused}`) });

      return;
    }

    setUploading(kind);
    const failure = await uploadDocument({ organizationId: orgId, kind, file }).catch(() => '');

    setUploading(null);
    await reread();
    toast.show(
      failure === null
        ? { variant: 'success', label: t('documents.added') }
        : { variant: 'danger', label: failure || t('documents.failed') },
    );
  };

  return { uploading, add };
}
