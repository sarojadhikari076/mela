'use client';

import { Persons, Plus } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import type { Membership } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';

import { SidebarPicker, type SidebarPickerItem } from './sidebar-picker';
import { useSidebar } from './sidebar-state';

const NEW_ORGANIZATION = 'new-organization';

type RoleWords = ReturnType<typeof useTranslations<'roles'>>;

function toItem({ id, name, role }: Membership, roles: RoleWords): SidebarPickerItem {
  return {
    id,
    name,
    detail: roles(role),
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
  const t = useTranslations('pickers');
  const roles = useTranslations('roles');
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
      action={{ id: NEW_ORGANIZATION, label: t('organisations.new'), icon: Plus }}
      emptyIcon={Persons}
      isCollapsed={isCollapsed}
      items={organizations.map((organization) => toItem(organization, roles))}
      label={t('organisation', { name: active?.name ?? '' })}
      selected={active && toItem(active, roles)}
      words={{
        search: t('organisations.search'),
        list: t('organisations.list'),
        noMatch: t('organisations.noMatch'),
        placeholder: t('organisations.placeholder'),
      }}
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
