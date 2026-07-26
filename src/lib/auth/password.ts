import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type BinaryLike,
  type ScryptOptions,
} from "node:crypto";
import { promisify } from "node:util";

/**
 * Password hashing.
 *
 * scrypt from node:crypto — memory-hard, in the standard library, no native
 * build step. The stored string is self-describing:
 *
 *   scrypt$N$r$p$<salt base64>$<key base64>
 *
 * so the cost parameters can be raised later without invalidating the hashes
 * already in `users.password_hash`. Verification always uses the parameters
 * recorded in the hash, never the constants below.
 *
 * Nothing here ever accepts or returns a plaintext password beyond the call
 * that needs it, and nothing here logs.
 */

// @types/node declares no `__promisify__` for scrypt, so name the options
// overload explicitly before promisifying or the parameters get dropped.
const scryptWithOptions: (
  password: BinaryLike,
  salt: BinaryLike,
  keylen: number,
  options: ScryptOptions,
  callback: (err: Error | null, derivedKey: Buffer) => void,
) => void = scryptCallback;

const scrypt = promisify(scryptWithOptions);

const N = 16_384;
const R = 8;
const P = 1;
const KEYLEN = 64;
const SALT_BYTES = 16;

/** scrypt needs 128·N·r bytes — 16 MiB at the defaults. Node's own default cap is 32 MiB. */
const MAXMEM = 128 * 1024 * 1024;
/** Refuse to derive a key longer than this from a stored hash. */
const MAX_KEYLEN = 256;

export const MIN_PASSWORD_LENGTH = 10;
/** scrypt cost is linear in input length; a 100 KB "password" is an attack, not a login. */
export const MAX_PASSWORD_LENGTH = 512;

export type PasswordStrength = { ok: true } | { ok: false; reason: string };

export function validatePasswordStrength(plain: string): PasswordStrength {
  const length = [...plain].length;
  if (length < MIN_PASSWORD_LENGTH) {
    return { ok: false, reason: `Use at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  if (length > MAX_PASSWORD_LENGTH) {
    return { ok: false, reason: `Use at most ${MAX_PASSWORD_LENGTH} characters.` };
  }
  if (plain.trim().length === 0) {
    return { ok: false, reason: "A password of only spaces is not a password." };
  }
  return { ok: true };
}

export async function hashPassword(plain: string): Promise<string> {
  if (plain.length > MAX_PASSWORD_LENGTH) {
    throw new Error("Password exceeds the maximum supported length.");
  }
  const salt = randomBytes(SALT_BYTES);
  const key = await scrypt(plain, salt, KEYLEN, { N, r: R, p: P, maxmem: MAXMEM });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  // Applies identically whether or not the account exists, so it is not an
  // existence oracle.
  if (plain.length > MAX_PASSWORD_LENGTH) return false;

  const parsed = parseHash(hash);
  if (!parsed) return false;

  const derived = await scrypt(plain, parsed.salt, parsed.key.length, {
    N: parsed.n,
    r: parsed.r,
    p: parsed.p,
    maxmem: MAXMEM,
  });
  // timingSafeEqual throws on a length mismatch; keylen came from the stored
  // key so this cannot trip, but the throw would be a worse failure than false.
  if (derived.length !== parsed.key.length) return false;
  return timingSafeEqual(derived, parsed.key);
}

interface ParsedHash {
  n: number;
  r: number;
  p: number;
  salt: Buffer;
  key: Buffer;
}

function parseHash(stored: string): ParsedHash | null {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;

  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!positiveInt(n) || !positiveInt(r) || !positiveInt(p)) return null;
  if (128 * n * r > MAXMEM) return null;

  const salt = Buffer.from(parts[4], "base64");
  const key = Buffer.from(parts[5], "base64");
  if (salt.length === 0 || key.length === 0 || key.length > MAX_KEYLEN) return null;

  return { n, r, p, salt, key };
}

function positiveInt(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}
