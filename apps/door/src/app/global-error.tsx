'use client';

import { GlobalErrorDocument, type GlobalErrorProps } from '@ticketpulse/ui';

import './globals.css';

export default function GlobalError({ reset }: GlobalErrorProps) {
  return (
    <GlobalErrorDocument onRetry={reset}>
      Nothing you scanned is lost. Try again, and sign in again if it keeps happening.
    </GlobalErrorDocument>
  );
}
