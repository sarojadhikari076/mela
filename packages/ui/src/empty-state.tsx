import { EmptyStateRoot, Paragraph } from '@heroui/react';
import type { ComponentType, ReactNode, SVGProps } from 'react';

const SIZES = {
  sm: 'gap-3 px-6 py-8',
  md: 'gap-4 px-6 py-12',
  lg: 'gap-5 px-6 py-16',
};

export type EmptyStateProps = {
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  /** One or two sentences. */
  children?: ReactNode;
  /** One action, or a short row of them. They wrap rather than widen the box. */
  action?: ReactNode;
  size?: keyof typeof SIZES;
  isPlain?: boolean;
  /**
   * Takes the height its parent has left and centres itself in it, so a page with nothing in it
   * looks deliberate instead of a small box above a field of nothing.
   *
   * **Defaults to true at `lg`,** because `lg` is already how this component says "I am the whole
   * page": every `lg` in the dashboard is a list's stand-in, inside a `ListPage`. Leaving the two
   * to be paired by hand is what left Issues, Guests, Promotions, Events and two event tabs as a
   * short dashed box at the top of a tall empty page. Pass `isFill={false}` for an `lg` that is
   * genuinely a section.
   */
  isFill?: boolean;
  /**
   * `h1` where this *is* the page — a closed checkout, an order that can't be opened — because a
   * screen with no `h1` under a footer full of `h2`s has no first heading to jump to.
   */
  headingLevel?: 'h1' | 'h2' | 'h3';
};

/**
 * Says what's missing and what to do about it. One action at most, and an icon only where it says
 * something the title doesn't. Bordered on a bare page, plain inside a card.
 *
 * Its heading is a plain element, not HeroUI's `Heading`, which aligns to the start and would sit
 * left of its own centred description.
 */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  size = 'md',
  isPlain = false,
  isFill = size === 'lg',
  headingLevel: Heading = 'h2',
}: EmptyStateProps) {
  return (
    <EmptyStateRoot
      className={[
        'flex w-full flex-col items-center justify-center text-center text-foreground',
        SIZES[size],
        isFill ? 'min-h-64 flex-1' : '',
        isPlain ? '' : 'rounded-lg border border-dashed border-border',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {Icon && (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-default text-muted">
          <Icon aria-hidden className="size-5" />
        </span>
      )}
      <div className="flex max-w-md flex-col gap-1">
        <Heading className="text-base font-semibold normal-case [font-family:inherit] [font-stretch:100%]">
          {title}
        </Heading>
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
