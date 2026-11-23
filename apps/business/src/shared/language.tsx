import { languageProviderFor } from '@mela/native/language';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';

export { useReadingLanguage } from '@mela/native/language';

/** Mela Business's words, in the language the app reads in (decision 989). */
export const LanguageProvider = languageProviderFor({ en, ne });
