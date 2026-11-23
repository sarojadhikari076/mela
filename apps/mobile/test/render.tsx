import { testRenderers } from '../../../packages/native/test/render';
import { LanguageProvider } from '../src/shared/language';

/** Screens rendered as Mela's root layout gives them, in its own words (decision 980). */
export const { renderScreen } = testRenderers(LanguageProvider);
