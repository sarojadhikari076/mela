'use client';

import { Button, Spinner, type ButtonProps } from '@heroui/react';
import type { ComponentType, ReactNode, SVGProps } from 'react';

export type PendingButtonProps = Omit<ButtonProps, 'children'> & {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  children: ReactNode;
};

/**
 * A button whose press waits on the server. While `isPending`, its icon becomes a spinner in the
 * same place, so the label doesn't move and the button says it is working (doc 04).
 */
export function PendingButton({ icon: Icon, children, ...props }: PendingButtonProps) {
  return (
    <Button {...props}>
      {({ isPending }) => (
        <>
          {isPending ? <Spinner color="current" size="sm" /> : <Icon aria-hidden />}
          {children}
        </>
      )}
    </Button>
  );
}
