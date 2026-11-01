import { AlertContent, AlertDescription, AlertIndicator, AlertRoot } from '@heroui/react';

export function Problem({ message }: { message: string }) {
  return (
    <AlertRoot status="danger">
      <AlertIndicator />
      <AlertContent>
        <AlertDescription>{message}</AlertDescription>
      </AlertContent>
    </AlertRoot>
  );
}
