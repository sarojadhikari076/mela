/** An API call's answer as either door's client gives it: no `response` means it wasn't reached. */
type Reply = { response?: { status: number } | undefined; error?: unknown };

/** A missing response means the network failed, which is when scanning carries on offline. */
export const isUnreachable = ({ response }: Reply) => !response || response.status >= 500;

/** The API's own words for a refusal, which it writes in English; else `fallback`, given the status. */
export function problemOf(
  { error, response }: Reply,
  fallback: (status: number) => string,
): string {
  const title = (error as { title?: string } | undefined)?.title;

  return title ?? fallback(response?.status ?? 0);
}
