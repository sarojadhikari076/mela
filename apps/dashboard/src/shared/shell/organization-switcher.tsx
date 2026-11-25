'use client';

import { Person, Persons, Plus } from '@gravity-ui/icons';
import type { Membership } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { SidebarPicker, type SidebarPickerItem } from './sidebar-picker';
import { useSidebar } from './sidebar-state';
import { useSwitchOrganization } from './use-account-actions';
import { MINE } from './workspaces';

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
  /** The organisation in use, or `MINE` in the person's own workspace. */
  activeId: string;
};

/** Mine, first in the list: the person's own functions, family and tickets. */
function useMineItem(): SidebarPickerItem {
  const t = useTranslations('pickers');

  return {
    id: MINE,
    name: t('mine'),
    detail: t('mineDetail'),
    thumbnail: (
      <span
        aria-hidden
        className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-accent-soft text-accent-soft-foreground"
      >
        <Person className="size-3.5" />
      </span>
    ),
  };
}

export function OrganizationSwitcher({ organizations, activeId }: OrganizationSwitcherProps) {
  const t = useTranslations('pickers');
  const roles = useTranslations('roles');
  const router = useRouter();
  const switchTo = useSwitchOrganization();
  const { isCollapsed, onNavigate } = useSidebar();
  const mine = useMineItem();
  const active = organizations.find(({ id }) => id === activeId);
  const selected = activeId === MINE ? mine : active && toItem(active, roles);

  return (
    <SidebarPicker
      action={{ id: NEW_ORGANIZATION, label: t('organisations.new'), icon: Plus }}
      emptyIcon={Persons}
      isCollapsed={isCollapsed}
      items={[mine, ...organizations.map((organization) => toItem(organization, roles))]}
      label={t('workspace', { name: selected?.name ?? '' })}
      selected={selected}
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
        } else if (id === MINE) {
          // Already in Mine, on an account page say: choosing it again leaves them where they are.
          if (activeId !== MINE) {
            router.push('/mine');
          }
        } else if (id !== activeId) {
          // From Mine, the organisation's own Home; within the organisations, where they were.
          void switchTo(id).then(() => {
            if (activeId === MINE) {
              router.push('/');
            }
          });
        }
      }}
    />
  );
}
