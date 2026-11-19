'use client';

import {
  ArrowRightFromSquare,
  ArrowUpRightFromSquare,
  CirclePlus,
  ChartBar,
  ClockArrowRotateLeft,
  CreditCard,
  Display,
  Globe,
  Moon,
  Palette,
  Percent,
  Person,
  PersonPlus,
  Persons,
  Server,
  Shield,
  Sun,
} from '@gravity-ui/icons';
import type { Language, Membership, OrganizationRole, PlatformRole } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';

import type { NavIcon } from '../../lib/navigation';
import { SETTINGS_HREFS, settingsPagesFor, type SettingsPageId } from '../settings/settings-pages';

import {
  COMMAND,
  commandOf,
  otherLanguages,
  otherOrganizations,
  THEMES,
  type Theme,
} from './command-items';
import type { CommandItem } from './command-section';
import { useChooseLanguage, useSignOut, useSwitchOrganization } from './use-account-actions';

/** Each language named in itself, so someone who reads only one can find it (decision 442). */
const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', ne: 'नेपाली' };

/** Settings' pages past General, which the sidebar's Settings already opens. */
const SETTINGS_ICONS: Record<Exclude<SettingsPageId, 'general'>, NavIcon> = {
  branding: Palette,
  profile: Globe,
  payments: CreditCard,
  tax: Percent,
  plan: ChartBar,
  team: Person,
  activity: ClockArrowRotateLeft,
};

const THEME_ICONS: Record<Theme, NavIcon> = { system: Display, light: Sun, dark: Moon };

export type AccountCommandsArgs = {
  role: OrganizationRole;
  memberships: Membership[];
  activeId: string;
  platformRole: PlatformRole | null;
  /** The door app, for selling and scanning; empty where it isn't configured. */
  doorUrl: string;
};

/**
 * What the palette offers beyond the menu: the settings tabs, the account and its organisations,
 * language and theme, and the door app. Each runs the code its own menu runs.
 */
export function useAccountCommands({
  role,
  memberships,
  activeId,
  platformRole,
  doorUrl,
}: AccountCommandsArgs) {
  const t = useTranslations('palette');
  const account = useTranslations('account');
  const roles = useTranslations('roles');
  const pickers = useTranslations('pickers');
  const signOut = useSignOut();
  const switchTo = useSwitchOrganization();
  const { language, choose } = useChooseLanguage();
  const { setTheme } = useTheme();

  const active = memberships.find(({ id }) => id === activeId);
  const settings: CommandItem[] = (
    active ? settingsPagesFor({ role, offers: active.offers, currency: active.currency }) : []
  ).flatMap((page) =>
    page === 'general'
      ? []
      : [
          {
            id: SETTINGS_HREFS[page],
            label: t(`settings.${page}`),
            keywords: t(`settingsKeywords.${page}`),
            icon: SETTINGS_ICONS[page],
          },
        ],
  );

  const accountItems: CommandItem[] = [
    ...otherOrganizations(memberships, activeId).map(({ id, name, role: theirRole }) => ({
      id: `${COMMAND.organization}${id}`,
      label: t('switchTo', { name }),
      keywords: 'organisation switch',
      detail: roles(theirRole),
      icon: Persons,
    })),
    { id: '/organizations/new', label: pickers('organisations.new'), icon: CirclePlus },
    ...otherLanguages(language).map((id) => ({
      id: `${COMMAND.language}${id}`,
      label: t('language', { name: LANGUAGE_NAMES[id] }),
      keywords: 'language bhasa भाषा',
      icon: Globe,
    })),
    ...THEMES.map((theme) => ({
      id: `${COMMAND.theme}${theme}`,
      label: t('theme', { name: account(theme) }),
      keywords: 'appearance colour mode',
      icon: THEME_ICONS[theme],
    })),
    ...(doorUrl
      ? [
          {
            id: COMMAND.doorApp,
            label: t('doorApp'),
            keywords: t('doorKeywords'),
            icon: ArrowUpRightFromSquare,
          },
        ]
      : []),
    ...(platformRole ? [{ id: '/platform', label: account('platform'), icon: Server }] : []),
    {
      id: '/add-account',
      label: account('addAccount'),
      keywords: 'switch account',
      icon: PersonPlus,
    },
    {
      id: '/account/security',
      label: account('security'),
      keywords: t('securityKeywords'),
      icon: Shield,
    },
    { id: COMMAND.signOut, label: account('signOut'), icon: ArrowRightFromSquare },
  ];

  /** Runs an id from `COMMAND`; false for an address, which the palette opens itself. */
  function run(id: string): boolean {
    const command = commandOf(id);

    switch (command?.kind) {
      case 'organization':
        void switchTo(command.id);
        return true;
      case 'language':
        choose(command.id);
        return true;
      case 'theme':
        setTheme(command.id);
        return true;
      case 'sign-out':
        void signOut();
        return true;
      case 'door-app':
        window.open(doorUrl, '_blank', 'noopener');
        return true;
      default:
        return false;
    }
  }

  return { settings, account: accountItems, run };
}
