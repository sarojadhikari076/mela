import { AlertContent, AlertDescription, AlertIndicator, AlertRoot } from '@heroui/react';

/**
 * A failure that belongs to the whole form rather than to one field. `role="alert"` makes a screen
 * reader say it as it appears, rather than leaving someone who just saved with silence.
 */
export function FormError({ message }: { message: string }) {
  return (
    <AlertRoot role="alert" status="danger">
      <AlertIndicator />
      <AlertContent>
        <AlertDescription>{message}</AlertDescription>
      </AlertContent>
    </AlertRoot>
  );
}
