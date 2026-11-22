import { cn, PressableFeedback } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '../text';

import { Icon, type IconName } from './icon';

export type SectionLink = {
  label: string;
  onPress: () => void;
  /** What VoiceOver and TalkBack say, where "See all" alone wouldn't say of what. */
  accessibilityLabel?: string;
};

/** A section's one action, drawn as a link on the heading's line: "Edit", "Add gate". */
export type SectionAction = SectionLink & {
  icon?: IconName;
  /** Red for an action that takes money back or ends something, such as a refund. */
  tone?: 'accent' | 'danger';
  isDisabled?: boolean;
};

type SectionProps = {
  title: string;
  /** Under the heading: what the section is for, in a line or two. */
  description?: string;
  /** "See all" to the tab or page that holds the rest. */
  link?: SectionLink;
  /**
   * The section's one action, as a link in the accent on the heading's line. A node is drawn as
   * given, for a control that isn't a link, such as a switch.
   */
  action?: SectionAction | ReactNode;
  /** Under what it holds: a footnote, such as what a setting does, in the muted colour. */
  footer?: string;
  children: ReactNode;
};

function isSectionAction(action: SectionProps['action']): action is SectionAction {
  return typeof action === 'object' && action !== null && 'onPress' in action && 'label' in action;
}

/**
 * A page's titled part (decision 1015): its heading a clear step under the page's title, its one
 * action or "See all" on the heading's own line, centred on it, 12 points to what it holds, and any
 * explanation as a footnote under it rather than words wrapping inside its rows, as iOS's grouped
 * lists put a footer.
 */
export function Section({ title, description, link, action, footer, children }: SectionProps) {
  const end: SectionAction | ReactNode = link ?? action;

  return (
    <View className="gap-3">
      <View className="gap-1">
        <View className="min-h-8 flex-row items-center justify-between gap-3">
          <Text
            accessibilityRole="header"
            className="flex-1 text-xl font-semibold text-foreground"
            numberOfLines={1}
          >
            {title}
          </Text>
          {isSectionAction(end) ? <SeeAll {...end} /> : (end as ReactNode)}
        </View>
        {description !== undefined && <Text className="text-sm text-muted">{description}</Text>}
      </View>
      {children}
      {footer !== undefined && <Text className="-mt-1 px-4 text-[13px] text-muted">{footer}</Text>}
    </View>
  );
}

/**
 * A section's way on: words in the accent with a small chevron for "See all", or the action's
 * icon before its words for "Edit" or "Add". A 44-point target around words that stay their size.
 */
export function SeeAll({
  label,
  onPress,
  accessibilityLabel,
  icon,
  tone = 'accent',
  isDisabled = false,
}: SectionAction) {
  return (
    <PressableFeedback
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole={icon ? 'button' : 'link'}
      accessibilityState={{ disabled: isDisabled }}
      className={cn('flex-row items-center gap-1 py-1', isDisabled && 'opacity-50')}
      hitSlop={10}
      isDisabled={isDisabled}
      onPress={onPress}
    >
      {icon && <Icon name={icon} size={15} tone={tone} weight="semibold" />}
      <Text
        className={cn('text-[15px] font-medium', tone === 'danger' ? 'text-danger' : 'text-accent')}
      >
        {label}
      </Text>
      {!icon && <Icon name="chevronRight" size={11} tone={tone} weight="bold" />}
    </PressableFeedback>
  );
}
