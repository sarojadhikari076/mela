'use client';

import { Lock } from '@gravity-ui/icons';
import { Description, Label, Paragraph, Switch } from '@heroui/react';
import type { NotificationKind, Preferences } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { NotificationGroup } from '../../lib/notification-groups';
import { Panel } from '../../shared/panel';

import { useSavePreferences } from './use-save-preferences';

export type NotificationSettingsProps = {
  email: string;
  emails: Preferences['emails'];
  /** Only the groups and rows this person's roles are sent; the page works that out. */
  groups: readonly NotificationGroup[];
};

/**
 * Which emails about the team's work reach this person (decision 846), one switch each, saved as
 * it changes. What has to reach them, such as a payout that failed, is listed as always sent.
 */
export function NotificationSettings({ email, emails, groups }: NotificationSettingsProps) {
  const t = useTranslations('accountPage.notifications');
  const save = useSavePreferences();
  const [on, setOn] = useState(emails);

  async function toggle(kind: NotificationKind, isOn: boolean) {
    setOn((current) => ({ ...current, [kind]: isOn }));

    if (!(await save({ emails: { [kind]: isOn } }))) {
      setOn((current) => ({ ...current, [kind]: !isOn }));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Paragraph className="text-muted" size="sm">
        {t('to', { email })}
      </Paragraph>
      {groups.map(({ id, kinds, alwaysSent }) => (
        <Panel key={id} title={t(`groups.${id}`)}>
          <ul className="flex flex-col divide-y divide-separator">
            {kinds.map((kind) => (
              <li key={kind} className="py-3 first:pt-0 last:pb-0">
                <Switch
                  isSelected={on[kind]}
                  onChange={(isOn) => {
                    void toggle(kind, isOn);
                  }}
                >
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    <Label>{t(`kinds.${kind}.label`)}</Label>
                  </Switch.Content>
                  <Description>{t(`kinds.${kind}.description`)}</Description>
                </Switch>
              </li>
            ))}
            {alwaysSent.map((always) => (
              <li
                key={always}
                className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium">{t(`always.${always}.label`)}</span>
                  <span className="text-xs text-muted">{t(`always.${always}.description`)}</span>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-xs whitespace-nowrap text-muted">
                  <Lock aria-hidden className="size-3.5" />
                  {t('alwaysSent')}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  );
}
