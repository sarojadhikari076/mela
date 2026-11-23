import { LANGUAGE_NAMES, LANGUAGES, type Language } from '@mela/contracts';
import { THEME_CHOICES, type ThemeChoice } from '@mela/native/appearance';
import { SCROLLS_BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Reveal } from '@mela/native/ui/reveal';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Segment } from '@mela/native/ui/segment';
import { Switch } from 'heroui-native';
import { ScrollView, useColorScheme, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { PushSettings, type PushSettingsProps } from './push-settings';

type ChoiceRowProps<T extends string> = {
  icon: IconName;
  title: string;
  note: string;
  choices: readonly T[];
  value: T;
  label: (choice: T) => string;
  onChange: (choice: T) => void;
};

/**
 * A setting with a few answers (decision 1015): its row, led by its icon, saying where it's kept,
 * and its answers as a segmented control under it on the same card, a thumb's tap each. The one
 * in use is chosen already, so tapping it again saves nothing.
 */
function ChoiceRow<T extends string>({
  icon,
  title,
  note,
  choices,
  value,
  label,
  onChange,
}: ChoiceRowProps<T>) {
  return (
    <View>
      <ListRow leading={<IconTile name={icon} />} subtitle={note} title={title} />
      <View className="px-4 pb-4">
        <Segment
          label={title}
          onChange={onChange}
          options={choices.map((choice) => ({ value: choice, label: label(choice) }))}
          value={value}
        />
      </View>
    </View>
  );
}

export type SettingsScreenProps = {
  language: Language;
  onLanguageChange: (language: Language) => void;
  theme: ThemeChoice;
  onThemeChange: (theme: ThemeChoice) => void;
  /** How the phone unlocks, in words; null with no screen lock, undefined until it's known. */
  lockMethodName: string | null | undefined;
  isLockOn: boolean;
  onLockChange: (on: boolean) => void;
  /** To the account's deletion, which asks again before it does anything (decision 994). */
  onDeleteAccount: () => void;
  /** The phone's permission and the account's switches for each push (decision 1001). */
  pushes: PushSettingsProps;
};

type LockRowProps = Pick<SettingsScreenProps, 'lockMethodName' | 'isLockOn' | 'onLockChange'>;

/** The app lock: a switch at the row's end, held off on a phone with no screen lock, saying why. */
function LockRow({ lockMethodName, isLockOn, onLockChange }: LockRowProps) {
  const t = useTranslations('settings');

  return (
    <ListRow
      leading={<IconTile name="faceId" />}
      title={t('lock')}
      trailing={
        <Switch
          accessibilityLabel={t('lock')}
          isDisabled={!lockMethodName}
          isSelected={isLockOn}
          onSelectedChange={onLockChange}
        />
      }
    />
  );
}

/**
 * How the app reads, locks and tells you things (decisions 990 and 1001). The language and which
 * pushes you get are the account's, as on the dashboard, so they follow the person; the theme, the
 * lock and the permission to push are this phone's. Each saves as it changes. Grouped as iOS's own
 * Settings are (decision 1015): rows on cards, each led by its icon, its control at its end.
 */
export function SettingsScreen(props: SettingsScreenProps) {
  const t = useTranslations('settings');
  const scheme = useColorScheme();

  return (
    <Screen edges={SCROLLS_BELOW_HEADER}>
      <ScrollView
        contentContainerClassName="px-5 pb-3 pt-4"
        contentInsetAdjustmentBehavior="automatic"
      >
        <Reveal className="gap-6">
          <View className="gap-2">
            <ListCard inset="leading" look="inset">
              <ChoiceRow
                choices={LANGUAGES}
                icon="language"
                label={(language) => LANGUAGE_NAMES[language]}
                note={t('languageNote')}
                onChange={props.onLanguageChange}
                title={t('language')}
                value={props.language}
              />
              <ChoiceRow
                choices={THEME_CHOICES}
                // The theme the phone is drawn in now, whichever way it was chosen.
                icon={scheme === 'dark' ? 'moon' : 'sun'}
                label={(theme) => t(theme)}
                note={t('themeNote')}
                onChange={props.onThemeChange}
                title={t('theme')}
                value={props.theme}
              />
              <LockRow
                isLockOn={props.isLockOn}
                lockMethodName={props.lockMethodName}
                onLockChange={props.onLockChange}
              />
            </ListCard>
            {/* What the lock does, as iOS's Settings explains a switch: under its card. */}
            <Text className="px-4 text-sm text-muted">
              {props.lockMethodName === null
                ? t('lockUnavailable')
                : t('lockNote', { method: props.lockMethodName ?? '…' })}
            </Text>
          </View>

          <Section footer={t('notificationsNote')} title={t('notifications')}>
            <PushSettings {...props.pushes} />
          </Section>

          <Section footer={t('deleteNote')} title={t('account')}>
            <ListCard inset="leading" look="inset">
              <ListRow
                isDestructive
                leading={<IconTile name="delete" tone="danger" />}
                onPress={props.onDeleteAccount}
                title={t('deleteAccount')}
              />
            </ListCard>
          </Section>
        </Reveal>
      </ScrollView>
    </Screen>
  );
}
