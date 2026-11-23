import {
  FEATURES,
  LIMIT_LABELS,
  type CurrencyCode,
  type FeeOverride,
  type PlatformOrganizationPolicy,
} from '@mela/contracts';
import {
  describeFee,
  FEATURE_LABELS,
  FEE_OVERRIDE_STATE_LABELS,
  FEE_SOURCE_LABELS,
  formatCount,
  formatDate,
  formatMoney,
  TRUST_LEVEL_HINTS,
  TRUST_LEVEL_LABELS,
} from '@mela/i18n';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button, Chip } from 'heroui-native';

/** A part of the policy one sheet changes, with its reason (decision 1031). */
export type PolicyField = 'trust' | 'hold' | 'advance' | `limit:${string}` | `feature:${string}`;

export type OrganisationTermsProps = {
  described: PlatformOrganizationPolicy;
  /** What its new events sell in, whose advance limit is set here. */
  currency: CurrencyCode;
  isAdmin: boolean;
  onEdit: (field: PolicyField) => void;
  onOverride: (override: FeeOverride) => void;
  onAddOverride: () => void;
};

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** How far it's trusted, how long payouts wait, and what it may be advanced. */
function Standing({ described, currency, isAdmin, onEdit }: OrganisationTermsProps) {
  const { policy, payoutHoldDays } = described;
  const advance = policy.advanceLimits[currency];
  const edit = (field: PolicyField) =>
    isAdmin
      ? () => {
          onEdit(field);
        }
      : undefined;

  return (
    <Section
      footer="A change to limits or holds applies at once; a fee change reaches new checkouts only."
      title="Standing"
    >
      <ListCard look="inset">
        <ListRow
          onPress={edit('trust')}
          subtitle={TRUST_LEVEL_HINTS[policy.trustLevel]}
          subtitleLines={2}
          title="Trust level"
          value={TRUST_LEVEL_LABELS[policy.trustLevel]}
        />
        <ListRow
          onPress={edit('hold')}
          title="Payout hold"
          value={`${String(payoutHoldDays)} ${payoutHoldDays === 1 ? 'day' : 'days'}`}
          valueDetail={policy.payoutHoldDays === null ? 'Its trust level’s' : 'Set for it'}
        />
        <ListRow
          onPress={edit('advance')}
          title={`Advances in ${currency}`}
          value={advance === undefined ? 'None' : formatMoney({ amountMinor: advance, currency })}
        />
      </ListCard>
    </Section>
  );
}

/** What it pays Mela in each currency now, and where that fee comes from. */
function FeesNow({ described }: Pick<OrganisationTermsProps, 'described'>) {
  return (
    <Section title="Fees now">
      <ListCard look="inset">
        {described.fees.map((fee) => (
          <ListRow
            key={fee.currency}
            subtitle={describeFee(fee, fee.currency)}
            subtitleLines={2}
            title={fee.currency}
            trailing={
              <Chip
                color={fee.source === 'OVERRIDE' ? 'warning' : 'default'}
                size="sm"
                variant="soft"
              >
                {FEE_SOURCE_LABELS[fee.source]}
              </Chip>
            }
          />
        ))}
      </ListCard>
    </Section>
  );
}

/** Fees agreed with it, each ended or withdrawn from its menu; and a new one. */
function Overrides(props: OrganisationTermsProps) {
  const { feeOverrides } = props.described;

  return (
    <Section title="Fee overrides">
      <ListCard look="inset">
        {feeOverrides.length === 0 ? (
          <ListRow title="None. It pays Mela’s fee in every currency" titleLines={2} />
        ) : (
          feeOverrides.map((override) => (
            <ListRow
              key={override.id}
              onPress={
                props.isAdmin && override.state !== 'ENDED'
                  ? () => {
                      props.onOverride(override);
                    }
                  : undefined
              }
              pressOpens="menu"
              subtitle={`From ${formatDate(override.validFrom)}${
                override.validTo === null ? ', until ended' : ` to ${formatDate(override.validTo)}`
              } · “${override.reason}”`}
              subtitleLines={2}
              title={`${override.currency} ${describeFee(override, override.currency)}`}
              titleLines={2}
              trailing={
                <Chip
                  color={override.state === 'ACTIVE' ? 'success' : 'default'}
                  size="sm"
                  variant="soft"
                >
                  {FEE_OVERRIDE_STATE_LABELS[override.state]}
                </Chip>
              }
            />
          ))
        )}
      </ListCard>
      {props.isAdmin && (
        <Button
          className="mt-3 self-start"
          onPress={props.onAddOverride}
          size="sm"
          variant="secondary"
        >
          <Icon name="add" size={15} tone="accent-soft-foreground" />
          <Button.Label>Add fee override</Button.Label>
        </Button>
      )}
    </Section>
  );
}

/** Each limit it works within, and what it's used of it. */
function Limits({ described, isAdmin, onEdit }: OrganisationTermsProps) {
  return (
    <Section title="Limits">
      <ListCard look="inset">
        {described.limits.map(({ key, limit, used }) => (
          <ListRow
            key={key}
            onPress={
              isAdmin
                ? () => {
                    onEdit(`limit:${key}`);
                  }
                : undefined
            }
            title={sentence(LIMIT_LABELS[key])}
            titleLines={2}
            value={formatCount(limit)}
            valueDetail={
              used === null
                ? described.policy.limitOverrides[key] === undefined
                  ? 'Each event'
                  : 'Set for it'
                : `${formatCount(used)} used`
            }
          />
        ))}
      </ListCard>
    </Section>
  );
}

/** Each feature on or off for it, and whether that's set for it or the platform's. */
function Features({ described, isAdmin, onEdit }: OrganisationTermsProps) {
  return (
    <Section title="Features">
      <ListCard look="inset">
        {FEATURES.map((feature) => (
          <ListRow
            key={feature}
            onPress={
              isAdmin
                ? () => {
                    onEdit(`feature:${feature}`);
                  }
                : undefined
            }
            title={FEATURE_LABELS[feature]}
            value={described.features[feature] ? 'On' : 'Off'}
            valueDetail={
              described.policy.featureOverrides[feature] === undefined ? 'Platform’s' : 'Set for it'
            }
          />
        ))}
      </ListCard>
    </Section>
  );
}

/**
 * An organisation's terms with Mela (decision 1031), the dashboard's Terms tab on a phone: its trust
 * level, payout hold and advances, what it pays now and agreed overrides, its limits and features.
 * For an admin each opens what changes it, with a reason the log keeps; support reads them.
 */
export function OrganisationTerms(props: OrganisationTermsProps) {
  return (
    <>
      <Standing {...props} />
      <FeesNow described={props.described} />
      <Overrides {...props} />
      <Limits {...props} />
      <Features {...props} />
    </>
  );
}
