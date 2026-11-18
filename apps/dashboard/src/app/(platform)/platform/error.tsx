'use client';

import { Gear } from '@gravity-ui/icons';
import type { ErrorBoundaryProps } from '@mela/ui';

import { ShellError } from '../../../shared/shell/error-screen';

/** Inside the console, so whoever is on call keeps its navigation. The console is English only. */
export default function PlatformError(props: ErrorBoundaryProps) {
  return (
    <ShellError
      {...props}
      body="Nothing has changed. Try again in a moment."
      home={{ href: '/platform', label: 'Back to the console', icon: Gear }}
      reference={(id) => `Ref ${id}`}
      retry="Try again"
      title="Couldn't load this page"
    />
  );
}
