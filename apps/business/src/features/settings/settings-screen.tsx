import { LANGUAGE_NAMES, LANGUAGES, type Language } from '@mela/contracts';
import { THEME_CHOICES, type ThemeChoice } from '@mela/native/appearance';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, Label, Radio, RadioGroup, Separator, Surface, Switch } from 'heroui-native';
import { Fragment, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useTranslations } from 'use-intl';

type SectionProps = { title: string; note: string; children: ReactNode };

/** A setting's name, where it's kept, and its control, as the dashboard's account page has them. */
function Section({ title, note, children }: SectionProps) {
  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
          {title}
        </Text>
        <Text className="text-sm text-muted">{note}</Text>
      </View>
      {children}
    </View>
  );
}

type ChoicesProps<T extends string> = {
  choices: readonly T[];
  value: T;
  label: (choice: T) => string;
  onChange: (choice: T) => void;
};

/** One of a few choices, each a row that says what it is. */
function Choices<T extends string>({ choices, value, label, onChange }: ChoicesProps<T>) {
  return (
    <Surface className="py-1">
      <RadioGroup
        onValueChange={(picked) => {
          const next = choices.find((choice) => choice === picked);

          if (next !== undefined && next !== value) {
            onChange(next);
          }
        }}
        value={value}
      >
        {choices.map((choice, index) => (
          <Fragment key={choice}>
            {index > 0 && <Separator />}
            <RadioGroup.Item accessibilityLabel={label(choice)} className="py-3" value={choice}>
              <Label>{label(choice)}</Label>
              <Radio />
            </RadioGroup.Item>
          </Fragment>
        ))}
      </RadioGroup>
    </Surface>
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
};

/**
 * How the app reads and locks (decision 990). The language is the account's, as on the dashboard,
 * so it follows the person; the theme and the lock are this phone's. Each saves as it changes.
 */
export function SettingsScreen(props: SettingsScreenProps) {
  const t = useTranslations('settings');
  const { lockMethodName } = props;

  return (
    <Screen edges={BELOW_HEADER}>
      <ScrollView contentContainerClassName="gap-8 p-6" contentInsetAdjustmentBehavior="automatic">
        <Section note={t('languageNote')} title={t('language')}>
          <Choices
            choices={LANGUAGES}
            label={(language) => LANGUAGE_NAMES[language]}
            onChange={props.onLanguageChange}
            value={props.language}
          />
        </Section>

        <Section note={t('themeNote')} title={t('theme')}>
          <Choices
            choices={THEME_CHOICES}
            label={(theme) => t(theme)}
            onChange={props.onThemeChange}
            value={props.theme}
          />
        </Section>

        <Section
          note={
            lockMethodName === null
              ? t('lockUnavailable')
              : t('lockNote', { method: lockMethodName ?? '…' })
          }
          title={t('lock')}
        >
          <Surface className="flex-row items-center justify-between gap-4">
            <Label className="flex-1">{t('lock')}</Label>
            <Switch
              accessibilityLabel={t('lock')}
              isDisabled={!lockMethodName}
              isSelected={props.isLockOn}
              onSelectedChange={props.onLockChange}
            />
          </Surface>
        </Section>

        <Section note={t('deleteNote')} title={t('account')}>
          <Button className="self-start" onPress={props.onDeleteAccount} variant="danger-soft">
            {t('deleteAccount')}
          </Button>
        </Section>
      </ScrollView>
    </Screen>
  );
}
