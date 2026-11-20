import { describe, expect, it, vi } from 'vitest';

import { applySavedTheme, savedTheme, themeInUse } from './appearance';
import type { DeviceStore } from './device-store';

const uniwind = vi.hoisted(() => ({ setTheme: vi.fn() }));

vi.mock('uniwind', () => ({ Uniwind: uniwind, useUniwind: vi.fn() }));

function storeHolding(theme: string | null): DeviceStore {
  return { read: () => theme, write: vi.fn(), forget: vi.fn(() => Promise.resolve()) };
}

describe('the theme this phone chose', () => {
  it('is what it saved', () => {
    expect(savedTheme(storeHolding('dark'))).toBe('dark');
  });

  it("follows the phone's own until one is chosen", () => {
    expect(savedTheme(storeHolding(null))).toBe('system');
  });

  it("follows the phone's own over a value it doesn't know", () => {
    expect(savedTheme(storeHolding('sepia'))).toBe('system');
  });

  it('is applied as the app starts', () => {
    applySavedTheme(storeHolding('light'));

    expect(uniwind.setTheme).toHaveBeenCalledWith('light');
  });
});

describe('the theme in use', () => {
  it('is "system" while it follows the phone, whichever the phone shows', () => {
    expect(themeInUse({ theme: 'dark', hasAdaptiveThemes: true })).toBe('system');
  });

  it('is the one chosen otherwise', () => {
    expect(themeInUse({ theme: 'dark', hasAdaptiveThemes: false })).toBe('dark');
    expect(themeInUse({ theme: 'light', hasAdaptiveThemes: false })).toBe('light');
  });
});
