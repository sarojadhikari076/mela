import { Chip, type ChipProps } from '@heroui/react';
import type { ReactNode } from 'react';

import { TONE_COLORS, type StatusTone } from './status.js';

const DOTS: Record<StatusTone, string> = {
  live: 'bg-success',
  attention: 'bg-warning',
  problem: 'bg-danger',
  neutral: 'bg-muted',
};

export type StatusChipProps = {
  tone: StatusTone;
  children: ReactNode;
  size?: ChipProps['size'];
  /** Over a photo or artwork: a solid pill with a tone dot, readable on any picture. */
  onMedia?: boolean;
  className?: string;
};

/** A status in words, drawn in its tone (`status.ts`). The word carries it; colour only helps. */
export function StatusChip({
  tone,
  children,
  size = 'sm',
  onMedia = false,
  className = '',
}: StatusChipProps) {
  if (onMedia) {
    return (
      <Chip
        className={`gap-1.5 border border-separator bg-background text-foreground ${className}`}
        size={size}
      >
        <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${DOTS[tone]}`} />
        {children}
      </Chip>
    );
  }

  return (
    <Chip className={className} color={TONE_COLORS[tone]} size={size} variant="soft">
      {children}
    </Chip>
  );
}
