import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

type TextFormOptions = {
  /** Empties the field once it's sent, as a reply or a note does, ready for the next. */
  clearsWhenSent?: boolean;
};

/**
 * A form of one text, held to its rule, sent, and either done or refused with the reason shown
 * over it: a reason for a void or a console action, a reply, a note. Its field is `text`.
 */
export function useTextForm(
  rule: z.ZodType<string>,
  onSend: (text: string) => Promise<string | null>,
  { clearsWhenSent = false }: TextFormOptions = {},
) {
  const schema = useMemo(() => z.object({ text: rule }), [rule]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { text: '' },
  });
  const send = handleSubmit(async ({ text }) => {
    setProblem(null);

    const refused = await onSend(text);

    if (refused === null && clearsWhenSent) {
      reset();
    }

    setProblem(refused);
  });

  return { control, problem, isSending: formState.isSubmitting, send: () => void send() };
}
