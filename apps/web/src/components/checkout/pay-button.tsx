'use client';

import { CircleXmark, Lock } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { Shown, swapFrom } from '@mela/ui';
import { useTranslations } from 'next-intl';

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
  /** The wallet whose own page takes the payment, named on the button (decision 864). */
  wallet?: string;
};

/**
 * The one button in the product that moves money, which is why doc 04's motion is spent here
 * (doc 14, decision 341).
 *
 * `press` gives it the 70ms doc 04 asks for, over the 250ms HeroUI ships. The slot and the label
 * are fixed-width stacks, so nothing shifts at the moment of commitment: swapping a padlock for a
 * spinner would otherwise grow the icon slot by 4px and slide the label sideways.
 *
 * It is an ordinary button, with no ticket shape and no field of stubs (decision 355): the press
 * timing and the stacks that hold the width still are all it adds.
 */
export function PayButton({ total, isReady, isPaying, hasFailed, wallet }: PayButtonProps) {
  const t = useTranslations('checkout.pay');

  return (
    <Button
      className="press"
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
            <span aria-hidden className="swap-slot">
              <Shown as={Lock} from={LEAVES_UP} is="ready" showing={showing} />
              <Shown is="working" showing={showing}>
                <Spinner color="current" size="sm" />
              </Shown>
              <Shown as={CircleXmark} is="failed" showing={showing} />
            </span>
            <span className="swap-label">
              <Shown from={LEAVES_UP} is="ready" showing={showing}>
                {wallet === undefined ? t('pay', { total }) : t('payWith', { total, wallet })}
              </Shown>
              <Shown is="working" showing={showing}>
                {t('paying', { total })}
              </Shown>
              <Shown is="failed" showing={showing}>
                {t('retry')}
              </Shown>
            </span>
          </>
        );
      }}
    </Button>
  );
}
