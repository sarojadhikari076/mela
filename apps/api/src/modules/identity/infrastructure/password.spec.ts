import { describe, expect, it } from 'vitest';

import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('produces an Argon2id hash with the expected cost', async () => {
    await expect(hashPassword('correct-horse-battery')).resolves.toMatch(
      /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/,
    );
  });

  it('salts each hash', async () => {
    const [first, second] = await Promise.all([
      hashPassword('correct-horse-battery'),
      hashPassword('correct-horse-battery'),
    ]);

    expect(first).not.toBe(second);
  });

  it('accepts the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('correct-horse-battery');

    await expect(verifyPassword({ hash, password: 'correct-horse-battery' })).resolves.toBe(true);
    await expect(verifyPassword({ hash, password: 'wrong-horse-battery' })).resolves.toBe(false);
  });
});
