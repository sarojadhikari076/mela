/**
 * GSM 03.38's basic set, which fits 160 characters in an SMS. Anything else sends the whole
 * message as UCS-2, 70 to an SMS, which is what Nepali in Devanagari always is.
 */
const GSM_BASIC = new Set(
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà',
);

/** Each of these takes two of a GSM message's 160 places, behind an escape. */
const GSM_EXTENDED = new Set('^{}\\[~]|€\f');

/** A long message is sent in parts, each giving up a few places to the header that joins them. */
const GSM_SINGLE = 160;
const GSM_PART = 153;
const UCS2_SINGLE = 70;
const UCS2_PART = 67;

function gsmLength(text: string): number | null {
  let length = 0;

  for (const character of text) {
    if (GSM_BASIC.has(character)) {
      length += 1;
    } else if (GSM_EXTENDED.has(character)) {
      length += 2;
    } else {
      return null;
    }
  }

  return length;
}

function parts(length: number, single: number, part: number): number {
  return length <= single ? 1 : Math.ceil(length / part);
}

/** Whether the text fits GSM's own alphabet, 160 to an SMS, rather than UCS-2's 70. */
export function isGsmText(text: string): boolean {
  return gsmLength(text) !== null;
}

/** How many SMS a gateway sends, and charges for, to deliver this text. */
export function smsSegments(text: string): number {
  if (text === '') {
    return 0;
  }

  const gsm = gsmLength(text);

  // UCS-2 counts UTF-16 units, which is what `length` is.
  return gsm === null
    ? parts(text.length, UCS2_SINGLE, UCS2_PART)
    : parts(gsm, GSM_SINGLE, GSM_PART);
}
