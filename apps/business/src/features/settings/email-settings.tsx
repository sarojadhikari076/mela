import type { NotificationKind } from '@mela/contracts';
import { FormGroup, SwitchRow } from '@mela/native/ui/form-group';
import type { IconName } from '@mela/native/ui/icon';
import { useTranslations } from 'use-intl';

export type EmailSettingsProps = {
  /** The emails the person's roles are sent, on lines their organisations have. */
  kinds: NotificationKind[];
  /** Which are on, from the account; undefined until the API answers. */
  emails: Record<NotificationKind, boolean> | undefined;
  onChange: (kind: NotificationKind, on: boolean) => void;
};

/** Each email's mark: what it's about, as its subject in the inbox would say. */
const EMAIL_ICONS = {
  URGENT_ISSUE: 'alert',
  PUBLISH_FAILED: 'live',
  REFUNDS_OWED: 'refund',
  PAYOUT_SENT: 'payout',
} as const satisfies Record<NotificationKind, IconName>;

/**
 * Settings › Emails (decision 846): a switch for each email to the team the person can turn off,
 * as the dashboard's Account › Notifications has them. They're the account's, so they follow the
 * person to the web, rows of one group (decision 1080); a failed payout, a sign-in alert and a change to their own place on a team
 * are always sent, so aren't here.
 */
export function EmailSettings({ kinds, emails, onChange }: EmailSettingsProps) {
  const t = useTranslations('settings.emails');

  return (
    <FormGroup>
      {kinds.map((kind) => (
        <SwitchRow
          description={t(`${kind}.note`)}
          icon={EMAIL_ICONS[kind]}
          isDisabled={emails === undefined}
          key={kind}
          label={t(`${kind}.label`)}
          onChange={(on) => {
            onChange(kind, on);
          }}
          value={emails?.[kind] ?? true}
        />
      ))}
    </FormGroup>
  );
}
