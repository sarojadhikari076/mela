import { zodResolver } from '@hookform/resolvers/zod';
import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { FormField, Notice } from '../../shared/form-parts';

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
  const schema = useMemo(() => z.object({ reason: copy.reason.rule }), [copy]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { reason: '' },
  });
  const submit = handleSubmit(async ({ reason }) => {
    setProblem(null);
    setProblem(await onSend(reason));
  });

  return (
    <View className="gap-5">
      <Text className="text-[15px] text-muted">{copy.body}</Text>
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        autoFocus
        control={control}
        description={copy.reason.hint}
        kind={copy.reason.isReference === true ? 'reference' : 'note'}
        label={copy.reason.label}
        name="reason"
        onReturn={{ send: () => void submit() }}
      />
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
        variant={copy.isDestructive ? 'danger' : 'primary'}
      >
        {copy.confirm}
      </Button>
    </View>
  );
}
