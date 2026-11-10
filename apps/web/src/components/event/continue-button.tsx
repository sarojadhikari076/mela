'use client';

import { ArrowRight } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { Shown, swapFrom } from '@mela/ui';

/** The arrow goes out the way the buyer is going, not upwards. */
const LEAVES_RIGHT = swapFrom({ x: '0.5625rem' });

export type ContinueButtonProps = { isHolding: boolean; onPress: () => void };

/**
 * This button does not secure anything — it holds the tickets and leaves — so the arrow goes out
 * to the right rather than up, and it carries no stub: nothing is being made yet (doc 14, decision
 * 341). The arrow is after the label here, as it is on `StartLink`, because an arrow meaning
 * "onward" belongs at the end.
 */
export function ContinueButton({ isHolding, onPress }: ContinueButtonProps) {
  return (
    <Button className="press shrink-0" isPending={isHolding} size="lg" onPress={onPress}>
      {({ isPending }) => {
        const showing = isPending ? 'working' : 'ready';

        return (
          <>
            <span className="swap-label">
              <Shown is="ready" showing={showing}>
                Continue
              </Shown>
              <Shown is="working" showing={showing}>
                Holding&hellip;
              </Shown>
            </span>
            <span aria-hidden className="swap-slot">
              <Shown as={ArrowRight} from={LEAVES_RIGHT} is="ready" showing={showing} />
              <Shown is="working" showing={showing}>
                <Spinner color="current" size="sm" />
              </Shown>
            </span>
            <span aria-hidden className="work-rail" />
          </>
        );
      }}
    </Button>
  );
}
