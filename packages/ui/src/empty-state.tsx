import { EmptyStateRoot } from '@heroui/react';
import type { ComponentType, ReactNode, SVGProps } from 'react';

const SIZES = {
  sm: 'gap-3 px-6 py-8',
  md: 'gap-4 px-6 py-12',
  lg: 'gap-5 px-6 py-20',
};

export type EmptyStateProps = {
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  /** One or two sentences. */
  children?: ReactNode;
  action?: ReactNode;
  size?: keyof typeof SIZES;
  isPlain?: boolean;
  headingLevel?: 'h2' | 'h3';
};

/**
 * Says what's missing and what to do about it. One action at most, and an icon only where it says
 * something the title doesn't. Bordered on a bare page, plain inside a card.
 */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  size = 'md',
  isPlain = false,
  headingLevel: Heading = 'h2',
}: EmptyStateProps) {
  return (
    <EmptyStateRoot
      className={`flex flex-col items-center text-center text-foreground ${SIZES[size]} ${
        isPlain ? '' : 'rounded-lg border border-dashed border-border'
      }`}
    >
      {Icon && (
        <span className="flex size-10 items-center justify-center rounded-full bg-default text-muted">
          <Icon aria-hidden className="size-5" />
        </span>
      )}
      <div className="flex max-w-md flex-col gap-1">
        <Heading className="text-base font-semibold normal-case [font-family:inherit] [font-stretch:100%]">
          {title}
        </Heading>
        {children && <p className="text-sm text-balance text-muted">{children}</p>}
      </div>
      {action}
    </EmptyStateRoot>
  );
}
