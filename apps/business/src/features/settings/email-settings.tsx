import type { NotificationKind } from '@mela/contracts';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Switch } from 'heroui-native';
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
 * person to the web; a failed payout, a sign-in alert and a change to their own place on a team
 * are always sent, so aren't here.
 */
export function EmailSettings({ kinds, emails, onChange }: EmailSettingsProps) {
  const t = useTranslations('settings.emails');

  return (
    <ListCard inset="leading" look="inset">
      {kinds.map((kind) => (
        <ListRow
          key={kind}
          leading={<IconTile name={EMAIL_ICONS[kind]} />}
          subtitle={t(`${kind}.note`)}
          title={t(`${kind}.label`)}
          trailing={
            <Switch
              accessibilityLabel={t(`${kind}.label`)}
              isDisabled={emails === undefined}
              isSelected={emails?.[kind] ?? true}
              onSelectedChange={(on) => {
                onChange(kind, on);
              }}
            />
          }
        />
      ))}
    </ListCard>
  );
}
