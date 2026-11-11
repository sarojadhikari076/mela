'use client';

import { ArrowRightFromSquare, Gear, Persons, Server, Shield } from '@gravity-ui/icons';
import {
  AvatarFallback,
  AvatarRoot,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  DropdownSection,
  DropdownTrigger,
  Label,
  toast,
} from '@heroui/react';
import type { OrganizationRole, PlatformRole } from '@mela/contracts';
import { ThemeSegment } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';

import { LanguageSegment } from './language-segment';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

export type UserMenuProps = {
  name: string;
  email: string;
  /** Missing during setup, before there's an organisation. */
  role?: OrganizationRole;
  /** Mela staff, who can open the platform console from here. */
  platformRole?: PlatformRole | null;
};

export function UserMenu({ name, email, role, platformRole }: UserMenuProps) {
  const t = useTranslations('account');
  const nav = useTranslations('nav');
  const roles = useTranslations('roles');
  const router = useRouter();

  async function signOut() {
    const failure = await runAuthCall(() => authClient.signOut());

    if (failure) {
      toast.danger(failure);
      return;
    }

    router.replace('/sign-in');
    router.refresh();
  }

  function onAction(key: string | number) {
    if (key === 'sign-out') {
      void signOut();
    } else if (key === 'team') {
      router.push('/team');
    } else if (key === 'settings') {
      router.push('/settings');
    } else if (key === 'security') {
      router.push('/security');
    } else if (key === 'platform') {
      router.push('/platform');
    }
  }

  return (
    <DropdownRoot>
      <DropdownTrigger aria-label={t('menu')} className="rounded-full">
        <AvatarRoot size="sm">
          <AvatarFallback>{initials(name)}</AvatarFallback>
        </AvatarRoot>
      </DropdownTrigger>
      <DropdownPopover className="min-w-64" placement="bottom end">
        <div className="flex items-center gap-3 border-b border-separator p-3">
          <AvatarRoot size="sm">
            <AvatarFallback>{initials(name)}</AvatarFallback>
          </AvatarRoot>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <span className="truncate text-sm font-medium">{name}</span>
              {role && <Chip size="sm">{roles(role)}</Chip>}
            </div>
            <span className="truncate text-xs text-muted">{email}</span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 px-3 pt-2">
          <span className="text-sm">{t('theme')}</span>
          <ThemeSegment
            labels={{
              theme: t('theme'),
              system: t('system'),
              light: t('light'),
              dark: t('dark'),
            }}
          />
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-separator px-3 py-2">
          <span className="text-sm">{t('language')}</span>
          <LanguageSegment />
        </div>
        <DropdownMenu aria-label={t('account')} onAction={onAction}>
          {role ? (
            <DropdownSection>
              <DropdownItem id="team" textValue={nav('team')}>
                <Persons aria-hidden />
                <Label>{nav('team')}</Label>
              </DropdownItem>
              <DropdownItem id="settings" textValue={nav('settings')}>
                <Gear aria-hidden />
                <Label>{nav('settings')}</Label>
              </DropdownItem>
            </DropdownSection>
          ) : null}
          {platformRole ? (
            <DropdownSection>
              <DropdownItem id="platform" textValue={t('platform')}>
                <Server aria-hidden />
                <Label>{t('platform')}</Label>
              </DropdownItem>
            </DropdownSection>
          ) : null}
          <DropdownSection>
            <DropdownItem id="security" textValue={t('security')}>
              <Shield aria-hidden />
              <Label>{t('security')}</Label>
            </DropdownItem>
            <DropdownItem id="sign-out" textValue={t('signOut')} variant="danger">
              <ArrowRightFromSquare aria-hidden />
              <Label>{t('signOut')}</Label>
            </DropdownItem>
          </DropdownSection>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}
