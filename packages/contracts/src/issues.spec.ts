import { describe, expect, it } from 'vitest';

import { ISSUE_SUMMARY_MAX, reportIssueSchema, splitReport } from './issues.js';

/** Decision 870: one "What happened?" becomes the summary and details the team reads. */
describe('splitReport', () => {
  it('keeps a short one-line report as its summary alone', () => {
    expect(splitReport('  Lost a blue rucksack by the bar  ')).toEqual({
      summary: 'Lost a blue rucksack by the bar',
      details: '',
    });
  });

  it('takes the first line as the summary and keeps the whole text as details', () => {
    expect(splitReport('Lost a blue rucksack\nBy the main stage, about 9pm')).toEqual({
      summary: 'Lost a blue rucksack',
      details: 'Lost a blue rucksack\nBy the main stage, about 9pm',
    });
  });

  it('cuts a long first line at a word, within the limit, and loses nothing', () => {
    const long = `${'word '.repeat(40)}end`;
    const { summary, details } = splitReport(long);

    expect(summary.length).toBeLessThanOrEqual(ISSUE_SUMMARY_MAX);
    expect(summary.endsWith('word…')).toBe(true);
    expect(details).toBe(long);
  });

  it('gives a summary the API takes, whatever was written', () => {
    for (const text of ['x', 'a'.repeat(500), `${'ab '.repeat(80)}\nmore`]) {
      const { summary } = splitReport(text);

      expect(reportIssueSchema.shape.summary.safeParse(summary).success).toBe(true);
    }
  });
});
