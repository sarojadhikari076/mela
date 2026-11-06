import { attempt } from '@ticketpulse/api-client';
import { saveBlob } from '@ticketpulse/ui';

const toFileName = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Null when it worked, or what went wrong. */
export async function downloadCsv(
  name: string,
  request: Parameters<typeof attempt<unknown>>[0],
): Promise<string | null> {
  const result = await attempt(request);

  if (!result.ok) {
    return result.message;
  }

  saveBlob(
    `${toFileName(name)}.csv`,
    new Blob([String(result.data)], { type: 'text/csv;charset=utf-8' }),
  );

  return null;
}

export { saveBlob };
