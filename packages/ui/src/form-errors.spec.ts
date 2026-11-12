import { describe, expect, it, vi } from 'vitest';

import { applyFieldProblems } from './form-errors.js';

function formWith(values: object) {
  return { getValues: () => values, setError: vi.fn() } as unknown as Parameters<
    typeof applyFieldProblems
  >[0];
}

describe('applyFieldProblems', () => {
  it('puts each refusal against its own field, and says it landed', () => {
    const form = formWith({ email: '', phone: '' });
    const landed = applyFieldProblems(form, [{ path: 'email', message: 'Enter a valid email' }]);

    expect(landed).toBe(true);
    expect(form.setError).toHaveBeenCalledWith('email', {
      type: 'server',
      message: 'Enter a valid email',
    });
  });

  it('reaches a field inside a list, by its dotted path', () => {
    const form = formWith({ attendees: [{ email: '' }] });

    expect(applyFieldProblems(form, [{ path: 'attendees.0.email', message: 'Bad' }])).toBe(true);
    expect(form.setError).toHaveBeenCalledWith('attendees.0.email', expect.anything());
  });

  it('leaves out a path the form does not hold, so the caller still shows the message', () => {
    const form = formWith({ email: '' });

    expect(applyFieldProblems(form, [{ path: 'nothing', message: 'Bad' }])).toBe(false);
    expect(form.setError).not.toHaveBeenCalled();
  });

  it('says nothing landed when there were no fields', () => {
    expect(applyFieldProblems(formWith({}), [])).toBe(false);
  });

  it('words a message through `say`', () => {
    const form = formWith({ email: '' });

    applyFieldProblems(form, [{ path: 'email', message: 'Bad' }], (message) => `ne:${message}`);

    expect(form.setError).toHaveBeenCalledWith('email', { type: 'server', message: 'ne:Bad' });
  });
});
