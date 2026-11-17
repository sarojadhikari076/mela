/**
 * The documents an organisation numbers, each counting from 1 in every Nepali fiscal year on a
 * series of its own (decision 720): buyers' invoices, tax invoices included (468), and a venue's
 * receipts (664). `document_series` in the database is the same list.
 */
export type DocumentSeries = 'INVOICE' | 'RECEIPT';

/** Which number to take: whose, on which series, in which fiscal year, such as "2083/84". */
export type DocumentNumberRequest = {
  organizationId: string;
  series: DocumentSeries;
  fiscalYear: string;
};
