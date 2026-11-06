'use client';

import { ArrowRotateRight, Gear } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { StatusScreen, type ErrorBoundaryProps } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect } from 'react';

import { ButtonLink } from '../../../shared/button-link';

/**
 * Inside the console's own layout, so its navigation stays. Without this, a failure on one
 * platform page fell through to the root boundary and took the whole console with it — which
 * matters most here, because the person reading it is on call and the next thing they need is
 * another page of the console.
 */
export default function PlatformError({ error, reset }: ErrorBoundaryProps) {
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
          <ButtonLink href="/platform" variant="secondary">
            <Gear aria-hidden />
            Back to the console
          </ButtonLink>
        </>
      }
      code="500"
      isFullPage={false}
      title="This page didn't load"
    >
      Nothing has been changed. The rest of the console still works, so try again in a moment.
    </StatusScreen>
  );
}
