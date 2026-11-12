import {
  LANGUAGES,
  roleCan,
  type Language,
  type Membership,
  type OrganizationRole,
} from '@mela/contracts';

/** Ids of what the palette does, rather than an address it opens. */
export const COMMAND = {
  sidebar: 'action:sidebar',
  signOut: 'action:sign-out',
  doorApp: 'action:door-app',
  organization: 'organization:',
  language: 'language:',
  theme: 'theme:',
} as const;

export const THEMES = ['system', 'light', 'dark'] as const;

export type Theme = (typeof THEMES)[number];

/** A settings tab past General, which is Settings itself. */
export type SettingsTab = 'payouts' | 'vat' | 'system';

/** The settings tabs a role sees, as the settings page shows them. */
export function settingsTabsFor(role: OrganizationRole): SettingsTab[] {
  return [
    ...(roleCan(role, 'read', 'PayoutAccount') ? (['payouts'] as const) : []),
    ...(roleCan(role, 'read', 'VatSettings') ? (['vat'] as const) : []),
    'system',
  ];
}

/** The person's other organisations, to switch to. */
export function otherOrganizations(memberships: readonly Membership[], activeId: string) {
  return memberships.filter(({ id }) => id !== activeId);
}

/** The languages the dashboard isn't in, to change to. */
export function otherLanguages(current: string): Language[] {
  return LANGUAGES.filter((language) => language !== current);
}

/** What an id from `COMMAND` asks for, or null for an address. */
export type Command =
  | { kind: 'sidebar' | 'sign-out' | 'door-app' }
  | { kind: 'organization'; id: string }
  | { kind: 'language'; id: string }
  | { kind: 'theme'; id: string };

export function commandOf(id: string): Command | null {
  if (id === COMMAND.sidebar) {
    return { kind: 'sidebar' };
  }

  if (id === COMMAND.signOut) {
    return { kind: 'sign-out' };
  }

  if (id === COMMAND.doorApp) {
    return { kind: 'door-app' };
  }

  for (const kind of ['organization', 'language', 'theme'] as const) {
    if (id.startsWith(COMMAND[kind])) {
      return { kind, id: id.slice(COMMAND[kind].length) };
    }
  }

  return null;
}
