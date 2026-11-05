'use client';

import { Button } from '@heroui/react';
import type { ReactNode } from 'react';

import { StatusScreen } from './status-screen.js';

/**
 * What Next.js hands an `error.tsx`. `digest` is the server's reference for a failure whose real
 * message never reaches the browser, and `reset` re-renders the part of the tree that threw.
 */
export type ErrorBoundaryProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

/** What Next.js hands a `global-error.tsx`, which replaces the document and so gets no `error`. */
export type GlobalErrorProps = Pick<ErrorBoundaryProps, 'reset'>;

export type GlobalErrorDocumentProps = {
  /** The storefront is always dark, and the dashboard follows the system. */
  isDark?: boolean;
  onRetry: () => void;
  children: ReactNode;
};

/**
 * What an app's `global-error.tsx` shows. It replaces the root layout when that fails, so it brings
 * its own document and has no theme provider. Each app passes its own reassurance.
 */
export function GlobalErrorDocument({
  isDark = false,
  onRetry,
  children,
}: GlobalErrorDocumentProps) {
  return (
    <html className={isDark ? 'dark' : undefined} lang="en-GB">
      <body className="bg-background text-foreground">
        <StatusScreen
          actions={<Button onPress={onRetry}>Try again</Button>}
          code="500"
          title="TicketPulse didn’t load"
        >
          {children}
        </StatusScreen>
      </body>
    </html>
  );
}
