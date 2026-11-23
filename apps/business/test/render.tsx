import { testRenderers } from '../../../packages/native/test/render';
import { LanguageProvider } from '../src/shared/language';

export { testQueryClient } from '../../../packages/native/test/render';

/** Screens and hooks rendered as the app's root layout gives them, in its own words (980). */
export const { renderScreen, renderAppHook } = testRenderers(LanguageProvider);
