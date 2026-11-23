import { platformReasonTextSchema } from '@mela/contracts';
import { z as zod } from 'zod';

/**
 * One action as the dashboard words it: a question naming what it's about, what follows, the
 * button that does it, and what it says once done. One that needs a reason or a reference opens
 * a sheet that asks for it, checked by the API's own rule; one that doesn't asks a plain yes. Its
 * call to the API is apart, in `console-calls.ts`.
 */
export type ActionCopy = {
  /** Its line in a row's menu. */
  label: string;
  title: (subject: string) => string;
  body: string;
  confirm: string;
  done: (subject: string) => string;
  isDestructive: boolean;
  /** What the sheet asks for, and the API's rule for it; none for a plain yes. */
  reason?: {
    label: string;
    hint?: string;
    rule: zod.ZodType<string>;
    /** A bank's or a wallet's reference, typed as given, rather than a sentence. */
    isReference?: boolean;
  };
};

export const reasonRule = platformReasonTextSchema;

/** What the organiser is told to change, which the API needs at least ten characters of. */
export const noteRule = zod
  .string()
  .trim()
  .min(10, 'Say what the organiser needs to do, in at least 10 characters')
  .max(1000, 'Use 1000 characters or fewer');
