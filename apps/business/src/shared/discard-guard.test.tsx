import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { FormState } from 'react-hook-form';

import { renderAppHook } from '../../test/render';

const mockHolds: boolean[] = [];
const mockLetGo = jest.fn();
type AskArgs = { repeat: () => void };

let mockAsk: ((options: AskArgs) => void) | undefined;

jest.unmock('./discard-guard');
jest.mock('expo-router', () => ({
  usePreventRemove: (isHeld: boolean, ask: (options: AskArgs) => void) => {
    mockHolds.push(isHeld);
    mockAsk = ask;

    return mockLetGo;
  },
}));

const mockConfirm = jest.fn();

jest.mock('@mela/native/action-menu', () => ({
  confirm: (args: unknown) => {
    mockConfirm(args);
  },
}));

import { holdsScreen, useDiscardGuard } from './discard-guard';

const stateOf = (isDirty: boolean, isSubmitting = false) =>
  ({ isDirty, isSubmitting }) as FormState<Record<string, never>>;

describe('useDiscardGuard (decision 1070)', () => {
  beforeEach(() => {
    mockHolds.length = 0;
    mockConfirm.mockClear();
  });

  it('holds the screen only while the form has changes and isn’t saving', () => {
    expect(holdsScreen({ isDirty: false, isSubmitting: false })).toBe(false);
    expect(holdsScreen({ isDirty: true, isSubmitting: false })).toBe(true);
    expect(holdsScreen({ isDirty: true, isSubmitting: true })).toBe(false);
  });

  it('asks the navigator to hold the screen with that answer', async () => {
    await renderAppHook(() => {
      useDiscardGuard(stateOf(true));
    });

    expect(mockHolds.at(-1)).toBe(true);
  });

  it('asks before leaving, and goes once the person discards', async () => {
    await renderAppHook(() => {
      useDiscardGuard(stateOf(true));
    });
    const repeat = jest.fn();

    mockAsk?.({ repeat });

    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Discard your changes?',
        yes: 'Discard',
        no: 'Keep editing',
      }),
    );

    const [[{ onYes }]] = mockConfirm.mock.calls as [[{ onYes: () => void }]];

    onYes();

    expect(repeat).toHaveBeenCalled();
  });
});
