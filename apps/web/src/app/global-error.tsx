'use client';

import { GlobalErrorDocument, type GlobalErrorProps } from '@ticketpulse/ui';

import './globals.css';

export default function GlobalError({ reset }: GlobalErrorProps) {
  return (
    <GlobalErrorDocument isDark onRetry={reset}>
      It’s on our side, not yours. You haven’t been charged for anything you were in the middle of.
    </GlobalErrorDocument>
  );
}
