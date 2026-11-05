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
import type { OrganizationRole, PlatformRole } from '@ticketpulse/contracts';
import { ORGANIZATION_ROLE_LABELS } from '@ticketpulse/contracts';
import { ThemeSegment } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';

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
  /** TicketPulse staff, who can open the platform console from here. */
  platformRole?: PlatformRole | null;
};

export function UserMenu({ name, email, role, platformRole }: UserMenuProps) {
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
      <DropdownTrigger aria-label="Account menu" className="rounded-full">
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
              {role && <Chip size="sm">{ORGANIZATION_ROLE_LABELS[role]}</Chip>}
            </div>
            <span className="truncate text-xs text-muted">{email}</span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-separator px-3 py-2">
          <span className="text-sm">Theme</span>
          <ThemeSegment />
        </div>
        <DropdownMenu aria-label="Account" onAction={onAction}>
          {role ? (
            <DropdownSection>
              <DropdownItem id="team" textValue="Team">
                <Persons aria-hidden />
                <Label>Team</Label>
              </DropdownItem>
              <DropdownItem id="settings" textValue="Settings">
                <Gear aria-hidden />
                <Label>Settings</Label>
              </DropdownItem>
            </DropdownSection>
          ) : null}
          {platformRole ? (
            <DropdownSection>
              <DropdownItem id="platform" textValue="Platform console">
                <Server aria-hidden />
                <Label>Platform console</Label>
              </DropdownItem>
            </DropdownSection>
          ) : null}
          <DropdownSection>
            <DropdownItem id="security" textValue="Security">
              <Shield aria-hidden />
              <Label>Security</Label>
            </DropdownItem>
            <DropdownItem id="sign-out" textValue="Sign out" variant="danger">
              <ArrowRightFromSquare aria-hidden />
              <Label>Sign out</Label>
            </DropdownItem>
          </DropdownSection>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}
