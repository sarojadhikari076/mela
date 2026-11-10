type Reply = { response?: Response; error?: unknown };

/** A missing response means the network failed, which is when scanning carries on offline. */
export const isUnreachable = ({ response }: Reply) => !response || response.status >= 500;

export function problemOf({ error, response }: Reply): string {
  const title = (error as { title?: string } | undefined)?.title;

  return title ?? `The server said no (${String(response?.status ?? 0)}).`;
}
