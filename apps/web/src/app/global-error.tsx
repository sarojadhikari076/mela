'use client';

import { GlobalErrorDocument } from '@ticketpulse/ui';

import './globals.css';

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <GlobalErrorDocument isDark onRetry={reset}>
      It’s on our side, not yours. You haven’t been charged for anything you were in the middle of.
    </GlobalErrorDocument>
  );
}
