'use client';

import { CircleCheck, CircleXmark } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { platformRefundsControllerFailed, platformRefundsControllerSent } from '@mela/api-client';
import type { RefundByHand } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { PAYMENT_PROVIDER_LABELS } from '../../lib/labels/platform-labels';

import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

export type RefundByHandActionsProps = { refund: RefundByHand };

/**
 * Says a refund was sent from the wallet's merchant portal, with the reference it gave, or that it
 * couldn't be (decision 465). Either way the buyer and the organiser are told, as for any refund.
 */
export function RefundByHandActions({ refund }: RefundByHandActionsProps) {
  const done = useDone();
  const [asking, setAsking] = useState<'sent' | 'failed' | null>(null);
  const wallet = PAYMENT_PROVIDER_LABELS[refund.provider];
  const amount = formatMoney(refund.amount);
  const path = { id: refund.id };

  return (
    <>
      <div className="flex justify-end gap-2">
        <Button
          size="sm"
          onPress={() => {
            setAsking('sent');
          }}
        >
          <CircleCheck aria-hidden />
          Sent
        </Button>
        <Button
          size="sm"
          variant="tertiary"
          onPress={() => {
            setAsking('failed');
          }}
        >
          <CircleXmark aria-hidden />
          Couldn’t send
        </Button>
      </div>
      {asking === 'sent' && (
        <ReasonDialog
          body={`Send ${amount} back to ${refund.buyer.name} from ${wallet}’s merchant portal, for payment ${refund.paymentReference}, then enter the reference ${wallet} gave the refund.`}
          confirm="It’s sent"
          isReasonOptional
          reasonLabel={`${wallet}’s reference for the refund`}
          title={`Sent ${amount} back for ${refund.order.code}?`}
          tone="accent"
          onClose={() => {
            setAsking(null);
          }}
          onConfirm={async (reference) => {
            const failure = await run(() =>
              platformRefundsControllerSent({ client: browserApi, path, body: { reference } }),
            );

            if (!failure) {
              done('Marked sent. The buyer is emailed');
            }

            return failure;
          }}
        />
      )}
      {asking === 'failed' && (
        <ReasonDialog
          body="The organiser sees the refund as failed, with your reason, and can try again or return the money another way."
          confirm="Mark as not sent"
          title={`Couldn’t send ${amount} back for ${refund.order.code}?`}
          onClose={() => {
            setAsking(null);
          }}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformRefundsControllerFailed({ client: browserApi, path, body: { reason } }),
            );

            if (!failure) {
              done('Marked as not sent');
            }

            return failure;
          }}
        />
      )}
    </>
  );
}
