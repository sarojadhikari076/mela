import { Switch } from 'heroui-native';
import { View } from 'react-native';

import type { PushPermission } from '../push';

import type { IconName } from './icon';
import { IconTile } from './icon-tile';
import { Notice } from './notice';
import { ListCard, ListRow } from './row';

/** One push someone can switch off: its mark, and what it is in the app's words. */
export type PushSwitch<Kind extends string> = {
  kind: Kind;
  icon: IconName;
  label: string;
  note: string;
};

/** What the phone's permission says, in the app's words. */
export type PushSwitchWords = {
  /** A build that can't be given a token, as every development build until M0. */
  unavailable: string;
  off: string;
  turnOn: string;
  openSettings: string;
};

export type PushSwitchesProps<Kind extends string> = {
  /** The phone's answer; undefined until it's read. */
  permission: PushPermission | undefined;
  /** Whether this build can be given a push token: a development build without EAS can't. */
  canTakePushes: boolean;
  switches: readonly PushSwitch<Kind>[];
  /** Which are on, from the account; undefined until the API answers. */
  values: Partial<Record<Kind, boolean>> | undefined;
  words: PushSwitchWords;
  onAsk: () => void;
  onOpenPhoneSettings: () => void;
  onChange: (kind: Kind, on: boolean) => void;
};

/**
 * Account › Notifications in either app (decisions 1001 and 1050): the phone's permission, and a
 * switch for each push the person is sent. The switches are the account's, so they follow the
 * person to every phone and to the web; the permission is this phone's.
 */
export function PushSwitches<Kind extends string>(props: PushSwitchesProps<Kind>) {
  const { permission, canTakePushes, switches, values, words, onChange } = props;

  return (
    <View className="gap-3">
      {/* A build that can't take pushes says so alone: turning them on there would do nothing. */}
      {canTakePushes ? (
        <PhonePermission {...props} />
      ) : (
        <Notice icon="info" isQuiet title={words.unavailable} />
      )}
      {switches.length > 0 && (
        <ListCard inset="leading" look="inset">
          {switches.map(({ kind, icon, label, note }) => (
            <ListRow
              key={kind}
              leading={<IconTile name={icon} />}
              subtitle={note}
              subtitleLines={2}
              title={label}
              trailing={
                <Switch
                  accessibilityLabel={label}
                  isDisabled={values === undefined || permission === 'denied'}
                  isSelected={values?.[kind] ?? true}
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
function PhonePermission<Kind extends string>({
  permission,
  words,
  onAsk,
  onOpenPhoneSettings,
}: PushSwitchesProps<Kind>) {
  if (permission === undefined || permission === 'granted') {
    return null;
  }

  const isRefused = permission === 'denied';

  return (
    <Notice
      action={{
        label: isRefused ? words.openSettings : words.turnOn,
        onPress: isRefused ? onOpenPhoneSettings : onAsk,
      }}
      icon="bell"
      title={words.off}
      tone="warning"
    />
  );
}
