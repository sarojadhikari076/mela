'use client';

import { Chip, Heading, ListBox, Select } from '@heroui/react';
import { platformOrganizationPolicyControllerUpdatePolicy } from '@mela/api-client';
import {
  FEATURES,
  type Feature,
  type FeatureSwitches,
  type PlatformOrganizationPolicy,
} from '@mela/contracts';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

/** How the console names each switch. */
const FEATURE_LABELS: Record<Feature, string> = {
  sms: 'Tickets by SMS',
  boxOffice: 'Box office',
  stripe: 'Stripe payments',
  khalti: 'Khalti payments',
  esewa: 'eSewa payments',
  discovery: 'Listing on Mela',
  guestLists: 'Guest lists',
  attendeeReports: 'Attendee reports',
};

const CHOICES = { follow: 'As the platform', on: 'On for it', off: 'Off for it' } as const;

type Choice = keyof typeof CHOICES;

export type PolicyFeaturesProps = {
  organizationId: string;
  organizationName: string;
  described: PlatformOrganizationPolicy;
  isAdmin: boolean;
};

type Asking = { feature: Feature; choice: Choice };

const choiceOf = (overrides: FeatureSwitches, feature: Feature): Choice => {
  const override = overrides[feature];

  return override === undefined ? 'follow' : override ? 'on' : 'off';
};

/** The switches with one changed, or taken out to follow the platform again. */
function withChoice(overrides: FeatureSwitches, feature: Feature, choice: Choice) {
  const others = Object.fromEntries(
    Object.entries(overrides).filter(([name]) => name !== feature),
  ) as FeatureSwitches;

  return choice === 'follow' ? others : { ...others, [feature]: choice === 'on' };
}

/**
 * What Mela has switched on for the organisation, and staff's override of each (decision 498). An
 * override wins over the platform's switch either way, so one organisation can try a feature
 * before everyone, or lose one while everyone keeps it.
 */
export function PolicyFeatures({
  organizationId,
  organizationName,
  described,
  isAdmin,
}: PolicyFeaturesProps) {
  const done = useDone();
  const [asking, setAsking] = useState<Asking | null>(null);
  const overrides = described.policy.featureOverrides;

  return (
    <section aria-labelledby="features-heading" className="flex flex-col gap-2">
      <Heading className="text-sm font-semibold" id="features-heading" level={3}>
        Features
      </Heading>
      <ul className="flex flex-col divide-y divide-separator">
        {FEATURES.map((feature) => (
          <li key={feature} className="flex items-center gap-3 py-2 text-sm">
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
              {FEATURE_LABELS[feature]}
              <Chip
                color={described.features[feature] ? 'success' : 'danger'}
                size="sm"
                variant="soft"
              >
                {described.features[feature] ? 'On' : 'Off'}
              </Chip>
            </span>
            <Select
              aria-label={`${FEATURE_LABELS[feature]} for ${organizationName}`}
              className="w-40 shrink-0 sm:w-44"
              isDisabled={!isAdmin}
              value={choiceOf(overrides, feature)}
              onChange={(value) => {
                const choice = (Object.keys(CHOICES) as Choice[]).find((key) => key === value);

                if (choice && choice !== choiceOf(overrides, feature)) {
                  setAsking({ feature, choice });
                }
              }}
            >
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {(Object.keys(CHOICES) as Choice[]).map((choice) => (
                    <ListBox.Item key={choice} id={choice} textValue={CHOICES[choice]}>
                      {CHOICES[choice]}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </li>
        ))}
      </ul>
      {asking && (
        <ReasonDialog
          body="It takes effect at once, for the whole team and every buyer. Payments and checkouts already started finish as they began."
          confirm="Change it"
          title={`${FEATURE_LABELS[asking.feature]}: ${CHOICES[asking.choice].toLowerCase()}?`}
          tone="accent"
          onClose={() => {
            setAsking(null);
          }}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformOrganizationPolicyControllerUpdatePolicy({
                client: browserApi,
                path: { id: organizationId },
                body: {
                  featureOverrides: withChoice(overrides, asking.feature, asking.choice),
                  reason,
                },
              }),
            );

            if (!failure) {
              done(`${FEATURE_LABELS[asking.feature]} for ${organizationName} saved`);
            }

            return failure;
          }}
        />
      )}
    </section>
  );
}
