import { describe, expect, it } from 'vitest';

import { cookieLanguage } from './sign-up-language.js';

describe('the language a browser chose before signing up', () => {
  it('is read from the dashboard’s cookie among others', () => {
    expect(cookieLanguage('theme=dark; mela_language=ne; sidebar=open')).toBe('ne');
    expect(cookieLanguage('mela_language=en')).toBe('en');
  });

  it('is nothing when the browser never chose one', () => {
    expect(cookieLanguage('theme=dark')).toBeNull();
    expect(cookieLanguage(undefined)).toBeNull();
  });

  it('falls back to English for a value no page writes', () => {
    expect(cookieLanguage('mela_language=fr')).toBe('en');
  });
});
