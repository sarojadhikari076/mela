'use client';

import { Button, Heading } from '@heroui/react';
import { platformOrganizationPolicyControllerUpdatePolicy } from '@mela/api-client';
import {
  LIMIT_LABELS,
  ORGANIZATION_LIMITS,
  type LimitKey,
  type LimitOverrides,
  type PlatformOrganizationPolicy,
} from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

import { PolicyValueDialog } from './policy-value-dialog';
import { run, useDone } from './use-staff-action';

export type PolicyLimitsProps = {
  organizationId: string;
  organizationName: string;
  described: PlatformOrganizationPolicy;
  isAdmin: boolean;
};

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The overrides with one limit set, or taken out to follow the trust level again. */
function withOverride(overrides: LimitOverrides, key: LimitKey, value: number | null) {
  const others = Object.fromEntries(
    Object.entries(overrides).filter(([name]) => name !== key),
  ) as LimitOverrides;

  return value === null ? others : { ...others, [key]: value };
}

/**
 * Each limit on the organisation now, how much is used, and whether staff set it (decision 496).
 * An override can lower a limit or raise it, never past the ceiling in code.
 */
export function PolicyLimits({
  organizationId,
  organizationName,
  described,
  isAdmin,
}: PolicyLimitsProps) {
  const done = useDone();
  const [editing, setEditing] = useState<LimitKey | null>(null);
  const overrides = described.policy.limitOverrides;

  return (
    <section aria-labelledby="limits-heading" className="flex flex-col gap-2">
      <Heading className="text-sm font-semibold" id="limits-heading" level={3}>
        Limits
      </Heading>
      <ul className="flex flex-col divide-y divide-separator">
        {described.limits.map(({ key, limit, used }) => (
          <li key={key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
            <span className="min-w-0 flex-1">{capitalised(LIMIT_LABELS[key])}</span>
            <span className="tabular-nums">
              {used === null
                ? `${formatCount(limit)} each`
                : `${formatCount(used)} of ${formatCount(limit)}`}
            </span>
            <span className="w-28 text-xs text-muted">
              {overrides[key] === undefined ? 'Its trust level’s' : 'Set for it'}
            </span>
            {isAdmin && (
              <Button
                aria-label={`Change ${LIMIT_LABELS[key]}`}
                size="sm"
                variant="tertiary"
                onPress={() => {
                  setEditing(key);
                }}
              >
                Change
              </Button>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <PolicyValueDialog
          body="Empty follows its trust level. A number can lower the limit or raise it, up to the most Mela allows."
          hint={`A whole number from 0 to ${formatCount(ORGANIZATION_LIMITS[editing].ceiling)}`}
          initial={overrides[editing] === undefined ? '' : String(overrides[editing])}
          label={capitalised(LIMIT_LABELS[editing])}
          title={`${capitalised(LIMIT_LABELS[editing])} for ${organizationName}`}
          parse={(text) => {
            const value = Number(text);
            const { ceiling } = ORGANIZATION_LIMITS[editing];

            if (text.trim() === '') {
              return { value: null };
            }

            return Number.isInteger(value) && value >= 0 && value <= ceiling
              ? { value }
              : { error: `A whole number from 0 to ${formatCount(ceiling)}` };
          }}
          onClose={() => {
            setEditing(null);
          }}
          onSave={async (value, reason) => {
            const failure = await run(() =>
              platformOrganizationPolicyControllerUpdatePolicy({
                client: browserApi,
                path: { id: organizationId },
                body: { limitOverrides: withOverride(overrides, editing, value), reason },
              }),
            );

            if (!failure) {
              done(`${capitalised(LIMIT_LABELS[editing])} for ${organizationName} saved`);
            }

            return failure;
          }}
        />
      )}
    </section>
  );
}
