import type { PushKind } from '@mela/contracts';
import type { PushPermission } from '@mela/native/push';
import type { IconName } from '@mela/native/ui/icon';
import { PushSwitches } from '@mela/native/ui/push-switches';
import { useTranslations } from 'use-intl';

export type PushSettingsProps = {
  /** The phone's answer; undefined until it's read. */
  permission: PushPermission | undefined;
  /** Whether this build can be given a push token: a development build without EAS can't. */
  canTakePushes: boolean;
  /** The pushes the person's roles are sent. */
  kinds: PushKind[];
  /** Which are on, from the account; undefined until the API answers. */
  pushes: Partial<Record<PushKind, boolean>> | undefined;
  onAsk: () => void;
  onOpenPhoneSettings: () => void;
  onChange: (kind: PushKind, on: boolean) => void;
};

/** Each push's mark: what it's about, as its row elsewhere in the app leads. */
const PUSH_ICONS = {
  NEW_ENQUIRY: 'enquiry',
  PAYMENT_DUE: 'money',
  MORNING_FUNCTIONS: 'function',
  FIRST_SALE: 'live',
  SOLD_OUT: 'event',
  NEW_ISSUE: 'issue',
} as const satisfies Record<PushKind, IconName>;

/**
 * Settings › Notifications (decision 1001): the phone's permission, and a switch for each push the
 * person's roles are sent, on `@mela/native`'s list.
 */
export function PushSettings({ kinds, pushes, ...props }: PushSettingsProps) {
  const t = useTranslations('settings.pushes');

  return (
    <PushSwitches
      {...props}
      switches={kinds.map((kind) => ({
        kind,
        icon: PUSH_ICONS[kind],
        label: t(`${kind}.label`),
        note: t(`${kind}.note`),
      }))}
      values={pushes}
      words={{
        unavailable: t('unavailable'),
        off: t('off'),
        turnOn: t('turnOn'),
        openSettings: t('openSettings'),
      }}
    />
  );
}
