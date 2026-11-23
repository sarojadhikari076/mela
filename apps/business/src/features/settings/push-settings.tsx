import type { PushKind } from '@mela/contracts';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Notice } from '@mela/native/ui/notice';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Switch } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { PushPermission } from '../../shared/push';

export type PushSettingsProps = {
  /** The phone's answer; undefined until it's read. */
  permission: PushPermission | undefined;
  /** Whether this build can be given a push token: a development build without EAS can't. */
  canTakePushes: boolean;
  /** The pushes the person's roles are sent. */
  kinds: PushKind[];
  /** Which are on, from the account; undefined until the API answers. */
  pushes: Record<PushKind, boolean> | undefined;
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
 * person is sent. The switches are the account's, as the dashboard's Account › Notifications are,
 * so they follow the person to every phone; the permission is this phone's.
 */
export function PushSettings(props: PushSettingsProps) {
  const t = useTranslations('settings.pushes');
  const { permission, canTakePushes, kinds, pushes, onChange } = props;

  return (
    <View className="gap-3">
      {/* A build that can't take pushes says so alone: turning them on there would do nothing. */}
      {canTakePushes ? (
        <PhonePermission {...props} />
      ) : (
        <Notice icon="info" isQuiet title={t('unavailable')} />
      )}
      {kinds.length > 0 && (
        <ListCard inset="leading" look="inset">
          {kinds.map((kind) => (
            <ListRow
              key={kind}
              leading={<IconTile name={PUSH_ICONS[kind]} />}
              subtitle={t(`${kind}.note`)}
              subtitleLines={2}
              title={t(`${kind}.label`)}
              trailing={
                <Switch
                  accessibilityLabel={t(`${kind}.label`)}
                  isDisabled={pushes === undefined || permission === 'denied'}
                  isSelected={pushes?.[kind] ?? true}
                  onSelectedChange={(on) => {
                    onChange(kind, on);
                  }}
                />
              }
            />
          ))}
        </ListCard>
      )}
    </View>
  );
}

/** Off on this phone: asked here once, then only iOS's or Android's Settings can turn it on. */
function PhonePermission({ permission, onAsk, onOpenPhoneSettings }: PushSettingsProps) {
  const t = useTranslations('settings.pushes');

  if (permission === undefined || permission === 'granted') {
    return null;
  }

  const isRefused = permission === 'denied';

  return (
    <Notice
      action={{
        label: isRefused ? t('openSettings') : t('turnOn'),
        onPress: isRefused ? onOpenPhoneSettings : onAsk,
      }}
      icon="bell"
      title={t('off')}
      tone="warning"
    />
  );
}
