'use client';

import { Button } from '@heroui/react';
import { StatusScreen, type ErrorBoundaryProps } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect } from 'react';

/** At a gate, in the dark, with a queue waiting: say what to do and nothing else. */
export default function ErrorPage({ error, reset }: ErrorBoundaryProps) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusScreen
      id="main"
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
      title="The scanner stopped"
    >
      Nothing you scanned is lost. Try again, and sign in again if it keeps happening.
    </StatusScreen>
  );
}
