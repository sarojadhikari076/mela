'use client';

import { Persons, Plus } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import type { Membership } from '@mela/contracts';
import { ORGANIZATION_ROLE_LABELS } from '@mela/contracts';
import { useRouter } from 'next/navigation';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';

import { SidebarPicker, type SidebarPickerItem } from './sidebar-picker';
import { useSidebar } from './sidebar-state';

const NEW_ORGANIZATION = 'new-organization';

function toItem({ id, name, role }: Membership): SidebarPickerItem {
  return {
    id,
    name,
    detail: ORGANIZATION_ROLE_LABELS[role],
    thumbnail: (
      <span
        aria-hidden
        className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-default text-xs font-semibold text-default-foreground"
      >
        {name.charAt(0).toUpperCase()}
      </span>
    ),
  };
}

export type OrganizationSwitcherProps = {
  organizations: Membership[];
  activeId: string;
};

export function OrganizationSwitcher({ organizations, activeId }: OrganizationSwitcherProps) {
  const router = useRouter();
  const { isCollapsed, onNavigate } = useSidebar();
  const active = organizations.find(({ id }) => id === activeId);

  async function switchTo(organizationId: string) {
    const failure = await runAuthCall(() => authClient.organization.setActive({ organizationId }));

    if (failure) {
      toast.danger(failure);
      return;
    }

    router.refresh();
  }

  return (
    <SidebarPicker
      action={{ id: NEW_ORGANIZATION, label: 'New organisation', icon: Plus }}
      emptyIcon={Persons}
      isCollapsed={isCollapsed}
      items={organizations.map(toItem)}
      label={`Organisation: ${active?.name ?? ''}. Switch organisation`}
      noun="organisations"
      placeholder="Choose an organisation"
      selected={active && toItem(active)}
      onChoose={(id) => {
        onNavigate?.();

        if (id === NEW_ORGANIZATION) {
          router.push('/organizations/new');
        } else if (id !== activeId) {
          void switchTo(id);
        }
      }}
    />
  );
}
