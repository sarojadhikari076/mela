'use client';

import type { Route } from 'next';
import { useRouter } from 'next/navigation';

import type { StepUpKind } from '../../lib/step-up-kind';

import { StepUp } from './step-up';

export type PlatformStepUpProps = { kind: StepUpKind; back: Route };

/** The step-up screen as the console's own page, back to the refused page once it is passed. */
export function PlatformStepUp({ kind, back }: PlatformStepUpProps) {
  const router = useRouter();

  return (
    <StepUp
      kind={kind}
      onPassed={() => {
        router.replace(back);
        router.refresh();
      }}
    />
  );
}
