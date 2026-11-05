/**
 * Limits that a schema checks and a field shows, kept free of Zod, so a buyer's page that only
 * needs the number doesn't download every schema (doc 14, decision 288).
 */
export const MAX_ANSWER_LENGTH = 500;
