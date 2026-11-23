import { VERIFICATION_DOCUMENT_MAX_BYTES, VERIFICATION_DOCUMENT_TYPES } from '@mela/contracts';

/** A file picked from Files: where it is on the phone, its name, type and size. */
export type PickedFile = { uri: string; name: string; type: string | null; size: number | null };

export type DocumentType = (typeof VERIFICATION_DOCUMENT_TYPES)[number];

const isAccepted = (type: string | null): type is DocumentType =>
  VERIFICATION_DOCUMENT_TYPES.some((accepted) => accepted === type);

/** Why a picked file can't be sent, before anything is uploaded: its type, or its size. */
export function fileProblem(file: PickedFile): 'wrongType' | 'tooBig' | null {
  if (!isAccepted(file.type)) {
    return 'wrongType';
  }

  return file.size !== null && file.size > VERIFICATION_DOCUMENT_MAX_BYTES ? 'tooBig' : null;
}
