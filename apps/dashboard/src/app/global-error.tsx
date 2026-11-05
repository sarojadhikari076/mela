'use client';

import { GlobalErrorDocument, type GlobalErrorProps } from '@ticketpulse/ui';

import './globals.css';

export default function GlobalError({ reset }: GlobalErrorProps) {
  return (
    <GlobalErrorDocument onRetry={reset}>
      Your account is safe. Try again in a moment.
    </GlobalErrorDocument>
  );
}
