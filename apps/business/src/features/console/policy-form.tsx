import {
  FEATURES,
  LIMIT_KEYS,
  LIMIT_LABELS,
  TRUST_LEVELS,
  updateOrganizationPolicySchema,
  type CurrencyCode,
  type Feature,
  type LimitKey,
  type PlatformOrganizationPolicy,
  type UpdateOrganizationPolicy,
} from '@mela/contracts';
import { FEATURE_LABELS, TRUST_LEVEL_HINTS, TRUST_LEVEL_LABELS } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Segment } from '@mela/native/ui/segment';
import { parseAmount } from '@mela/pricing';
import { Button, Label } from 'heroui-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { amountText, countOf } from '../../shared/amount-text';
import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

import type { PolicyField } from './organisation-terms';

export type PolicyChange = Omit<UpdateOrganizationPolicy, 'reason'>;

export type PolicyFormProps = {
  field: PolicyField;
  described: PlatformOrganizationPolicy;
  currency: CurrencyCode;
  /** Null once saved, else why not. */
  onSave: (change: UpdateOrganizationPolicy) => Promise<string | null>;
};

type Values = { value: string; reason: string };

const FEATURE_STATES = ['on', 'off', 'platform'] as const;
const FEATURE_STATE_LABELS = { on: 'On', off: 'Off', platform: 'Platform’s' } as const;

const isLimit = (key: string): key is LimitKey => LIMIT_KEYS.some((limit) => limit === key);
const isFeature = (key: string): key is Feature => FEATURES.some((feature) => feature === key);

/** Without one key, so a limit or a switch goes back to what its trust level or Mela says. */
function without<T extends object>(record: T, key: string): T {
  return Object.fromEntries(Object.entries(record).filter(([name]) => name !== key)) as T;
}

type Context = Omit<PolicyFormProps, 'onSave' | 'field'>;

type Kind = 'trust' | 'hold' | 'advance' | 'limit' | 'feature';

type Described = {
  title: string;
  hint?: string;
  start: string;
  /** What an empty field falls back to, as it stands now. */
  placeholder?: string;
};

/** Each kind of field's name, what it asks, and its value as the form starts. */
const DESCRIBE: Record<Kind, (key: string, context: Context) => Described> = {
  trust: (_key, { described }) => ({
    title: 'Trust level',
    start: described.policy.trustLevel,
  }),
  hold: (_key, { described }) => ({
    title: 'Payout hold, in days',
    hint: 'Leave empty for its trust level’s.',
    placeholder: String(described.payoutHoldDays),
    start: described.policy.payoutHoldDays === null ? '' : String(described.policy.payoutHoldDays),
  }),
  advance: (_key, { described, currency }) => {
    const advance = described.policy.advanceLimits[currency];

    return {
      title: `Advances in ${currency}`,
      hint: 'The most it may be paid before its events. Leave empty for none.',
      start: advance === undefined ? '' : amountText(advance),
    };
  },
  limit: (key, { described }) => {
    const override = isLimit(key) ? described.policy.limitOverrides[key] : undefined;

    const now = described.limits.find((limit) => limit.key === key)?.limit;

    return {
      title: isLimit(key) ? `Most ${LIMIT_LABELS[key]}` : key,
      hint: 'Leave empty for its trust level’s.',
      placeholder: now === undefined ? undefined : String(now),
      start: override === undefined ? '' : String(override),
    };
  },
  feature: (key, { described }) => {
    const switched = isFeature(key) ? described.policy.featureOverrides[key] : undefined;

    return {
      title: isFeature(key) ? FEATURE_LABELS[key] : key,
      start: switched === undefined ? 'platform' : switched ? 'on' : 'off',
    };
  },
};

const blank = (value: string) => value.trim() === '';

/** Each kind of field's value as the API's change: one part of the policy, the rest as it is. */
const CHANGE: Record<Kind, (key: string, value: string, context: Context) => PolicyChange> = {
  trust: (_key, value, { described }) => ({
    trustLevel: TRUST_LEVELS.find((level) => level === value) ?? described.policy.trustLevel,
  }),
  hold: (_key, value) => ({ payoutHoldDays: blank(value) ? null : (countOf(value) ?? -1) }),
  advance: (_key, value, { described, currency }) => ({
    advanceLimits: blank(value)
      ? without(described.policy.advanceLimits, currency)
      : { ...described.policy.advanceLimits, [currency]: parseAmount(value) ?? -1 },
  }),
  limit: (key, value, { described }) => ({
    limitOverrides: blank(value)
      ? without(described.policy.limitOverrides, key)
      : { ...described.policy.limitOverrides, [key]: countOf(value) ?? -1 },
  }),
  feature: (key, value, { described }) => ({
    featureOverrides:
      value === 'platform'
        ? without(described.policy.featureOverrides, key)
        : { ...described.policy.featureOverrides, [key]: value === 'on' },
  }),
};

/** A field's kind and the limit or feature it names: "limit:smsPerDay" is a limit, smsPerDay. */
function partsOf(field: PolicyField): { kind: Kind; key: string } {
  const [kind = 'trust', key = ''] = field.split(':');

  return { kind: kind as Kind, key };
}

type ValueFieldProps = {
  field: PolicyField;
  title: string;
  hint?: string;
  placeholder?: string;
  control: ReturnType<typeof useForm<Values>>['control'];
  value: string;
  onChoose: (value: string) => void;
};

/** A choice for a trust level or a switch; a number for a hold, an advance or a limit. */
function ValueField({
  field,
  title,
  hint,
  placeholder,
  control,
  value,
  onChoose,
}: ValueFieldProps) {
  if (field === 'trust' || field.startsWith('feature:')) {
    const options =
      field === 'trust'
        ? TRUST_LEVELS.map((level) => ({ value: level, label: TRUST_LEVEL_LABELS[level] }))
        : FEATURE_STATES.map((state) => ({ value: state, label: FEATURE_STATE_LABELS[state] }));
    const level = TRUST_LEVELS.find((candidate) => candidate === value);

    return (
      <View className="gap-2">
        <Label>{title}</Label>
        <Segment label={title} onChange={onChoose} options={options} value={value} />
        {level !== undefined && (
          <Text className="text-sm text-muted">{TRUST_LEVEL_HINTS[level]}</Text>
        )}
      </View>
    );
  }

  return (
    <FormField
      control={control}
      description={hint}
      kind={field === 'advance' ? 'amount' : 'count'}
      label={title}
      name="value"
      placeholder={placeholder}
    />
  );
}

/**
 * One part of an organisation's terms changed, with the reason the log keeps (decision 1031): its
 * trust level, payout hold, advance limit, a limit or a feature. The API's own rules check it.
 */
export function PolicyForm(props: PolicyFormProps) {
  const { kind, key } = partsOf(props.field);
  const { title, hint, start, placeholder } = DESCRIBE[kind](key, props);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setValue, setError } = useForm<Values>({
    defaultValues: { value: start, reason: '' },
  });
  useDiscardGuard(formState);
  const value = useWatch({ control, name: 'value' });
  const save = handleSubmit(async (values) => {
    setProblem(null);

    const parsed = updateOrganizationPolicySchema.safeParse({
      ...CHANGE[kind](key, values.value, props),
      reason: values.reason,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        setError(issue.path[0] === 'reason' ? 'reason' : 'value', { message: issue.message });
      }

      return;
    }

    setProblem(await props.onSave(parsed.data));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <ValueField
        control={control}
        field={props.field}
        hint={hint}
        placeholder={placeholder}
        onChoose={(next) => {
          setValue('value', next, { shouldDirty: true });
        }}
        title={title}
        value={value}
      />
      <FormField control={control} kind="note" label="Why" name="reason" />
      <Button
        isDisabled={formState.isSubmitting || value === start}
        onPress={() => {
          void save();
        }}
      >
        Save
      </Button>
    </View>
  );
}
