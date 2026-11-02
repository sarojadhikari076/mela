import { z } from 'zod';

const itemAnswerSchema = z.object({
  optionGroupId: z.uuid(),
  question: z.string(),
  answer: z.string(),
  isSensitive: z.boolean(),
});

const orderAnswerSchema = itemAnswerSchema.extend({
  choiceIds: z.array(z.uuid()),
  text: z.string(),
});

/** These columns are JSON, so they're checked coming back out. */
export const parseItemAnswers = (value: unknown) => z.array(itemAnswerSchema).parse(value);
export const parseOrderAnswers = (value: unknown) => z.array(orderAnswerSchema).parse(value);

/** An order keeps only the words, because an option can be edited or removed after the sale. */
export function toOrderAnswer({ question, answer, isSensitive }: z.infer<typeof itemAnswerSchema>) {
  return { question, answer, isSensitive };
}
