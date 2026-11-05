'use client';

import { GlobalErrorDocument } from '@ticketpulse/ui';

import './globals.css';

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <GlobalErrorDocument onRetry={reset}>
      Your account is safe. Try again in a moment.
    </GlobalErrorDocument>
  );
}
