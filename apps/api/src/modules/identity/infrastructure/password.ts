import { hash, verify, type Options } from '@node-rs/argon2';

// Argon2id is the library's default, and the unit test pins it. The cost is OWASP's minimum:
// 19 MiB, 2 passes, 1 lane. Each hash records its own settings, so raising these later doesn't
// invalidate existing passwords.
const options: Options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export function hashPassword(password: string): Promise<string> {
  return hash(password, options);
}

type VerifyPasswordArgs = {
  hash: string;
  password: string;
};

export function verifyPassword({
  hash: storedHash,
  password,
}: VerifyPasswordArgs): Promise<boolean> {
  return verify(storedHash, password);
}
