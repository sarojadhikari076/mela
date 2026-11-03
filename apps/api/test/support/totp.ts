import { createHmac } from 'node:crypto';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PERIOD_SECONDS = 30;
const DIGITS = 6;

function decodeBase32(text: string): Buffer {
  let bits = '';

  for (const character of text.replace(/=+$/, '').toUpperCase()) {
    bits += BASE32.indexOf(character).toString(2).padStart(5, '0');
  }

  const bytes = bits.match(/.{8}/g) ?? [];

  return Buffer.from(bytes.map((byte) => Number.parseInt(byte, 2)));
}

/** The secret an authenticator app would read from the QR code. */
export function secretFrom(totpUri: string): string {
  const secret = new URL(totpUri).searchParams.get('secret');

  if (!secret) {
    throw new Error(`No secret in ${totpUri}`);
  }

  return secret;
}

/** RFC 6238, as an authenticator app works it out, so tests don't trust the code under test. */
export function totpCode(secret: string, at = Date.now()): string {
  const counter = Buffer.alloc(8);

  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / PERIOD_SECONDS)));

  const hmac = createHmac('sha1', decodeBase32(secret)).update(counter).digest();
  const offset = (hmac.at(-1) ?? 0) & 0xf;
  const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** DIGITS;

  return value.toString().padStart(DIGITS, '0');
}
