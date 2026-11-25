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
import { phoneOfStandIn, type OrganizationRole, type PlatformRole } from '@mela/contracts';
import { initials } from '@mela/i18n';
import { ThemeSegment } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { ACCOUNT, SignedInAs, SwitchAccountItem } from './account-switcher';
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
  'add-account': '/add-account',
} as const;

/**
 * The accounts signed in on this browser besides this one (decision 615), and what each item
 * does: open a page, switch account, or sign one or all of them out.
 */
function useUserMenuActions(email: string, doorUrl: string) {
  const router = useRouter();
  const signOut = useSignOut();
  const signOutOfAccount = useSignOutOfAccount();
  const switchAccount = useSwitchAccount();
  const accounts = useDeviceAccounts() ?? [];
  const current = accounts.find((account) => account.email === email);
  const others = accounts.filter((account) => account.email !== email);

  function onAction(key: string | number) {
    const id = String(key);

    if (id.startsWith(ACCOUNT)) {
      void switchAccount(id.slice(ACCOUNT.length));
    } else if (id === 'sign-out-this' && current) {
      void signOutOfAccount(current.sessionToken);
    } else if (id === 'sign-out') {
      void signOut();
    } else if (id === 'door' && doorUrl) {
      window.open(doorUrl, '_blank', 'noopener,noreferrer');
    } else if (id in PAGES) {
      router.push(PAGES[id as keyof typeof PAGES]);
    }
  }

  return { others, canSignOutOfThis: others.length > 0 && current !== undefined, onAction };
}

function PreferenceRows() {
  const t = useTranslations('account');

  return (
    <div className="flex flex-col gap-1 border-b border-separator px-3 py-2">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <span className="text-sm">{t('theme')}</span>
        <ThemeSegment
          labels={{ theme: t('theme'), system: t('system'), light: t('light'), dark: t('dark') }}
        />
      </div>
      <div className="flex min-h-9 items-center justify-between gap-3">
        <span className="text-sm">{t('language')}</span>
        <LanguageSegment />
      </div>
    </div>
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

type MonogramProps = { name: string };

/** The name's initials, or a figure for an account with no name yet, never a number's "+". */
function Monogram({ name }: MonogramProps) {
  const letters = initials(name);

  return (
    <AvatarFallback>{letters ? letters : <Person aria-hidden className="size-4" />}</AvatarFallback>
  );
}

type BlockTriggerProps = Pick<UserMenuProps, 'name' | 'role'> & { shownName: string };

function BlockTrigger({ name, shownName, role }: BlockTriggerProps) {
  const roles = useTranslations('roles');
  const { isCollapsed } = useSidebar();

  return (
    <>
      <AvatarRoot className="shrink-0" size="sm">
        <Monogram name={name} />
      </AvatarRoot>
      {!isCollapsed && (
        <>
          <span className="flex min-w-0 flex-1 flex-col text-start">
            <span className="truncate text-sm font-medium">{shownName}</span>
            {role && <span className="truncate text-xs text-muted">{roles(role)}</span>}
          </span>
          <ChevronsExpandVertical aria-hidden className="size-4 shrink-0 text-muted" />
        </>
      )}
    </>
  );
}

type PlacesSectionProps = Pick<UserMenuProps, 'role' | 'platformRole' | 'doorUrl'>;

/** The other places this person works: the organisation's settings, the console, the door app. */
function PlacesSection({ role, platformRole, doorUrl }: PlacesSectionProps) {
  const t = useTranslations('account');

  if (!role && !platformRole) {
    return null;
  }

  return (
    <DropdownSection>
      {role ? (
        <DropdownItem id="settings" textValue={t('organisationSettings')}>
          <Gear aria-hidden />
          <Label>{t('organisationSettings')}</Label>
        </DropdownItem>
      ) : null}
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
    </DropdownSection>
  );
}

type SignOutSectionProps = { canSignOutOfThis: boolean; hasOthers: boolean };

/** Signing out of this account alone, while there are others, or of every one. */
function SignOutSection({ canSignOutOfThis, hasOthers }: SignOutSectionProps) {
  const t = useTranslations('account');
  const signOutLabel = hasOthers ? t('signOutOfAll') : t('signOut');

  return (
    <DropdownSection>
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
  );
}

/**
 * The person's own menu (decisions 742 and 893), as HeroUI's account menu is drawn: who is signed
 * in as words at its head, theme and language, then items: their account, the other accounts on
 * this browser as a submenu, the organisation, the console, the door app, and signing out.
 */
export function UserMenu({
  name,
  email,
  role,
  platformRole,
  doorUrl = '',
  shape = 'avatar',
}: UserMenuProps) {
  const t = useTranslations('account');
  const { isCollapsed } = useSidebar();
  const { others, canSignOutOfThis, onAction } = useUserMenuActions(email, doorUrl);
  const isBlock = shape === 'block';
  // An account made by a texted code has a stand-in address and, at first, no name (1123).
  const contact = phoneOfStandIn(email) ?? email;
  const shownName = name.trim() || contact;

  return (
    <DropdownRoot>
      <DropdownTrigger
        aria-label={t('menuFor', { name: shownName })}
        className={
          isBlock
            ? `flex min-h-12 w-full min-w-0 items-center gap-2.5 rounded-lg outline-none hover:bg-default focus-visible:ring-2 focus-visible:ring-focus ${isCollapsed ? 'justify-center' : 'px-2'}`
            : 'rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-focus'
        }
      >
        {isBlock ? (
          <BlockTrigger name={name} role={role} shownName={shownName} />
        ) : (
          <AvatarRoot size="sm">
            <Monogram name={name} />
          </AvatarRoot>
        )}
      </DropdownTrigger>
      <DropdownPopover
        className="w-72 max-w-[calc(100vw-1rem)]"
        placement={isBlock ? 'top start' : 'bottom end'}
      >
        <SignedInAs email={contact} name={shownName} role={role} />
        <PreferenceRows />
        <DropdownMenu aria-label={t('account')} onAction={onAction}>
          <DropdownSection>
            <DropdownItem id="account" textValue={t('yourAccount')}>
              <Person aria-hidden />
              <Label>{t('yourAccount')}</Label>
            </DropdownItem>
            <SwitchAccountItem others={others} onAction={onAction} />
          </DropdownSection>
          <PlacesSection doorUrl={doorUrl} platformRole={platformRole} role={role} />
          <SignOutSection canSignOutOfThis={canSignOutOfThis} hasOthers={others.length > 0} />
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}
