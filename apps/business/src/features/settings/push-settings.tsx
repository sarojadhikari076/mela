import type { PushKind } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Button, Description, Label, Separator, Surface, Switch } from 'heroui-native';
import { Fragment } from 'react';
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
      <PhonePermission {...props} />
      {!canTakePushes && <Text className="text-sm text-muted">{t('unavailable')}</Text>}
      {kinds.length > 0 && (
        <Surface className="py-1">
          {kinds.map((kind, index) => (
            <Fragment key={kind}>
              {index > 0 && <Separator />}
              <View className="flex-row items-center gap-4 py-3">
                <View className="flex-1 gap-0.5">
                  <Label>{t(`${kind}.label`)}</Label>
                  <Description>{t(`${kind}.note`)}</Description>
                </View>
                <Switch
                  accessibilityLabel={t(`${kind}.label`)}
                  isDisabled={pushes === undefined || permission === 'denied'}
                  isSelected={pushes?.[kind] ?? true}
                  onSelectedChange={(on) => {
                    onChange(kind, on);
                  }}
                />
              </View>
            </Fragment>
          ))}
        </Surface>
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

  return (
    <Surface className="gap-3">
      <Text className="text-sm text-foreground">{t('off')}</Text>
      <Button
        className="self-start"
        onPress={permission === 'denied' ? onOpenPhoneSettings : onAsk}
        size="sm"
        variant="secondary"
      >
        {permission === 'denied' ? t('openSettings') : t('turnOn')}
      </Button>
    </Surface>
  );
}
