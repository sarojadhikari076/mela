import { attempt } from '@ticketpulse/api-client';

/** The file is fetched with the session cookie, so it can't simply be a link. */
function saveFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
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
export async function downloadCsv(
  name: string,
  request: Parameters<typeof attempt<unknown>>[0],
): Promise<string | null> {
  const result = await attempt(request);

  if (!result.ok) {
    return result.message;
  }

  saveFile(`${toFileName(name)}.csv`, String(result.data));

  return null;
}
