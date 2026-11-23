import { initials } from '@mela/i18n';
import { Avatar } from 'heroui-native';

type InitialsAvatarProps = { name: string; size?: 'sm' | 'md' | 'lg' };

/**
 * Someone's initials in a circle, as the dashboard's account menu draws them (decision 991).
 * Whatever holds it says whose they are, so a screen reader skips the circle itself.
 */
export function InitialsAvatar({ name, size = 'md' }: InitialsAvatarProps) {
  return (
    <Avatar
      accessibilityElementsHidden
      alt=""
      // The text colour on a soft grey, not the accent: an initial isn't something to press.
      color="default"
      importantForAccessibility="no-hide-descendants"
      // 36 points in a row, as its tiles are; HeroUI's own small is 40.
      className={size === 'sm' ? 'size-9' : undefined}
      size={size}
    >
      <Avatar.Fallback>{initials(name)}</Avatar.Fallback>
    </Avatar>
  );
}
