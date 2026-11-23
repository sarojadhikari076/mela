import { LANGUAGE_NAMES, LANGUAGES, type Language, type StartPage } from '@mela/contracts';
import { THEME_CHOICES, type ThemeChoice } from '@mela/native/appearance';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Segment } from '@mela/native/ui/segment';
import { Switch } from 'heroui-native';
import { useColorScheme, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { showMenu } from '../../shared/action-menu';
import { InitialsAvatar } from '../../shared/initials-avatar';
import { organisationPageIcon, type OrganisationPage } from '../../shared/organisation-pages';
import { SettingsPage } from '../../shared/settings-page';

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
  /** Who is signed in, which heads the page and opens their profile. */
  person: { name: string; email: string };
  onOpenProfile: () => void;
  language: Language;
  onLanguageChange: (language: Language) => void;
  /**
   * The page the account opens on and the ones it may (decision 1028), with the first tab's own
   * name, Today at a venue and Home elsewhere; null while read, or with Home the only one.
   */
  startPage: { value: StartPage; choices: readonly StartPage[]; firstTab: 'home' | 'today' } | null;
  onStartPageChange: (page: StartPage) => void;
  theme: ThemeChoice;
  onThemeChange: (theme: ThemeChoice) => void;
  /** How the phone unlocks, in words; null with no screen lock, undefined until it's known. */
  lockMethodName: string | null | undefined;
  isLockOn: boolean;
  onLockChange: (on: boolean) => void;
  /** How pushes stand on this phone, in a word, beside the row that opens them. */
  notificationsSummary: string;
  onOpenNotifications: () => void;
  onOpenSecurity: () => void;
  /**
   * The organisation in use and the settings pages this person's role opens for it, or null where
   * none does (decision 1018).
   */
  organisation: { name: string; pages: readonly OrganisationPage[] } | null;
  onOpenOrganisationPage: (page: OrganisationPage) => void;
  /** How many organisations the account is on, beside the row that lists them. */
  organisationCount: number;
  onOpenOrganisations: () => void;
  /** Mela's console, for a platform admin or support; undefined for everyone else (1029). */
  onOpenConsole?: () => void;
  /** To the account's deletion, which asks again before it does anything (decision 994). */
  onDeleteAccount: () => void;
};

/** Each start page by its tab's name, as the tab bar says it. */
const START_TAB_NAMES = {
  EVENTS: 'events',
  CALENDAR: 'calendar',
  BOOKINGS: 'bookings',
} as const satisfies Record<Exclude<StartPage, 'HOME'>, string>;

type StartPageRowProps = {
  startPage: NonNullable<SettingsScreenProps['startPage']>;
  onChange: (page: StartPage) => void;
};

/**
 * Which tab the app opens on after signing in, saved to the account as the dashboard's is: the one
 * chosen at the row's end, the others in a menu, as iOS's Settings picks one of several. Four
 * tabs' names don't fit a segmented control's width, in Nepali least of all.
 */
function StartPageRow({ startPage, onChange }: StartPageRowProps) {
  const t = useTranslations('settings');
  const tabs = useTranslations('tabs');
  const name = (page: StartPage) =>
    tabs(page === 'HOME' ? startPage.firstTab : START_TAB_NAMES[page]);

  return (
    <ListRow
      leading={<IconTile name="home" />}
      onPress={() => {
        showMenu({
          title: t('startPage'),
          message: t('startPageNote'),
          cancel: t('cancel'),
          actions: startPage.choices
            .filter((page) => page !== startPage.value)
            .map((page) => ({
              label: name(page),
              onPress: () => {
                onChange(page);
              },
            })),
        });
      }}
      pressOpens="menu"
      title={t('startPage')}
      value={name(startPage.value)}
    />
  );
}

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

type OrganisationSectionProps = {
  name: string;
  pages: readonly OrganisationPage[];
  onOpen: (page: OrganisationPage) => void;
};

/** The organisation in use, by name, and each of its settings pages this person may open. */
function OrganisationSection({ name, pages, onOpen }: OrganisationSectionProps) {
  const t = useTranslations('orgPages');

  return (
    <Section title={name}>
      <ListCard inset="leading" look="inset">
        {pages.map((page) => (
          <ListRow
            key={page}
            leading={<IconTile name={organisationPageIcon(page)} />}
            onPress={() => {
              onOpen(page);
            }}
            title={t(page)}
          />
        ))}
      </ListCard>
    </Section>
  );
}

/**
 * Settings, as iOS's own is laid out (decisions 990, 994 and 1015): who is signed in at its head,
 * opening their profile; the language, the tab the app opens on, and this phone's theme and lock,
 * saving as they change; then the
 * pages for notifications, security and the account's organisations; the organisation in use's
 * own settings, as far as the person's role opens them; and deleting the account, apart and last.
 */
export function SettingsScreen(props: SettingsScreenProps) {
  const t = useTranslations('settings');
  const scheme = useColorScheme();

  return (
    <SettingsPage>
      <ListCard look="inset">
        <ListRow
          leading={<InitialsAvatar name={props.person.name} />}
          onPress={props.onOpenProfile}
          subtitle={props.person.email}
          title={props.person.name}
        />
      </ListCard>

      <Section footer={lockNote(props, t)} title={t('thisPhone')}>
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
          {props.startPage !== null && (
            <StartPageRow onChange={props.onStartPageChange} startPage={props.startPage} />
          )}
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
      </Section>

      <ListCard inset="leading" look="inset">
        <ListRow
          leading={<IconTile name="bell" />}
          onPress={props.onOpenNotifications}
          title={t('notifications')}
          value={props.notificationsSummary}
        />
        <ListRow
          leading={<IconTile name="lock" />}
          onPress={props.onOpenSecurity}
          title={t('security')}
        />
        <ListRow
          leading={<IconTile name="organisations" />}
          onPress={props.onOpenOrganisations}
          title={t('organisations')}
          value={String(props.organisationCount)}
        />
      </ListCard>

      {props.organisation !== null && props.organisation.pages.length > 0 && (
        <OrganisationSection
          name={props.organisation.name}
          onOpen={props.onOpenOrganisationPage}
          pages={props.organisation.pages}
        />
      )}

      {props.onOpenConsole !== undefined && (
        // Mela's own back office reads in English, as on the web (decision 442).
        <ListCard inset="leading" look="inset">
          <ListRow
            leading={<IconTile name="server" />}
            onPress={props.onOpenConsole}
            subtitle="For Mela’s own staff"
            title="Mela console"
          />
        </ListCard>
      )}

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
    </SettingsPage>
  );
}

type SettingsWords = ReturnType<typeof useTranslations<'settings'>>;

/** What the lock does, as iOS's Settings explains a switch: under its card. */
function lockNote({ lockMethodName }: SettingsScreenProps, t: SettingsWords): string {
  return lockMethodName === null
    ? t('lockUnavailable')
    : t('lockNote', { method: lockMethodName ?? '…' });
}
