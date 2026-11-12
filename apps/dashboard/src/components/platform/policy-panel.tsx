'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Chip, Heading, Paragraph } from '@heroui/react';
import { platformOrganizationPolicyControllerEndFeeOverride } from '@mela/api-client';
import type {
  CurrencyCode,
  EffectiveFee,
  FeeOverride,
  PlatformOrganizationPolicy,
} from '@mela/contracts';
import { formatDateTime, HOME_TIME_ZONE } from '@mela/i18n';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { describeFee, FEE_OVERRIDE_STATE_LABELS, FEE_SOURCE_LABELS } from '../../lib/fee-terms';

import { FeeOverrideDialog } from './fee-override-dialog';
import { PolicyControls } from './policy-controls';
import { PolicyFeatures } from './policy-features';
import { PolicyLimits } from './policy-limits';
import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

const LONDON = { timeZone: HOME_TIME_ZONE };

export type PolicyPanelProps = {
  organizationId: string;
  organizationName: string;
  currency: CurrencyCode;
  described: PlatformOrganizationPolicy;
  isAdmin: boolean;
};

/**
 * An organisation's terms with Mela, on its console page (decisions 491 and 494): how far it is
 * trusted, what it pays in each currency and where that comes from, and its negotiated fees.
 */
export function PolicyPanel(props: PolicyPanelProps) {
  const [isAdding, setIsAdding] = useState(false);

  return (
    <div className="flex flex-col gap-6" id="organization-terms">
      <PolicyControls {...props} />
      <FeesNow fees={props.described.fees} />
      <PolicyLimits {...props} />
      <PolicyFeatures {...props} />

      <section aria-labelledby="overrides-heading" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Heading className="text-sm font-semibold" id="overrides-heading" level={3}>
            Fee overrides
          </Heading>
          {props.isAdmin && (
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                setIsAdding(true);
              }}
            >
              <Plus aria-hidden />
              Add fee override
            </Button>
          )}
        </div>
        <OverrideList {...props} />
      </section>

      {isAdding && (
        <FeeOverrideDialog
          currency={props.currency}
          organizationId={props.organizationId}
          organizationName={props.organizationName}
          onClose={() => {
            setIsAdding(false);
          }}
        />
      )}
    </div>
  );
}

type FeesNowProps = { fees: readonly EffectiveFee[] };

function FeesNow({ fees }: FeesNowProps) {
  return (
    <section aria-labelledby="fees-heading" className="flex flex-col gap-2">
      <Heading className="text-sm font-semibold" id="fees-heading" level={3}>
        Fees now
      </Heading>
      <ul className="flex flex-col divide-y divide-separator">
        {fees.map((fee) => (
          <li
            key={fee.currency}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
          >
            <span className="w-12 font-medium">{fee.currency}</span>
            <span className="min-w-0 flex-1">{describeFee(fee, fee.currency)}</span>
            <Chip color={fee.source === 'OVERRIDE' ? 'accent' : 'default'} size="sm" variant="soft">
              {FEE_SOURCE_LABELS[fee.source]}
            </Chip>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OverrideList({ organizationId, organizationName, described, isAdmin }: PolicyPanelProps) {
  const [ending, setEnding] = useState<FeeOverride | null>(null);

  if (described.feeOverrides.length === 0) {
    return (
      <Paragraph size="sm" className="text-muted">
        None. It pays Mela’s fee in every currency.
      </Paragraph>
    );
  }

  return (
    <>
      <ul className="flex flex-col divide-y divide-separator">
        {described.feeOverrides.map((override) => (
          <li key={override.id} className="flex flex-col gap-1 py-2.5 text-sm">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{override.currency}</span>
              <span>{describeFee(override, override.currency)}</span>
              <Chip
                color={override.state === 'ACTIVE' ? 'success' : 'default'}
                size="sm"
                variant="soft"
              >
                {FEE_OVERRIDE_STATE_LABELS[override.state]}
              </Chip>
              {isAdmin && override.state !== 'ENDED' && (
                <Button
                  className="ml-auto"
                  size="sm"
                  variant="tertiary"
                  onPress={() => {
                    setEnding(override);
                  }}
                >
                  {override.state === 'SCHEDULED' ? 'Withdraw' : 'End now'}
                </Button>
              )}
            </span>
            <span className="text-xs text-muted">
              From {formatDateTime(override.validFrom, LONDON)}
              {override.validTo
                ? ` until ${formatDateTime(override.validTo, LONDON)}`
                : ', until ended'}
              {` · ${override.createdByName}`}
            </span>
            <span className="text-xs text-muted">“{override.reason}”</span>
          </li>
        ))}
      </ul>
      {ending && (
        <EndOverrideDialog
          organizationId={organizationId}
          organizationName={organizationName}
          override={ending}
          onClose={() => {
            setEnding(null);
          }}
        />
      )}
    </>
  );
}

type EndOverrideDialogProps = {
  organizationId: string;
  organizationName: string;
  override: FeeOverride;
  onClose: () => void;
};

function EndOverrideDialog({
  organizationId,
  organizationName,
  override,
  onClose,
}: EndOverrideDialogProps) {
  const done = useDone();
  const isScheduled = override.state === 'SCHEDULED';

  return (
    <ReasonDialog
      body={
        isScheduled
          ? 'It hasn’t started, so nothing was charged on it. It goes, and the log keeps why.'
          : 'Checkouts opened from now pay Mela’s usual fee. Open checkouts and placed orders keep theirs.'
      }
      confirm={isScheduled ? 'Withdraw' : 'End now'}
      title={`End the ${override.currency} fee for ${organizationName}?`}
      onClose={onClose}
      onConfirm={async (reason) => {
        const failure = await run(() =>
          platformOrganizationPolicyControllerEndFeeOverride({
            client: browserApi,
            path: { id: organizationId, overrideId: override.id },
            body: { reason },
          }),
        );

        if (!failure) {
          done(`The ${override.currency} fee for ${organizationName} has ended`);
        }

        return failure;
      }}
    />
  );
}
