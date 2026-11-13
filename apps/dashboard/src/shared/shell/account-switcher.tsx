'use client';

import { ChevronDown, PersonPlus } from '@gravity-ui/icons';
import { AvatarFallback, AvatarRoot, Chip } from '@heroui/react';
import type { OrganizationRole } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';

import type { DeviceAccount } from './use-account-actions';

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

const ROW =
  'flex w-full items-center gap-3 rounded-xl px-2 py-2 text-start outline-none transition-colors hover:bg-default focus-visible:ring-2 focus-visible:ring-focus';

type AccountRowProps = { name: string; email: string; aside?: ReactNode };

function AccountRow({ name, email, aside }: AccountRowProps) {
  return (
    <>
      <AvatarRoot size="sm">
        <AvatarFallback>{initials(name)}</AvatarFallback>
      </AvatarRoot>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center justify-between gap-2">
          <span className="truncate text-sm font-medium">{name}</span>
          {aside}
        </span>
        <span className="truncate text-xs text-muted">{email}</span>
      </span>
    </>
  );
}

export type AccountSwitcherProps = {
  name: string;
  email: string;
  role?: OrganizationRole;
  /** The other accounts signed in on this browser (decision 615). */
  others: DeviceAccount[];
  onSwitch: (account: DeviceAccount) => void;
  onAdd: () => void;
};

/**
 * Who is signed in, at the top of the account menu, and the way to anyone else: opening it lists
 * every other account on this browser and "Add another account". The list scrolls rather than
 * pushing the menu off the screen, since there can be up to eight.
 */
export function AccountSwitcher({
  name,
  email,
  role,
  others,
  onSwitch,
  onAdd,
}: AccountSwitcherProps) {
  const t = useTranslations('account');
  const roles = useTranslations('roles');
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();

  return (
    <div className="border-b border-separator p-1">
      <button
        type="button"
        className={ROW}
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
      >
        <AccountRow
          name={name}
          email={email}
          aside={role ? <Chip size="sm">{roles(role)}</Chip> : undefined}
        />
        <ChevronDown
          aria-hidden
          className={`shrink-0 text-muted transition-transform duration-(--duration-base) motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
        />
        <span className="sr-only">{t('switchAccount')}</span>
      </button>
      {isOpen ? (
        <ul
          id={listId}
          aria-label={t('switchAccount')}
          className="flex max-h-64 flex-col overflow-y-auto"
        >
          {others.map((account) => (
            <li key={account.email}>
              <button
                type="button"
                className={ROW}
                onClick={() => {
                  onSwitch(account);
                }}
              >
                <AccountRow name={account.name} email={account.email} />
              </button>
            </li>
          ))}
          <li>
            <button type="button" className={`${ROW} text-sm`} onClick={onAdd}>
              <PersonPlus aria-hidden className="mx-1.5 shrink-0" />
              {t('addAccount')}
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
}
