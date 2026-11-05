import { AlertContent, AlertDescription, AlertIndicator, AlertRoot } from '@heroui/react';

export type ProblemProps = { message: string };

/**
 * Something the person just did has failed, said once for the whole form or page rather than
 * against one field. Every `attempt` failure in both apps comes through here, carrying the API's
 * own words from an RFC 9457 problem (doc 08), which is where the name comes from.
 *
 * `role="alert"` makes a screen reader say it as it appears: without it, someone who pressed Save
 * or Continue and heard nothing had no way to know the server had refused.
 */
export function Problem({ message }: ProblemProps) {
  return (
    <AlertRoot role="alert" status="danger">
      <AlertIndicator />
      <AlertContent>
        <AlertDescription>{message}</AlertDescription>
      </AlertContent>
    </AlertRoot>
  );
}
