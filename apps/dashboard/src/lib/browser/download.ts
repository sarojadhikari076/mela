import { attempt } from '@mela/api-client';
import { saveBlob } from '@mela/ui';

import type { Failure } from './use-problem';

const toFileName = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Null when it worked, or what went wrong: said by `say`, which is `useProblem` in a component
 * that has it, or else in the API's own words.
 */
export async function downloadCsv(
  name: string,
  request: Parameters<typeof attempt<unknown>>[0],
  say: (failure: Failure) => string = ({ message }) => message,
): Promise<string | null> {
  const result = await attempt(request);

  if (!result.ok) {
    return say(result);
  }

  saveBlob(
    `${toFileName(name)}.csv`,
    new Blob([String(result.data)], { type: 'text/csv;charset=utf-8' }),
  );

  return null;
}

export { saveBlob };
