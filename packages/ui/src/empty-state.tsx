import { EmptyStateRoot, Paragraph } from '@heroui/react';
import type { ComponentType, ReactNode, SVGProps } from 'react';

const SIZES = {
  sm: 'gap-3 px-6 py-8',
  md: 'gap-4 px-6 py-12',
  lg: 'gap-4 px-6 py-16',
};

export type EmptyStateProps = {
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  /** One or two sentences. */
  children?: ReactNode;
  /** One action, or a short row of them. They wrap rather than widen the box. */
  action?: ReactNode;
  size?: keyof typeof SIZES;
  /** Inside a card already: no frame of its own. */
  isPlain?: boolean;
  /** Somewhere things can be dropped or added into, such as an empty board column: dashed. */
  isDropTarget?: boolean;
  /** Takes the height its parent has left, as a list's stand-in does. True at `lg`. */
  isFill?: boolean;
  /** `h1` where this is the page, such as a closed checkout. */
  headingLevel?: 'h1' | 'h2' | 'h3' | 'h4';
};

const FRAMES = {
  plain: '',
  card: 'rounded-lg bg-surface',
  drop: 'rounded-lg border border-dashed border-border',
};

/**
 * What's missing and the one thing that makes it appear (doc 04). The icon is bare and muted,
 * never in a disc; the frame is a surface card on a bare page, nothing inside a card, and dashed
 * only where something can be dropped in.
 */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  size = 'md',
  isPlain = false,
  isDropTarget = false,
  isFill = size === 'lg',
  headingLevel: Heading = 'h2',
}: EmptyStateProps) {
  return (
    <EmptyStateRoot
      className={[
        'flex w-full flex-col items-center justify-center text-center text-foreground',
        SIZES[size],
        isFill ? 'min-h-64 flex-1' : '',
        FRAMES[isDropTarget ? 'drop' : isPlain ? 'plain' : 'card'],
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {Icon && <Icon aria-hidden className="size-6 shrink-0 text-muted" />}
      <div className="flex max-w-md flex-col gap-1">
        <Heading className="text-base font-semibold plain-heading">{title}</Heading>
        {children && (
          <Paragraph size="sm" className="text-balance text-muted">
            {children}
          </Paragraph>
        )}
      </div>
      {action && (
        <div className="flex max-w-full flex-wrap items-center justify-center gap-2">{action}</div>
      )}
    </EmptyStateRoot>
  );
}
