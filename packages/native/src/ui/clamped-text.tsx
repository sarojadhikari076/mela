import { LinkButton } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '../text';

type ClampedTextProps = {
  children: string;
  /** Lines shown before More. */
  lines: number;
  more: string;
  less: string;
  className?: string;
};

/**
 * A paragraph folded to a few lines, with More only when there was more to show (decision 1039):
 * an organiser's description reads at a glance and opens in place. A folded text can't say
 * whether it was cut, so a hidden copy of it is laid out whole, at the same width, and counted.
 */
export function ClampedText({ children, lines, more, less, className }: ClampedTextProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLong, setIsLong] = useState(false);

  return (
    <View className="items-start gap-0.5">
      <View className="self-stretch">
        <Text
          accessibilityElementsHidden
          className={`absolute inset-x-0 top-0 opacity-0 ${className ?? ''}`}
          importantForAccessibility="no-hide-descendants"
          onTextLayout={({ nativeEvent }) => {
            setIsLong(nativeEvent.lines.length > lines);
          }}
          pointerEvents="none"
        >
          {children}
        </Text>
        <Text className={className} numberOfLines={isOpen ? undefined : lines}>
          {children}
        </Text>
      </View>
      {isLong && (
        <LinkButton
          onPress={() => {
            setIsOpen(!isOpen);
          }}
          size="sm"
        >
          {isOpen ? less : more}
        </LinkButton>
      )}
    </View>
  );
}
