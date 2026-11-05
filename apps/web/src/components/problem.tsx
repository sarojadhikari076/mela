import { AlertContent, AlertDescription, AlertIndicator, AlertRoot } from '@heroui/react';

export type ProblemProps = { message: string };

/**
 * Every `attempt` failure a buyer sees comes through here. `role="alert"` makes a screen reader say
 * it as it appears: without it, someone who pressed Continue and heard nothing had no way to know
 * the server had refused.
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
