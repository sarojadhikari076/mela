'use client';

import { Button } from '@heroui/react';
import { StatusScreen } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect } from 'react';

/** Outside the shell, so this catches a failure in the sign-in pages or the shell itself. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusScreen
      actions={
        <Button
          onPress={() => {
            startTransition(() => {
              router.refresh();
              reset();
            });
          }}
        >
          Try again
        </Button>
      }
      code="500"
      title="We couldn't reach the server"
    >
      Your account is safe. Try again in a moment.
    </StatusScreen>
  );
}
