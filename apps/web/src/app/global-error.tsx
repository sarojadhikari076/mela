'use client';

import './globals.css';

/** Replaces the root layout when that fails, so it brings its own document and has no theme. */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en-GB" className="dark">
      <body className="bg-background text-foreground">
        <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-4 py-16">
          <p className="text-sm font-medium text-muted">Error 500</p>
          <h1 className="text-3xl font-bold">TicketPulse didn&apos;t load</h1>
          <p className="text-muted">
            It&apos;s on our side, not yours. You haven&apos;t been charged for anything you were in
            the middle of.
          </p>
          <button
            className="self-start rounded-md bg-accent px-4 py-2 font-medium text-accent-foreground"
            type="button"
            onClick={reset}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
