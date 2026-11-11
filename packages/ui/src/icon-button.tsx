'use client';

import { Button, Spinner, Tooltip, type ButtonProps } from '@heroui/react';
import type { ComponentType, SVGProps } from 'react';

export type IconButtonProps = Omit<ButtonProps, 'aria-label' | 'children' | 'isIconOnly'> & {
  /** Read by a screen reader, and shown as the tooltip unless `tooltip` says otherwise. */
  label: string;
  /** Shorter words for the tooltip, when the label also names the row it acts on. */
  tooltip?: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  iconClassName?: string;
};

/**
 * Doc 04: an icon-only button has an accessible name and a tooltip, so someone with a pointer
 * can read what a pencil or a bin will do before pressing it. A pending press shows a spinner in
 * the icon's place.
 *
 * Also a menu's trigger: React Aria passes the menu's press handlers through the tooltip.
 */
export function IconButton({
  label,
  tooltip = label,
  icon: Icon,
  iconClassName,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip delay={300}>
      <Button isIconOnly aria-label={label} {...props}>
        {({ isPending }) =>
          isPending ? (
            <Spinner color="current" size="sm" />
          ) : (
            <Icon aria-hidden className={iconClassName} />
          )
        }
      </Button>
      <Tooltip.Content>{tooltip}</Tooltip.Content>
    </Tooltip>
  );
}
