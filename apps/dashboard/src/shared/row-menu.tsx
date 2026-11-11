'use client';

import { Ellipsis } from '@gravity-ui/icons';
import { DropdownMenu, DropdownPopover, DropdownRoot } from '@heroui/react';
import { IconButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';

type MenuProps = ComponentProps<typeof DropdownMenu>;

export type RowMenuProps = {
  /** Names what the menu acts on, for a screen reader: "Actions for Ada Lovelace". */
  label: string;
  onAction: NonNullable<MenuProps['onAction']>;
  disabledKeys?: MenuProps['disabledKeys'];
  /** `secondary` beside a page's other buttons. A row's menu stays quiet until it's wanted. */
  variant?: 'ghost' | 'secondary';
  placement?: ComponentProps<typeof DropdownPopover>['placement'];
  /** `DropdownItem`s, or `DropdownSection`s of them. */
  children: ReactNode;
};

/** The "⋯" at the end of a row or a header: the actions that don't earn a button of their own. */
export function RowMenu({
  label,
  onAction,
  disabledKeys = [],
  variant = 'ghost',
  placement = 'bottom end',
  children,
}: RowMenuProps) {
  const t = useTranslations('common');

  return (
    <DropdownRoot>
      <IconButton
        icon={Ellipsis}
        label={label}
        size={variant === 'ghost' ? 'sm' : 'md'}
        tooltip={t('moreActions')}
        variant={variant}
      />
      <DropdownPopover placement={placement}>
        <DropdownMenu aria-label={label} disabledKeys={disabledKeys} onAction={onAction}>
          {children}
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}
