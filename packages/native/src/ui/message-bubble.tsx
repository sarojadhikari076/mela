import { cn } from 'heroui-native';
import { View } from 'react-native';

import { Text } from '../text';

import { Icon } from './icon';

/**
 * Whose a message is, as the reader sees it: someone else's, their own side's, a note only the
 * team sees, or what Mela said by itself.
 */
export type BubbleLook = 'theirs' | 'ours' | 'note' | 'system';

/** Each look's bubble: theirs grey on the left, ours in the text colour on the right, a note amber. */
const BUBBLES = {
  theirs: { bubble: 'bg-default rounded-bl-md', words: 'text-default-foreground', isOurs: false },
  ours: { bubble: 'bg-foreground rounded-br-md', words: 'text-background', isOurs: true },
  note: { bubble: 'bg-warning-soft rounded-br-md', words: 'text-foreground', isOurs: true },
} as const;

export type MessageBubbleProps = {
  look: BubbleLook;
  author: string;
  /** When it was written, in the reader's words. */
  when: string;
  body: string;
  /** After who and when, such as a note's "only the team sees this". */
  caption?: string;
};

/**
 * One message, as a chat draws it (decision 1015): someone else's on the left, the reader's own
 * side's on the right, each with who wrote it and when over it; what Mela says by itself sits
 * centred and quiet, between them. The organiser's issue and the buyer's report both draw it.
 */
export function MessageBubble({ look, author, when, body, caption = '' }: MessageBubbleProps) {
  if (look === 'system') {
    return (
      <View accessible className="items-center gap-0.5 px-6">
        <Text className="text-center text-sm text-muted">{`${author} · ${when}`}</Text>
        <Text className="text-center text-sm text-muted">{body}</Text>
      </View>
    );
  }

  const { bubble, words, isOurs } = BUBBLES[look];

  return (
    <View
      accessible
      className={cn('max-w-[85%] gap-1', isOurs ? 'items-end self-end' : 'items-start self-start')}
    >
      <View className="flex-row items-center gap-1 px-1">
        {look === 'note' && <Icon name="lock" size={11} tone="warning" weight="semibold" />}
        <Text className="text-xs text-muted">{`${author} · ${when}${caption}`}</Text>
      </View>
      <View className={cn('rounded-3xl px-4 py-2.5', bubble)} style={{ borderCurve: 'continuous' }}>
        <Text className={cn('text-base', words)}>{body}</Text>
      </View>
    </View>
  );
}
