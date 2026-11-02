import { attempt } from '@ticketpulse/api-client';

const REVOKE_DELAY_MS = 10_000;

/** The file is fetched with the session cookie, so it can't simply be a link. */
export function saveBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = name;
  link.click();
  // After the browser has picked the file up, which a click doesn't wait for.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, REVOKE_DELAY_MS);
}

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
