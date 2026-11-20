'use client';

import {
  ArrowsRotateRight,
  Clock,
  Percent,
  Receipt,
  Sliders,
  Smartphone,
  ToggleOn,
} from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import type { PlatformSetting, PlatformSettingKey } from '@mela/contracts';
import { formatDateTime, HOME_TIME_ZONE } from '@mela/i18n';
import { useState } from 'react';

import { isDefault, SETTING_FORMS } from '../../lib/setting-forms';
import { Panel } from '../../shared/panel';
import { UrlTabs } from '../../shared/url-tabs';

import { SettingEditor } from './setting-editor';

/** The page's groups, in the order staff look for them (decision 500). */
const GROUPS: {
  id: string;
  title: string;
  icon: typeof Percent;
  note?: string;
  keys: { key: PlatformSettingKey; title: string }[];
}[] = [
  {
    id: 'fees',
    title: 'Fees',
    icon: Percent,
    keys: [{ key: 'fees.schedules', title: 'Mela’s fee in each currency' }],
  },
  {
    id: 'sms',
    title: 'SMS prices',
    icon: Smartphone,
    keys: [{ key: 'fees.sms', title: 'What a buyer pays for SMS' }],
  },
  {
    id: 'limits',
    title: 'Limits',
    icon: Sliders,
    keys: [
      { key: 'limits.new', title: 'Limits for new organisers' },
      { key: 'limits.standard', title: 'Limits for everyone else' },
      { key: 'limits.organizationsPerAccount', title: 'Organisations on one account' },
    ],
  },
  {
    id: 'features',
    title: 'Features',
    icon: ToggleOn,
    keys: [{ key: 'features', title: 'Switched on for everyone' }],
  },
  {
    id: 'holds',
    title: 'Holds and advances',
    icon: Clock,
    note: 'An advance limit is set for each organisation on its own page.',
    keys: [
      { key: 'payouts.holdDaysNew', title: 'Hold for new organisers' },
      { key: 'payouts.holdDaysStandard', title: 'Hold for everyone else' },
    ],
  },
  {
    id: 'tax',
    title: 'Tax',
    icon: Receipt,
    keys: [{ key: 'tax.entertainmentRateBp', title: 'Entertainment tax' }],
  },
  {
    id: 'apps',
    title: 'Apps',
    icon: ArrowsRotateRight,
    note: 'An app older than its minimum asks to be updated and does nothing else.',
    keys: [{ key: 'apps.minimumVersions', title: 'Oldest version still served' }],
  },
];

const LONDON = { timeZone: HOME_TIME_ZONE };

/** What a setting holds, as its own fields name it, with anything left at the default left out. */
function held(key: PlatformSettingKey, value: unknown): { label: string; value: string }[] {
  const form = SETTING_FORMS[key]();
  const text = form.toText(value);

  return form.fields
    .filter(({ id }) => (text[id] ?? '') !== '')
    .map(({ id, label }) => ({ label, value: text[id] ?? '' }));
}

type SettingValuesProps = { settingKey: PlatformSettingKey; value: unknown };

/**
 * A setting's values as a list to read down, two columns from a tablet up. Run together on one
 * line, eight limits read as a sentence nobody could scan.
 */
function SettingValues({ settingKey, value }: SettingValuesProps) {
  const values = held(settingKey, value);

  if (values.length === 0) {
    return <Paragraph size="sm">The code’s default in every currency</Paragraph>;
  }

  return (
    <dl className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
      {values.map(({ label, value: shown }) => (
        <div key={label} className="flex items-baseline justify-between gap-3">
          <dt className="min-w-0 text-muted">{label}</dt>
          <dd className="text-end break-words tabular-nums">{shown}</dd>
        </div>
      ))}
    </dl>
  );
}

export type SettingsBoardProps = { settings: PlatformSetting[]; isAdmin: boolean };

export function SettingsBoard({ settings, isAdmin }: SettingsBoardProps) {
  const [editing, setEditing] = useState<{ key: PlatformSettingKey; title: string } | null>(null);
  const byKey = new Map(settings.map((setting) => [setting.key, setting]));

  // A tab a group, as the organiser's own Settings is: six panels down one page hid Tax under
  // everything, and a phone scrolled past eight limits to reach a switch.
  const tabs = GROUPS.map(({ id, title, icon: Icon, note, keys }) => ({
    id,
    label: title,
    icon: <Icon aria-hidden className="size-4" />,
    content: (
      <Panel className="max-w-reading" description={note} title={title}>
        <ul className="flex flex-col divide-y divide-separator">
          {keys.map(({ key, title: name }) => {
            const setting = byKey.get(key);

            return (
              <li key={key} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-3">
                  <Heading className="min-w-0 text-sm font-semibold" level={3}>
                    {name}
                  </Heading>
                  {isAdmin && setting && (
                    <Button
                      aria-label={`Change ${name.toLowerCase()}`}
                      className="shrink-0"
                      size="sm"
                      variant="secondary"
                      onPress={() => {
                        setEditing({ key, title: name });
                      }}
                    >
                      Change
                    </Button>
                  )}
                </div>
                {setting ? (
                  <SettingValues settingKey={key} value={setting.value} />
                ) : (
                  <Paragraph size="sm">—</Paragraph>
                )}
                <Paragraph size="xs" className="text-muted">
                  {setting?.updatedAt
                    ? `Changed by ${setting.updatedByName ?? 'staff'}, ${formatDateTime(setting.updatedAt, LONDON)}`
                    : 'Never changed'}
                  {setting && !isDefault(key, setting.value) ? '' : ' · the default'}
                </Paragraph>
              </li>
            );
          })}
        </ul>
      </Panel>
    ),
  }));

  return (
    <div className="flex flex-col gap-6">
      <UrlTabs fallback="fees" label="Settings" tabs={tabs} />
      {editing && (
        <SettingEditor
          settingKey={editing.key}
          title={editing.title}
          value={byKey.get(editing.key)?.value}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
