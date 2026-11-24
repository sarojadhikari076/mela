import { Text } from '@mela/native/text';
import { FormGroup } from '@mela/native/ui/form-group';
import { Button } from 'heroui-native';
import { View } from 'react-native';

import { FormField, Notice } from '../../shared/form-parts';
import { useTextForm } from '../../shared/use-text-form';

import type { ActionCopy } from './console-actions';

export type ReasonFormProps = {
  copy: ActionCopy & { reason: NonNullable<ActionCopy['reason']> };
  /** Null once it's done, else why not. */
  onSend: (reason: string) => Promise<string | null>;
};

/**
 * What a console action needs said before it's done (decision 1029): a reason for the log and
 * for whoever it happens to, or a reference the bank or the wallet gave, checked by the API's own
 * rule. What follows is said above it, and a destructive one's button is red.
 */
export function ReasonForm({ copy, onSend }: ReasonFormProps) {
  const { control, problem, isSending, send } = useTextForm(copy.reason.rule, onSend);

  return (
    <View className="gap-5">
      <Text className="text-base text-muted">{copy.body}</Text>
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={copy.reason.hint}>
        <FormField
          autoFocus
          control={control}
          kind={copy.reason.isReference === true ? 'reference' : 'note'}
          label={copy.reason.label}
          name="text"
          onReturn={{ send }}
        />
      </FormGroup>
      <Button
        isDisabled={isSending}
        onPress={send}
        variant={copy.isDestructive ? 'danger' : 'primary'}
      >
        {copy.confirm}
      </Button>
    </View>
  );
}
