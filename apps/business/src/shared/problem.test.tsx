import { describe, expect, it } from '@jest/globals';

import { renderAppHook, testQueryClient } from '../../test/render';

import { useProblem, type Failure } from './problem';

const failure = (code: string | null, status: number | null, message = 'Something API said') =>
  ({ ok: false, code, status, message, meta: null, fields: [] }) satisfies Failure;

describe("what went wrong, in the account's language (decision 442)", () => {
  it('says a problem the app knows in its own words', async () => {
    const { result } = await renderAppHook(useProblem, testQueryClient(), 'ne');

    expect(result.current(failure('SLOT_TAKEN', 409))).toBe(
      'त्यो सिफ्टमा त्यो हल पहिल्यै लागिसकेको छ',
    );
  });

  it("says a request that never reached the server didn't change anything", async () => {
    const { result } = await renderAppHook(useProblem);

    expect(result.current(failure(null, null))).toBe(
      'We couldn’t reach the server. Nothing has changed.',
    );
  });

  it("keeps the API's English for the rest, and in Nepali asks to try again", async () => {
    const english = await renderAppHook(useProblem);
    const nepali = await renderAppHook(useProblem, testQueryClient(), 'ne');

    expect(english.result.current(failure('SOMETHING_NEW', 422))).toBe('Something API said');
    expect(nepali.result.current(failure('SOMETHING_NEW', 422))).toBe(
      'त्यो भएन। फेरि प्रयास गर्नुहोस्।',
    );
  });
});
