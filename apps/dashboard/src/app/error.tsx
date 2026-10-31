'use client';

import {
  AlertContent,
  AlertDescription,
  AlertIndicator,
  AlertRoot,
  AlertTitle,
  Button,
} from '@heroui/react';
import { useRouter } from 'next/navigation';
import { startTransition } from 'react';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const router = useRouter();

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-4 py-16">
      <AlertRoot status="danger">
        <AlertIndicator />
        <AlertContent>
          <AlertTitle>We couldn&apos;t reach the server</AlertTitle>
          <AlertDescription>Your account is safe. Try again in a moment.</AlertDescription>
        </AlertContent>
      </AlertRoot>
      <Button
        fullWidth
        onPress={() => {
          startTransition(() => {
            router.refresh();
            reset();
          });
        }}
      >
        Try again
      </Button>
    </main>
  );
}
