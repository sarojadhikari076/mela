'use client';

import { ArrowRotateRight, House } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { StatusScreen } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect } from 'react';

import { ButtonLink } from '../../components/button-link';

/** Inside the shell, so the sidebar stays and a broken page never strands anyone. */
export default function AppError({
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
        <>
          <Button
            onPress={() => {
              startTransition(() => {
                router.refresh();
                reset();
              });
            }}
          >
            <ArrowRotateRight aria-hidden />
            Try again
          </Button>
          <ButtonLink href="/" variant="secondary">
            <House aria-hidden />
            Back to home
          </ButtonLink>
        </>
      }
      code="500"
      isFullPage={false}
      title="This page didn't load"
    >
      Nothing has been lost. It&apos;s usually a short interruption, so try again in a moment.
    </StatusScreen>
  );
}
