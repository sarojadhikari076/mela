import { cn } from 'heroui-native';
import { View } from 'react-native';

import { Icon, type IconName, type IconTone } from './icon';

/**
 * What a tile's colour says. Neutral for a kind of thing (an event, a payment); the three states
 * only for what they mean; accent only where the tile is itself the thing to press.
 */
export type TileTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

const TONES = {
  neutral: { tile: 'bg-default', icon: 'default-foreground' },
  accent: { tile: 'bg-accent-soft', icon: 'accent-soft-foreground' },
  success: { tile: 'bg-success-soft', icon: 'success-soft-foreground' },
  warning: { tile: 'bg-warning-soft', icon: 'warning-soft-foreground' },
  danger: { tile: 'bg-danger-soft', icon: 'danger-soft-foreground' },
} as const satisfies Record<TileTone, { tile: string; icon: IconTone }>;

const SIZES = {
  sm: { tile: 'size-8 rounded-lg', icon: 16 },
  md: { tile: 'size-9 rounded-[10px]', icon: 18 },
  lg: { tile: 'size-12 rounded-2xl', icon: 24 },
} as const;

export type IconTileProps = {
  name: IconName;
  tone?: TileTone;
  size?: keyof typeof SIZES;
};

/**
 * An icon on a soft rounded square: what leads a row, heads a stat, or fronts an empty list. Its
 * corners sit inside a card's, a step smaller, as HeroUI Native's DESIGN.md asks of nested shapes.
 */
export function IconTile({ name, tone = 'neutral', size = 'md' }: IconTileProps) {
  return (
    <View
      accessibilityElementsHidden
      className={cn('items-center justify-center', SIZES[size].tile, TONES[tone].tile)}
      importantForAccessibility="no-hide-descendants"
      style={{ borderCurve: 'continuous' }}
    >
      <Icon name={name} size={SIZES[size].icon} tone={TONES[tone].icon} />
    </View>
  );
}
