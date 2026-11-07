'use client';

import { CircleXmark, Lock } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { Shown, swapFrom } from '@ticketpulse/ui';

import { TicketField } from '../ticket-field';

type Showing = 'ready' | 'working' | 'failed';

/** The padlock leaves upwards; the spinner and the refusal rise from below. */
const LEAVES_UP = swapFrom({ y: '-0.3125rem' });

export type PayButtonProps = {
  /** The amount, already formatted, because the server decided it. */
  total: string;
  /** Stripe has loaded, so the form can be submitted. */
  isReady: boolean;
  /** The bank has been asked and has not answered. */
  isPaying: boolean;
  /** The last attempt was refused, so the button offers another go. */
  hasFailed: boolean;
};

/**
 * The one button in the product that moves money, which is why doc 04's motion is spent here
 * (doc 14, decision 341).
 *
 * `press` gives it the 70ms doc 04 asks for, over the 250ms HeroUI ships. The slot and the label
 * are fixed-width stacks, so nothing shifts at the moment of commitment — before this, swapping a
 * padlock for a spinner grew the icon slot by 4px and slid the label sideways. And while the bank
 * thinks, the button becomes the thing being bought: bites out of its sides and a perforation
 * punched along its foot, the same notched stub the hero field is drawn with and the confirmation
 * throws confetti made of. A refusal runs the whole thing backwards.
 */
export function PayButton({ total, isReady, isPaying, hasFailed }: PayButtonProps) {
  return (
    <Button
      // Taller than every other button, because the stubs need a floor to settle on.
      className="press ticket-floor h-16 text-base"
      fullWidth
      isDisabled={!isReady}
      isPending={isPaying}
      size="lg"
      type="submit"
    >
      {({ isPending }) => {
        // Annotated, so `Shown` is pinned to these three and a mistyped `is` fails the build.
        const showing: Showing = isPending ? 'working' : hasFailed ? 'failed' : 'ready';

        return (
          <>
            <TicketField state={showing} />
            <span aria-hidden className="swap-slot">
              <Shown as={Lock} from={LEAVES_UP} is="ready" showing={showing} />
              <Shown is="working" showing={showing}>
                <Spinner color="current" size="sm" />
              </Shown>
              <Shown as={CircleXmark} is="failed" showing={showing} />
            </span>
            <span className="swap-label">
              <Shown from={LEAVES_UP} is="ready" showing={showing}>
                Pay {total}
              </Shown>
              <Shown is="working" showing={showing}>
                Paying {total}
              </Shown>
              <Shown is="failed" showing={showing}>
                Try again
              </Shown>
            </span>
          </>
        );
      }}
    </Button>
  );
}
