import { initials } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { cn } from 'heroui-native';
import { View } from 'react-native';

const SIZES = {
  md: { circle: 'size-10', letters: 'text-sm' },
  lg: { circle: 'size-16', letters: 'text-xl' },
} as const;

type OrganisationMarkProps = {
  name: string;
  /** The one in use, filled with the text colour as the header's pill marks it; the rest soft. */
  isActive?: boolean;
  /** 40 points leading a row, as a row's tile is; 64 heading a screen, as an invitation's. */
  size?: keyof typeof SIZES;
};

/**
 * An organisation as its initials on a round mark (decision 1015): in the header's pill, on the
 * organisations sheet, on Home's list and on an invitation. Decorative: whatever holds it names it.
 */
export function OrganisationMark({ name, isActive = true, size = 'md' }: OrganisationMarkProps) {
  return (
    <View
      accessibilityElementsHidden
      className={cn(
        'items-center justify-center rounded-full',
        SIZES[size].circle,
        isActive ? 'bg-foreground' : 'bg-default',
      )}
      importantForAccessibility="no-hide-descendants"
    >
      <Text
        className={cn(
          'font-bold',
          SIZES[size].letters,
          isActive ? 'text-background' : 'text-default-foreground',
        )}
      >
        {initials(name)}
      </Text>
    </View>
  );
}
