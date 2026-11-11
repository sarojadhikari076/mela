'use client';

import { Button } from '@heroui/react';
import { useEffect, type ReactNode } from 'react';

import { StatusScreen } from './status-screen.js';

export type ErrorScreenProps = {
  error: Error;
  title: string;
  /** What to do now, in the page's language. */
  children: ReactNode;
  retry: string;
  /** Each app's own way to try again, such as refreshing its router before `reset`. */
  onRetry: () => void;
};

/**
 * The 500 screen an app's error boundary shows, in its reader's language: one sentence and one
 * way to try again. The error is logged here, so a boundary can't forget to.
 */
export function ErrorScreen({ error, title, children, retry, onRetry }: ErrorScreenProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusScreen
      actions={<Button onPress={onRetry}>{retry}</Button>}
      code="500"
      id="main"
      title={title}
    >
      {children}
    </StatusScreen>
  );
}
