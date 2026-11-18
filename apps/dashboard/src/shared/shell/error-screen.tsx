'use client';

import { ArrowRotateRight } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { StatusScreen, type ErrorBoundaryProps } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import {
  startTransition,
  useEffect,
  type ComponentType,
  type ReactNode,
  type SVGProps,
} from 'react';

import { ButtonLink } from '../button-link';

export type ShellErrorProps = ErrorBoundaryProps & {
  title: string;
  body: ReactNode;
  retry: string;
  /** Where the second button goes: the shell's own home. */
  home: { href: Route; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };
  /** The digest, as support reads it. */
  reference?: (id: string) => string;
};

/** A page's failure inside a shell (decision 745): the navigation stays, with a retry and home. */
export function ShellError({ error, reset, title, body, retry, home, reference }: ShellErrorProps) {
  const router = useRouter();
  const { icon: HomeIcon } = home;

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
            {retry}
          </Button>
          <ButtonLink href={home.href} variant="secondary">
            <HomeIcon aria-hidden />
            {home.label}
          </ButtonLink>
        </>
      }
      code="500"
      isFullPage={false}
      {...(error.digest !== undefined && reference && { reference: reference(error.digest) })}
      title={title}
    >
      {body}
    </StatusScreen>
  );
}
