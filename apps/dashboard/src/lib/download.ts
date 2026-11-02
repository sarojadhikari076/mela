import { attempt, promoCodesControllerExportCodes } from '@ticketpulse/api-client';
import type { ExportPromoCodesQuery } from '@ticketpulse/contracts';

import { browserApi } from './browser-api';

/** The file is fetched with the session cookie, so it can't simply be a link. */
export function saveFile(name: string, text: string, type = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');

  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

const toFileName = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Null when it worked, or what went wrong. */
export async function downloadPromoCodes(
  path: { orgId: string; eventId: string },
  query: Partial<ExportPromoCodesQuery>,
  name: string,
): Promise<string | null> {
  const result = await attempt(() =>
    promoCodesControllerExportCodes({ client: browserApi, path, query, parseAs: 'text' }),
  );

  if (!result.ok) {
    return result.message;
  }

  saveFile(`promo-codes-${toFileName(name)}.csv`, String(result.data));

  return null;
}
