'use client';

import { CircleCheck } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { platformDoorFeesControllerPaid } from '@mela/api-client';
import type { DoorFeesOwed } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

export type DoorFeeActionsProps = { owed: DoorFeesOwed };

/**
 * The organiser paid Mela its door fees directly, by bank transfer (decision 470). Recording it
 * settles every one still owed in the currency, whatever the total has become since the page
 * loaded, and the ledger is credited with exactly what that was.
 */
export function DoorFeeActions({ owed }: DoorFeeActionsProps) {
  const done = useDone();
  const [isAsking, setIsAsking] = useState(false);
  const amount = formatMoney(owed.amount);

  return (
    <>
      <div className="flex justify-end">
        <Button
          size="sm"
          onPress={() => {
            setIsAsking(true);
          }}
        >
          <CircleCheck aria-hidden />
          Paid
        </Button>
      </div>
      {isAsking && (
        <ReasonDialog
          body={`Record that ${owed.organization.name} paid Mela ${amount} for its door sales. Every door fee it still owes in ${owed.currency} is settled, and its Payouts page stops showing them.`}
          confirm="Record payment"
          isReasonOptional
          reasonLabel="The bank’s reference"
          title={`${owed.organization.name} paid ${amount}?`}
          tone="accent"
          onClose={() => {
            setIsAsking(false);
          }}
          onConfirm={async (reference) => {
            const failure = await run(() =>
              platformDoorFeesControllerPaid({
                client: browserApi,
                path: { id: owed.organization.id },
                body: { currency: owed.currency, reference },
              }),
            );

            if (!failure) {
              done('Recorded. Those door fees are settled');
            }

            return failure;
          }}
        />
      )}
    </>
  );
}
