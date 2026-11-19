'use client';

import { PersonPlus, Persons } from '@gravity-ui/icons';
import {
  AvatarFallback,
  AvatarRoot,
  Chip,
  Description,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownSection,
  DropdownSubmenuIndicator,
  DropdownSubmenuTrigger,
  Label,
} from '@heroui/react';
import type { OrganizationRole } from '@mela/contracts';
import { useIsCompactWindow } from '@mela/ui';
import { useTranslations } from 'next-intl';

import type { DeviceAccount } from './use-account-actions';

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

/** An account in the switch submenu goes by its session, so its id says which to open. */
export const ACCOUNT = 'account:';

export type SignedInAsProps = { name: string; email: string; role?: OrganizationRole };

/**
 * Who is signed in, at the head of the menu, as HeroUI's own account menu draws it: words, not a
 * control. Switching to someone else is the Switch account item below (decision 893).
 */
export function SignedInAs({ name, email, role }: SignedInAsProps) {
  const roles = useTranslations('roles');

  return (
    <div className="flex items-center gap-3 border-b border-separator px-3 pt-3 pb-2.5">
      <AvatarRoot className="shrink-0" size="sm">
        <AvatarFallback>{initials(name)}</AvatarFallback>
      </AvatarRoot>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-medium">{name}</span>
          {role && (
            <Chip className="shrink-0" size="sm">
              {roles(role)}
            </Chip>
          )}
        </span>
        <span className="truncate text-xs text-muted">{email}</span>
      </div>
    </div>
  );
}

export type SwitchAccountItemProps = {
  others: DeviceAccount[];
  /** The menu's own handler: a submenu's items don't reach the menu they open from. */
  onAction: (key: string | number) => void;
};

/**
 * The other accounts signed in on this browser, as a submenu, and the way to add one (decisions
 * 615 and 893). Always a submenu, so the menu doesn't change shape when the list arrives.
 */
export function SwitchAccountItem({ others, onAction }: SwitchAccountItemProps) {
  const t = useTranslations('account');
  // A phone's menu fills its width, leaving no side for a submenu, so it opens over the menu.
  const isCompact = useIsCompactWindow();

  return (
    <DropdownSubmenuTrigger>
      <DropdownItem id="switch-account" textValue={t('switchAccount')}>
        <Persons aria-hidden />
        <Label>{t('switchAccount')}</Label>
        <DropdownSubmenuIndicator />
      </DropdownItem>
      <DropdownPopover
        className="w-72 max-w-[calc(100vw-1rem)]"
        placement={isCompact ? 'bottom end' : 'end top'}
      >
        <DropdownMenu
          aria-label={t('switchAccount')}
          className="max-h-80 overflow-y-auto"
          onAction={onAction}
        >
          <DropdownSection>
            {others.map((account) => (
              <DropdownItem
                key={account.sessionToken}
                id={`${ACCOUNT}${account.sessionToken}`}
                textValue={account.name}
              >
                <AvatarRoot className="shrink-0" size="sm">
                  <AvatarFallback>{initials(account.name)}</AvatarFallback>
                </AvatarRoot>
                <span className="flex min-w-0 flex-col">
                  <Label className="truncate">{account.name}</Label>
                  <Description className="truncate">{account.email}</Description>
                </span>
              </DropdownItem>
            ))}
          </DropdownSection>
          <DropdownSection>
            <DropdownItem id="add-account" textValue={t('addAccount')}>
              <PersonPlus aria-hidden />
              <Label>{t('addAccount')}</Label>
            </DropdownItem>
          </DropdownSection>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownSubmenuTrigger>
  );
}
