import { AlertContent, AlertDescription, AlertIndicator, AlertRoot } from '@heroui/react';

/** A failure that belongs to the whole form rather than to one field. */
export function FormError({ message }: { message: string }) {
  return (
    <AlertRoot status="danger">
      <AlertIndicator />
      <AlertContent>
        <AlertDescription>{message}</AlertDescription>
      </AlertContent>
    </AlertRoot>
  );
}
