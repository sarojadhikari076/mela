'use client';

import {
  ArrowRightFromSquare,
  ArrowUpRightFromSquare,
  ChevronsExpandVertical,
  Gear,
  Person,
  Server,
} from '@gravity-ui/icons';
import {
  AvatarFallback,
  AvatarRoot,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  DropdownSection,
  DropdownTrigger,
  Label,
} from '@heroui/react';
import type { OrganizationRole, PlatformRole } from '@mela/contracts';
import { ThemeSegment } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { AccountSwitcher, initials } from './account-switcher';
import { LanguageSegment } from './language-segment';
import { useSidebar } from './sidebar-state';
import {
  useDeviceAccounts,
  useSignOut,
  useSignOutOfAccount,
  useSwitchAccount,
} from './use-account-actions';

/** The menu's own pages, by the key of the item that opens each. */
const PAGES = {
  settings: '/settings',
  account: '/account',
  platform: '/platform',
} as const;

/**
 * The accounts signed in on this browser besides this one (decision 615), and what each control
 * does: open a page, switch account, add one, or sign one or all of them out.
 */
function useUserMenuActions(email: string, doorUrl: string) {
  const router = useRouter();
  const signOut = useSignOut();
  const signOutOfAccount = useSignOutOfAccount();
  const accounts = useDeviceAccounts() ?? [];
  const current = accounts.find((account) => account.email === email);
  const others = accounts.filter((account) => account.email !== email);

  function onAction(key: string | number) {
    const id = String(key);

    if (id === 'sign-out-this' && current) {
      void signOutOfAccount(current.sessionToken);
    } else if (id === 'sign-out') {
      void signOut();
    } else if (id === 'door' && doorUrl) {
      window.open(doorUrl, '_blank', 'noopener,noreferrer');
    } else if (id in PAGES) {
      router.push(PAGES[id as keyof typeof PAGES]);
    }
  }

  return {
    others,
    canSignOutOfThis: others.length > 0 && current !== undefined,
    onSwitch: useSwitchAccount(),
    onAdd: () => {
      router.push('/add-account');
    },
    onAction,
  };
}

function PreferenceRows() {
  const t = useTranslations('account');

  return (
    <>
      <div className="flex items-center justify-between gap-3 px-3 pt-2">
        <span className="text-sm">{t('theme')}</span>
        <ThemeSegment
          labels={{ theme: t('theme'), system: t('system'), light: t('light'), dark: t('dark') }}
        />
      </div>
      <div className="flex items-center justify-between gap-3 border-b border-separator px-3 py-2">
        <span className="text-sm">{t('language')}</span>
        <LanguageSegment />
      </div>
    </>
  );
}

export type UserMenuProps = {
  name: string;
  email: string;
  /** Missing before there's an organisation, on setup and on a person's own pages. */
  role?: OrganizationRole;
  /** Mela staff, who can open the platform console from here. */
  platformRole?: PlatformRole | null;
  /** The door app's address, opened from the menu; empty where it isn't set. */
  doorUrl?: string;
  /** `block` is the sidebar's foot: avatar, name and role. `avatar` is the top bar's, on phones. */
  shape?: 'avatar' | 'block';
};

function BlockTrigger({ name, role }: Pick<UserMenuProps, 'name' | 'role'>) {
  const roles = useTranslations('roles');
  const { isCollapsed } = useSidebar();

  return (
    <>
      <AvatarRoot className="shrink-0" size="sm">
        <AvatarFallback>{initials(name)}</AvatarFallback>
      </AvatarRoot>
      {!isCollapsed && (
        <>
          <span className="flex min-w-0 flex-1 flex-col text-start">
            <span className="truncate text-sm font-medium">{name}</span>
            {role && <span className="truncate text-xs text-muted">{roles(role)}</span>}
          </span>
          <ChevronsExpandVertical aria-hidden className="size-4 shrink-0 text-muted" />
        </>
      )}
    </>
  );
}

/** The person's own menu (decision 742): their account, the organisation, theme, language, sign out. */
export function UserMenu({
  name,
  email,
  role,
  platformRole,
  doorUrl = '',
  shape = 'avatar',
}: UserMenuProps) {
  const t = useTranslations('account');
  const { others, canSignOutOfThis, onSwitch, onAdd, onAction } = useUserMenuActions(
    email,
    doorUrl,
  );
  const signOutLabel = others.length > 0 ? t('signOutOfAll') : t('signOut');

  return (
    <DropdownRoot>
      <DropdownTrigger
        aria-label={t('menuFor', { name })}
        className={
          shape === 'block'
            ? 'flex min-h-12 w-full min-w-0 items-center gap-2.5 rounded-lg px-2 outline-none hover:bg-default focus-visible:ring-2 focus-visible:ring-focus'
            : 'rounded-full'
        }
      >
        {shape === 'block' ? (
          <BlockTrigger name={name} role={role} />
        ) : (
          <AvatarRoot size="sm">
            <AvatarFallback>{initials(name)}</AvatarFallback>
          </AvatarRoot>
        )}
      </DropdownTrigger>
      <DropdownPopover
        className="min-w-64"
        placement={shape === 'block' ? 'top start' : 'bottom end'}
      >
        <AccountSwitcher
          name={name}
          email={email}
          role={role}
          others={others}
          onSwitch={(account) => void onSwitch(account.sessionToken)}
          onAdd={onAdd}
        />
        <PreferenceRows />
        <DropdownMenu aria-label={t('account')} onAction={onAction}>
          <DropdownSection>
            <DropdownItem id="account" textValue={t('yourAccount')}>
              <Person aria-hidden />
              <Label>{t('yourAccount')}</Label>
            </DropdownItem>
            {role ? (
              <DropdownItem id="settings" textValue={t('organisationSettings')}>
                <Gear aria-hidden />
                <Label>{t('organisationSettings')}</Label>
              </DropdownItem>
            ) : null}
          </DropdownSection>
          <DropdownSection>
            {platformRole ? (
              <DropdownItem id="platform" textValue={t('platform')}>
                <Server aria-hidden />
                <Label>{t('platform')}</Label>
              </DropdownItem>
            ) : null}
            {role && doorUrl ? (
              <DropdownItem id="door" textValue={t('openDoorApp')}>
                <ArrowUpRightFromSquare aria-hidden />
                <Label>{t('openDoorApp')}</Label>
              </DropdownItem>
            ) : null}
            {canSignOutOfThis ? (
              <DropdownItem id="sign-out-this" textValue={t('signOutOfThis')}>
                <ArrowRightFromSquare aria-hidden />
                <Label>{t('signOutOfThis')}</Label>
              </DropdownItem>
            ) : null}
            <DropdownItem id="sign-out" textValue={signOutLabel} variant="danger">
              <ArrowRightFromSquare aria-hidden />
              <Label>{signOutLabel}</Label>
            </DropdownItem>
          </DropdownSection>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}
