'use client';

import { Button, Label, ListBox, Select } from '@heroui/react';
import { platformOrganizationPolicyControllerUpdatePolicy } from '@mela/api-client';
import {
  TRUST_LEVELS,
  type AdvanceLimits,
  type CurrencyCode,
  type PlatformOrganizationPolicy,
  type TrustLevel,
  type UpdateOrganizationPolicy,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { formatAmount, money, parseAmount } from '@mela/pricing';
import { useState, type ReactNode } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { TRUST_LEVEL_HINTS, TRUST_LEVEL_LABELS } from '../../lib/fee-terms';

import { PolicyValueDialog } from './policy-value-dialog';
import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

type Change = Omit<UpdateOrganizationPolicy, 'reason'>;

export type PolicyControlsProps = {
  organizationId: string;
  organizationName: string;
  /** The currency it sells in, whose advance limit staff set here. */
  currency: CurrencyCode;
  described: PlatformOrganizationPolicy;
  isAdmin: boolean;
};

/** Saves one change to the policy, with its reason. Resolves to what went wrong, or null. */
function useSavePolicy(organizationId: string) {
  const done = useDone();

  return (change: Change, message: string) => async (reason: string) => {
    const failure = await run(() =>
      platformOrganizationPolicyControllerUpdatePolicy({
        client: browserApi,
        path: { id: organizationId },
        body: { ...change, reason },
      }),
    );

    if (!failure) {
      done(message);
    }

    return failure;
  };
}

/** Trust level, payout hold and advance limit: the parts of a policy that are one value each. */
export function PolicyControls(props: PolicyControlsProps) {
  const { policy, payoutHoldDays } = props.described;
  const advance = policy.advanceLimits[props.currency];

  return (
    <div className="flex flex-col gap-4">
      <TrustLevelSelect {...props} />
      <ul className="flex flex-col divide-y divide-separator text-sm">
        <EditableFact
          isAdmin={props.isAdmin}
          label="Payout hold"
          value={`${String(payoutHoldDays)} ${payoutHoldDays === 1 ? 'day' : 'days'}${
            policy.payoutHoldDays === null ? ', its trust level’s' : ', set for it'
          }`}
          dialog={(close) => <HoldDialog {...props} onClose={close} />}
        />
        <EditableFact
          isAdmin={props.isAdmin}
          label={`Advance limit in ${props.currency}`}
          value={
            advance === undefined ? 'No advances' : formatMoney(money(advance, props.currency))
          }
          dialog={(close) => <AdvanceDialog {...props} onClose={close} />}
        />
      </ul>
    </div>
  );
}

function TrustLevelSelect({
  organizationId,
  organizationName,
  described,
  isAdmin,
}: PolicyControlsProps) {
  const save = useSavePolicy(organizationId);
  const [asking, setAsking] = useState<TrustLevel | null>(null);

  return (
    <>
      <Select
        className="w-full max-w-xl"
        isDisabled={!isAdmin}
        value={described.policy.trustLevel}
        onChange={(value) => {
          const level = TRUST_LEVELS.find((candidate) => candidate === value);

          if (level && level !== described.policy.trustLevel) {
            setAsking(level);
          }
        }}
      >
        <Label>Trust level</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {TRUST_LEVELS.map((level) => (
              <ListBox.Item key={level} id={level} textValue={TRUST_LEVEL_LABELS[level]}>
                <span className="flex flex-col">
                  <span>{TRUST_LEVEL_LABELS[level]}</span>
                  <span className="text-xs text-muted">{TRUST_LEVEL_HINTS[level]}</span>
                </span>
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      {asking && (
        <ReasonDialog
          body={`${TRUST_LEVEL_HINTS[asking]}. Limits and holds change at once; fees don’t.`}
          confirm={`Make it ${TRUST_LEVEL_LABELS[asking]}`}
          reasonHint="Such as “Two events sold with no chargebacks”."
          title={`Make ${organizationName} ${TRUST_LEVEL_LABELS[asking]}?`}
          tone="accent"
          onClose={() => {
            setAsking(null);
          }}
          onConfirm={save(
            { trustLevel: asking },
            `${organizationName} is ${TRUST_LEVEL_LABELS[asking]}`,
          )}
        />
      )}
    </>
  );
}

type EditableFactProps = {
  label: string;
  value: string;
  isAdmin: boolean;
  dialog: (close: () => void) => ReactNode;
};

function EditableFact({ label, value, isAdmin, dialog }: EditableFactProps) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <li className="flex items-center gap-3 py-2">
      {/* The same row as a limit below: what it is and its value, then the button at the right. */}
      <span className="flex min-w-0 flex-1 flex-col">
        <span>{label}</span>
        <span className="text-xs text-muted">{value}</span>
      </span>
      {isAdmin && (
        <Button
          aria-label={`Change ${label.toLowerCase()}`}
          size="sm"
          variant="tertiary"
          onPress={() => {
            setIsEditing(true);
          }}
        >
          Change
        </Button>
      )}
      {isEditing &&
        dialog(() => {
          setIsEditing(false);
        })}
    </li>
  );
}

type DialogProps = PolicyControlsProps & { onClose: () => void };

const HOLD_HINT = 'Whole days, from 0 to 90';

function HoldDialog({ organizationId, organizationName, described, onClose }: DialogProps) {
  const save = useSavePolicy(organizationId);
  const held = described.policy.payoutHoldDays;

  return (
    <PolicyValueDialog
      body="How many days its money waits before a payout. Empty follows its trust level."
      hint={HOLD_HINT}
      initial={held === null ? '' : String(held)}
      label="Days"
      title={`Payout hold for ${organizationName}`}
      parse={(text) => {
        const days = Number(text);

        if (text.trim() === '') {
          return { value: null };
        }

        return Number.isInteger(days) && days >= 0 && days <= 90
          ? { value: days }
          : { error: HOLD_HINT };
      }}
      onClose={onClose}
      onSave={(value, reason) =>
        save({ payoutHoldDays: value }, `Payout hold for ${organizationName} saved`)(reason)
      }
    />
  );
}

const AMOUNT_HINT = 'An amount such as 5000.00';

function AdvanceDialog({
  organizationId,
  organizationName,
  currency,
  described,
  onClose,
}: DialogProps) {
  const save = useSavePolicy(organizationId);
  const limits = described.policy.advanceLimits;
  const advance = limits[currency];

  return (
    <PolicyValueDialog
      body={`The most Mela may advance against its sales in ${currency}. Empty means none.`}
      hint={AMOUNT_HINT}
      initial={advance === undefined ? '' : formatAmount(advance)}
      label={`Limit in ${currency}`}
      title={`Advance limit for ${organizationName}`}
      parse={(text) => {
        const amount = parseAmount(text);

        if (text.trim() === '') {
          return { value: null };
        }

        return amount === null ? { error: AMOUNT_HINT } : { value: amount };
      }}
      onClose={onClose}
      onSave={(value, reason) =>
        save(
          { advanceLimits: withLimit(limits, currency, value) },
          `Advance limit for ${organizationName} saved`,
        )(reason)
      }
    />
  );
}

/** The limits with one currency's set, or taken out when it is null. */
function withLimit(
  limits: AdvanceLimits,
  currency: CurrencyCode,
  value: number | null,
): AdvanceLimits {
  const others = Object.fromEntries(
    Object.entries(limits).filter(([code]) => code !== currency),
  ) as AdvanceLimits;

  return value === null ? others : { ...others, [currency]: value };
}
