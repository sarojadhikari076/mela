'use client';

import { ArrowRightFromSquare, Gear, Persons } from '@gravity-ui/icons';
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
  toast,
} from '@heroui/react';
import { useRouter } from 'next/navigation';

import { authClient, runAuthCall } from '../lib/auth-client';
import { ROLE_LABELS } from '../lib/roles';
import type { OrganizationRole } from '@ticketpulse/contracts';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

export function UserMenu({
  name,
  email,
  organizationName,
  role,
}: {
  name: string;
  email: string;
  /** Missing during setup, before there's an organisation. */
  organizationName?: string;
  role?: OrganizationRole;
}) {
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
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="truncate text-xs text-muted">{email}</span>
            {organizationName && role && (
              <span className="truncate text-xs text-muted">
                {ROLE_LABELS[role]} at {organizationName}
              </span>
            )}
          </div>
        </div>
        <DropdownMenu aria-label="Account" onAction={onAction}>
          {organizationName ? (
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
          <DropdownSection>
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
