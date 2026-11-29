import { problemSchema } from '@mela/contracts';

type Answer = { status: number; body: unknown };

/**
 * How a race between writers ended (decision 1072): how many won, and whether every other writer
 * was refused as the rule says (`refusedAs`) or, under load, told the database was busy and to
 * try again, which `lock_timeout` makes the honest answer when a winner is slow to commit. What a
 * race test proves is that only one gets through; a loser's two answers both write nothing.
 */
export function raceOutcome(answers: readonly Answer[], won: number, refusedAs: string) {
  const losers = answers.filter(({ status }) => status !== won);
  const codeOf = (body: unknown) => problemSchema.safeParse(body).data?.code;

  const refused = ({ status, body }: Answer) =>
    (status === 409 && codeOf(body) === refusedAs) ||
    (status === 503 && codeOf(body) === 'DATABASE_BUSY');
  const otherwise = losers.filter((answer) => !refused(answer));

  if (otherwise.length > 0) {
    // In the run's log, so a race that ends some other way says how (doc 20, 29 Nov).
    process.stderr.write(
      `A race lost some other way: ${JSON.stringify(otherwise.map(({ status, body }) => ({ status, body })))}\n`,
    );
  }

  return {
    winners: answers.length - losers.length,
    everyLoserRefused: otherwise.length === 0,
  };
}
