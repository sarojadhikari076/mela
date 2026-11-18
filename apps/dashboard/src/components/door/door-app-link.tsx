import { ArrowUpRightFromSquare } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import type { ReactNode } from 'react';

export type DoorAppLinkProps = {
  /** The door app's address, which only the server knows. Nothing is drawn without it. */
  href: string;
  variant?: 'primary' | 'secondary';
  children: ReactNode;
};

/** Opens the door app in a new tab, as a button: the scanner on Door, sales on Box office. */
export function DoorAppLink({ href, variant = 'primary', children }: DoorAppLinkProps) {
  if (!href) {
    return null;
  }

  return (
    <a
      className={buttonVariants({ variant })}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {children}
      <ArrowUpRightFromSquare aria-hidden />
    </a>
  );
}
