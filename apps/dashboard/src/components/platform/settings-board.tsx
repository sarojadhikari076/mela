'use client';

import { Button, Heading, Paragraph } from '@heroui/react';
import type { PlatformSetting, PlatformSettingKey } from '@mela/contracts';
import { formatDateTime, HOME_TIME_ZONE } from '@mela/i18n';
import { useState } from 'react';

import { isDefault, SETTING_FORMS } from '../../lib/setting-forms';
import { Panel } from '../../shared/panel';

import { SettingEditor } from './setting-editor';

/** The page's groups, in the order staff look for them (decision 500). */
const GROUPS: {
  title: string;
  note?: string;
  keys: { key: PlatformSettingKey; title: string }[];
}[] = [
  { title: 'Fees', keys: [{ key: 'fees.schedules', title: 'Mela’s fee in each currency' }] },
  { title: 'SMS prices', keys: [{ key: 'fees.sms', title: 'What a buyer pays for SMS' }] },
  {
    title: 'Limits',
    keys: [
      { key: 'limits.new', title: 'Limits for new organisers' },
      { key: 'limits.standard', title: 'Limits for everyone else' },
      { key: 'limits.organizationsPerAccount', title: 'Organisations on one account' },
    ],
  },
  { title: 'Features', keys: [{ key: 'features', title: 'Switched on for everyone' }] },
  {
    title: 'Holds and advances',
    note: 'An advance limit is set for each organisation on its own page.',
    keys: [
      { key: 'payouts.holdDaysNew', title: 'Hold for new organisers' },
      { key: 'payouts.holdDaysStandard', title: 'Hold for everyone else' },
    ],
  },
  { title: 'Tax', keys: [{ key: 'tax.entertainmentRateBp', title: 'Entertainment tax' }] },
];

const LONDON = { timeZone: HOME_TIME_ZONE };

/** What a setting holds, as its own fields name it, with anything left at the default left out. */
function summary(key: PlatformSettingKey, value: unknown): string {
  const form = SETTING_FORMS[key]();
  const text = form.toText(value);
  const shown = form.fields
    .filter(({ id }) => (text[id] ?? '') !== '')
    .map(({ id, label }) => `${label} ${text[id] ?? ''}`);

  return shown.length === 0 ? 'The code’s default in every currency' : shown.join(' · ');
}

export type SettingsBoardProps = { settings: PlatformSetting[]; isAdmin: boolean };

export function SettingsBoard({ settings, isAdmin }: SettingsBoardProps) {
  const [editing, setEditing] = useState<{ key: PlatformSettingKey; title: string } | null>(null);
  const byKey = new Map(settings.map((setting) => [setting.key, setting]));

  return (
    <div className="flex flex-col gap-6">
      {GROUPS.map(({ title, note, keys }) => (
        <Panel key={title} description={note} title={title}>
          <ul className="flex flex-col divide-y divide-separator">
            {keys.map(({ key, title: name }) => {
              const setting = byKey.get(key);

              return (
                <li key={key} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <Heading className="text-sm font-semibold" level={3}>
                      {name}
                    </Heading>
                    <Paragraph size="sm" className="break-words">
                      {setting ? summary(key, setting.value) : '—'}
                    </Paragraph>
                    <Paragraph size="sm" className="text-muted">
                      {setting?.updatedAt
                        ? `Changed by ${setting.updatedByName ?? 'staff'}, ${formatDateTime(setting.updatedAt, LONDON)}`
                        : 'Never changed'}
                      {setting && !isDefault(key, setting.value) ? '' : ' · the default'}
                    </Paragraph>
                  </div>
                  {isAdmin && setting && (
                    <Button
                      aria-label={`Change ${name.toLowerCase()}`}
                      size="sm"
                      variant="secondary"
                      onPress={() => {
                        setEditing({ key, title: name });
                      }}
                    >
                      Change
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      ))}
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
