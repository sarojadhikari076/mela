'use client';

import { Button, buttonVariants } from '@heroui/react';
import { StatusScreen } from '@ticketpulse/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect } from 'react';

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
        <>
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
          <Link className={buttonVariants({ variant: 'secondary' })} href="/">
            Back to TicketPulse
          </Link>
        </>
      }
      code="500"
      isFullPage={false}
      title="This page didn't load"
    >
      It&apos;s on our side, not yours. You haven&apos;t been charged for anything you were in the
      middle of.
    </StatusScreen>
  );
}
