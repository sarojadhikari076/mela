'use client';

import { ArrowRight } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { Shown, swapFrom } from '@mela/ui';
import { useTranslations } from 'next-intl';

/** A step towards payment, so the arrow goes the way the buyer is going. */
const LEAVES_RIGHT = swapFrom({ x: '0.5625rem' });

export type DetailsSubmitProps = { isFree: boolean; isSubmitting: boolean };

/**
 * A free order is placed by this button, so on a free checkout it is the commit and carries the
 * stub, exactly where a ticket is really being made. On a paid one it is a step towards the Pay
 * button and carries only the rail (doc 14, decision 341).
 */
export function DetailsSubmit({ isFree, isSubmitting }: DetailsSubmitProps) {
  const t = useTranslations('checkout.form');

  return (
    <Button className="press" fullWidth isPending={isSubmitting} size="lg" type="submit">
      {({ isPending }) => {
        const showing = isPending ? 'working' : 'ready';

        return (
          <>
            {/*
              The icon sits inside the wording, not in a slot beside the stack. This button is
              full width and its widest wording is `Getting your tickets…`, so a slot outside
              the stack would leave the arrow about 50px from the words it belongs to, and on
              the left at that. It goes out to the right, as decision 341 asks.
            */}
            <span className="swap-label">
              <Shown from={LEAVES_RIGHT} is="ready" showing={showing}>
                {isFree ? t('getTickets') : t('continueToPayment')}
                <ArrowRight aria-hidden />
              </Shown>
              <Shown is="working" showing={showing}>
                {isFree ? t('gettingTickets') : t('startingPayment')}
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
