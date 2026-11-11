import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';

import { OptionField, type Question } from './option-field';

const question: Question = {
  id: 'diet',
  name: 'Dietary needs',
  description: 'Tick all that apply.',
  type: 'MULTIPLE_CHOICE',
  isRequired: true,
  isSensitive: false,
  choices: [
    { id: 'vegan', name: 'Vegan' },
    { id: 'gluten', name: 'Gluten free', isAvailable: false },
  ],
};

const NOTHING = { choiceIds: [], text: '' };

describe('a question asked about one of several tickets', () => {
  it('says which ticket once, after the question', async () => {
    const screen = await render(
      <OptionField
        answer={NOTHING}
        context="Weekend Pass 2"
        question={{ ...question, type: 'TEXT', isRequired: false, choices: [] }}
        onChange={vi.fn()}
      />,
    );

    await expect
      .element(screen.getByRole('textbox'))
      .toHaveAccessibleName('Dietary needs (optional) for Weekend Pass 2');
  });
});

describe('a multiple-choice question', () => {
  it('is one named group, with its help read as its description', async () => {
    const screen = await render(
      <OptionField answer={NOTHING} question={question} onChange={vi.fn()} />,
    );
    const group = screen.getByRole('group', { name: 'Dietary needs' });

    await expect.element(group).toHaveAccessibleDescription('Tick all that apply.');
    await expect
      .element(screen.getByRole('checkbox', { name: 'Gluten free (sold out)' }))
      .toBeDisabled();
  });

  it('reads its error with the group, not as loose text after it', async () => {
    const screen = await render(
      <OptionField
        answer={NOTHING}
        error="Choose at least one."
        question={question}
        onChange={vi.fn()}
      />,
    );

    await expect
      .element(screen.getByRole('group', { name: 'Dietary needs' }))
      .toHaveAccessibleDescription('Choose at least one.');
  });

  it('hands back every ticked choice', async () => {
    const onChange = vi.fn();
    const screen = await render(
      <OptionField answer={NOTHING} question={question} onChange={onChange} />,
    );

    // The box itself is visually hidden behind its drawn control, as a buyer sees it.
    await screen.getByText('Vegan').click();

    expect(onChange).toHaveBeenLastCalledWith({ text: '', choiceIds: ['vegan'] });
  });
});
