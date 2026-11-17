import { describe, expect, it } from 'vitest';

import { receiptDocument, type ReceiptFacts } from './receipt.js';

/**
 * Decision 723: a receipt, as the family's link and its PDF show it, in Nepali or English. Its
 * own number in the venue's receipt series, BS and AD dates, the amount in figures and words, who
 * took the money and how, the venue's own bill number, and that it is not a VAT bill.
 */
const facts: ReceiptFacts = {
  venueName: 'Utsav Party Palace',
  fiscalYear: '2083/84',
  number: 7,
  // 3:15 pm in Kathmandu on 15 Mangsir 2083.
  receivedAt: new Date('2026-12-01T09:30:00Z'),
  amountMinor: 12_535_050,
  currency: 'NPR',
  method: 'CASH',
  reference: null,
  venueBillNumber: '1042',
  receivedFrom: 'Ram Bahadur Thapa',
  cashierName: 'Kamala Shrestha',
  bookingCode: 'UPP-2083-0012',
  hallName: 'Sagarmatha Hall',
  functionOn: '2026-12-11',
  paidToDateMinor: 31_250_000,
  balanceMinor: 93_750_000,
  voided: null,
};

/** Money as `Intl` writes it, with a non-breaking space after the symbol. */
const nbsp = (text: string) => text.replace(' ', '\u00a0');

const valueOf = (rows: { label: string; value: string }[], label: string) =>
  rows.find((row) => row.label === label)?.value;

describe('receiptDocument', () => {
  it('reads in English, with both calendars and the amount in words', () => {
    const receipt = receiptDocument(facts, 'en');

    expect(receipt).toMatchObject({
      title: 'Receipt',
      venueName: 'Utsav Party Palace',
      number: '2083/84-0007',
      issuedBs: '15 Mangsir 2083 BS',
      issuedAd: '1 Dec 2026, 15:15',
      amount: nbsp('Rs 1,25,350.50'),
      amountInWords:
        'One lakh twenty-five thousand three hundred and fifty rupees and fifty paisa only',
      notice:
        'This is a receipt, not a VAT bill. Utsav Party Palace issues its VAT bill from its own bill book.',
      voided: null,
    });
    expect(valueOf(receipt.rows, 'Received from')).toBe('Ram Bahadur Thapa');
    expect(valueOf(receipt.rows, 'Paid by')).toBe('Cash');
    expect(valueOf(receipt.rows, 'Venue’s bill number')).toBe('1042');
    expect(valueOf(receipt.rows, 'Received by')).toBe('Kamala Shrestha');
    expect(valueOf(receipt.rows, 'Function')).toBe(
      '25 Mangsir 2083 BS (11 Dec 2026), Sagarmatha Hall',
    );
    expect(valueOf(receipt.rows, 'Paid so far')).toBe(nbsp('Rs 3,12,500.00'));
    expect(valueOf(receipt.rows, 'Still to pay')).toBe(nbsp('Rs 9,37,500.00'));
    expect(valueOf(receipt.rows, 'Reference')).toBeUndefined();
  });

  it('reads in Nepali, with Nepali numbers throughout', () => {
    const receipt = receiptDocument({ ...facts, method: 'QR', reference: 'FP-889120' }, 'ne');

    expect(receipt).toMatchObject({
      title: 'रसिद',
      number: '२०८३/८४-०००७',
      issuedBs: '१५ मंसिर २०८३',
      amount: nbsp('नेरू १,२५,३५०.५०'),
      amountInWords: 'एक लाख पच्चीस हजार तीन सय पचास रुपैयाँ पचास पैसा मात्र',
    });
    expect(receipt.issuedAd).toMatch(/^२०२६ डिसेम्बर १, /);
    expect(valueOf(receipt.rows, 'भुक्तानी माध्यम')).toBe('क्यूआर');
    expect(valueOf(receipt.rows, 'सन्दर्भ')).toBe('FP-889120');
    expect(receipt.notice).toContain('भ्याट बिल होइन');
  });

  it('says it was voided, and why, across the top', () => {
    const receipt = receiptDocument(
      {
        ...facts,
        voided: { reason: 'Entered twice by mistake', at: new Date('2026-12-02T05:00:00Z') },
      },
      'en',
    );

    expect(receipt.voided).toBe('Void: Entered twice by mistake');
  });
});
