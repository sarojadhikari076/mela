import type { DeviceKind, SignedInDevice, SocialProvider } from '@mela/contracts';
import { formatDayMonthIn } from '@mela/i18n';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow, type RowTone } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useLocale, useNow, useTranslations } from 'use-intl';

import type { ConnectedAccount } from './security-queries';

const DAY_MS = 86_400_000;

/** Two-step verification as it stands for the person: on, needed by a role of theirs, or off. */
export type TwoStepState = 'on' | 'needed' | 'off';

export type SecurityScreenProps = {
  email: string;
  /** Signs in with a password, which a change and two-step verification both ask for. */
  hasPassword: boolean;
  twoStep: TwoStepState;
  /** Undefined while read. */
  connected: readonly ConnectedAccount[] | undefined;
  devices: readonly SignedInDevice[] | undefined;
  timeZone: string;
  onChangePassword: () => void;
  onEmailPasswordLink: () => void;
  onOpenTwoStep: () => void;
  onDisconnect: (account: ConnectedAccount) => void;
  onSignOutDevice: (device: SignedInDevice) => void;
  onSignOutOthers: () => void;
};

const TWO_STEP_TONES = { on: 'success', needed: 'warning', off: 'muted' } as const satisfies Record<
  TwoStepState,
  RowTone
>;

const DEVICE_ICONS = {
  phone: 'devicePhone',
  tablet: 'deviceTablet',
  desktop: 'deviceDesktop',
} as const satisfies Record<DeviceKind, IconName>;

const PROVIDER_NAMES = { google: 'Google', apple: 'Apple' } as const satisfies Record<
  SocialProvider,
  string
>;

type SecurityWords = ReturnType<typeof useTranslations<'security'>>;

/** A device by what it runs: "Safari on macOS", the system alone, or that it's unknown. */
function deviceName({ browser, os }: SignedInDevice, t: SecurityWords): string {
  if (browser && os) {
    return t('devices.on', { browser, os });
  }

  return browser ?? os ?? t('devices.unknown');
}

/**
 * Settings › Security (decision 1017), as the dashboard's Account › Security: the password, two-step
 * verification, the accounts connected for signing in, and every device the account is signed in
 * on, this phone first. Each change asks first, or opens its own sheet.
 */
export function SecurityScreen(props: SecurityScreenProps) {
  const t = useTranslations('security');
  const words = useTranslations('securityApp');

  return (
    <SettingsPage>
      <Section
        footer={
          props.hasPassword ? t('password.description') : t('password.none', { email: props.email })
        }
        title={t('password.title')}
      >
        <ListCard inset="leading" look="inset">
          {props.hasPassword ? (
            <ListRow
              leading={<IconTile name="key" />}
              onPress={props.onChangePassword}
              title={t('password.formLabel')}
            />
          ) : (
            <ListRow
              leading={<IconTile name="key" />}
              onPress={props.onEmailPasswordLink}
              pressOpens="action"
              title={t('password.emailLink')}
            />
          )}
        </ListCard>
      </Section>

      <Section
        footer={
          props.hasPassword
            ? props.twoStep === 'needed'
              ? t('twoFactor.introRequired')
              : t('twoFactor.description')
            : t('twoFactor.providerOnly')
        }
        title={t('twoFactor.title')}
      >
        <ListCard inset="leading" look="inset">
          <ListRow
            isDisabled={!props.hasPassword}
            leading={
              <IconTile name="shield" tone={props.twoStep === 'needed' ? 'warning' : 'neutral'} />
            }
            onPress={props.onOpenTwoStep}
            subtitle={t(`twoFactor.${props.twoStep}`)}
            subtitleTone={TWO_STEP_TONES[props.twoStep]}
            title={words('authenticator')}
          />
        </ListCard>
      </Section>

      <Connected {...props} />
      <Devices {...props} />
    </SettingsPage>
  );
}

/** Google and Apple, each connected or not; a connected one can be let go where another way in stays. */
function Connected({ connected, hasPassword, onDisconnect }: SecurityScreenProps) {
  const t = useTranslations('security.connected');
  const words = useTranslations('securityApp');

  if (connected === undefined) {
    return (
      <Section title={t('title')}>
        <RowsSkeleton rows={2} />
      </Section>
    );
  }

  // The last way in can't be let go: a password, or another connected account, has to stay.
  const canLetGo = hasPassword || connected.length > 1;

  return (
    <Section footer={`${t('description')} ${words('connectOnWeb')}`} title={t('title')}>
      <ListCard inset="leading" look="inset">
        {(['google', 'apple'] as const).map((provider) => {
          const account = connected.find((each) => each.provider === provider);
          const isConnected = account !== undefined;

          return (
            <ListRow
              key={provider}
              leading={<IconTile name="link" tone={isConnected ? 'success' : 'neutral'} />}
              onPress={
                account && canLetGo
                  ? () => {
                      onDisconnect(account);
                    }
                  : undefined
              }
              pressOpens="menu"
              subtitle={isConnected ? t('connected') : words('notConnected')}
              subtitleTone={isConnected ? 'success' : 'muted'}
              title={PROVIDER_NAMES[provider]}
            />
          );
        })}
      </ListCard>
    </Section>
  );
}

/** Every signed-in device, this phone first and marked; another opens a menu to sign it out. */
function Devices({ devices, timeZone, onSignOutDevice, onSignOutOthers }: SecurityScreenProps) {
  const t = useTranslations('security.devices');
  const words = useTranslations('security');
  const language = useLocale();
  const now = useNow();
  const others = devices?.filter(({ isCurrent }) => !isCurrent) ?? [];

  return (
    <Section
      action={
        others.length > 0
          ? { label: t('signOutOthers'), onPress: onSignOutOthers, tone: 'danger' }
          : undefined
      }
      title={t('title')}
    >
      {devices === undefined ? (
        <RowsSkeleton rows={3} />
      ) : (
        <ListCard inset="leading" look="inset">
          {devices.map((device) => {
            const days = Math.max(
              0,
              Math.floor((now.getTime() - Date.parse(device.lastActiveAt)) / DAY_MS),
            );

            return (
              <ListRow
                key={device.id}
                leading={<IconTile name={DEVICE_ICONS[device.kind]} />}
                onPress={
                  device.isCurrent
                    ? undefined
                    : () => {
                        onSignOutDevice(device);
                      }
                }
                pressOpens="menu"
                subtitle={
                  device.isCurrent
                    ? t('thisDevice')
                    : t('detail', {
                        days,
                        signedIn: formatDayMonthIn(device.signedInAt, { timeZone, language }),
                      })
                }
                subtitleTone={device.isCurrent ? 'success' : 'muted'}
                title={deviceName(device, words)}
              />
            );
          })}
        </ListCard>
      )}
    </Section>
  );
}
