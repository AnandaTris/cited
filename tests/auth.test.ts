import { randomBytes, scryptSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
} from "@/lib/auth/password";

/**
 * scrypt at N=16384 costs ~50–100 ms per derivation, so these tests are
 * deliberately sparing with hashes. No plaintext or hash here is a real
 * credential.
 */

const PASSWORD = "correct horse battery staple";

describe("hashPassword", () => {
  it("produces the documented self-describing format", async () => {
    const hash = await hashPassword(PASSWORD);
    const parts = hash.split("$");

    expect(parts).toHaveLength(6);
    expect(parts[0]).toBe("scrypt");
    expect(Number(parts[1])).toBe(16384);
    expect(Number(parts[2])).toBe(8);
    expect(Number(parts[3])).toBe(1);
    expect(Buffer.from(parts[4], "base64")).toHaveLength(16); // salt
    expect(Buffer.from(parts[5], "base64")).toHaveLength(64); // key
  });

  it("never contains the plaintext", async () => {
    const hash = await hashPassword(PASSWORD);
    expect(hash).not.toContain(PASSWORD);
    expect(hash.toLowerCase()).not.toContain("horse");
  });

  it("produces a different hash every time (random salt) and both verify", async () => {
    const a = await hashPassword(PASSWORD);
    const b = await hashPassword(PASSWORD);

    expect(a).not.toBe(b);
    expect(a.split("$")[4]).not.toBe(b.split("$")[4]); // different salts
    expect(await verifyPassword(PASSWORD, a)).toBe(true);
    expect(await verifyPassword(PASSWORD, b)).toBe(true);
  });

  it("refuses a password longer than the supported maximum", async () => {
    await expect(hashPassword("a".repeat(MAX_PASSWORD_LENGTH + 1))).rejects.toThrow();
    await expect(hashPassword("a".repeat(MAX_PASSWORD_LENGTH))).resolves.toBeTypeOf("string");
  });
});

describe("verifyPassword", () => {
  it("round-trips the password it was given", async () => {
    const hash = await hashPassword(PASSWORD);
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
  });

  it("rejects the wrong password", async () => {
    const hash = await hashPassword(PASSWORD);
    expect(await verifyPassword("correct horse battery stapl", hash)).toBe(false);
    expect(await verifyPassword("Correct horse battery staple", hash)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
    expect(await verifyPassword(`${PASSWORD} `, hash)).toBe(false);
  });

  it("rejects an over-long candidate without doing the work", async () => {
    const hash = await hashPassword(PASSWORD);
    expect(await verifyPassword("a".repeat(MAX_PASSWORD_LENGTH + 1), hash)).toBe(false);
  });

  it.each([
    ["empty string", ""],
    ["not a hash at all", "hunter2"],
    ["wrong algorithm label", "bcrypt$16384$8$1$c2FsdHNhbHQ=$a2V5a2V5"],
    ["too few fields", "scrypt$16384$8$1$c2FsdHNhbHQ="],
    ["too many fields", "scrypt$16384$8$1$c2FsdHNhbHQ=$a2V5a2V5$extra"],
    ["non-numeric N", "scrypt$sixteen$8$1$c2FsdHNhbHQ=$a2V5a2V5"],
    ["zero N", "scrypt$0$8$1$c2FsdHNhbHQ=$a2V5a2V5"],
    ["negative r", "scrypt$16384$-8$1$c2FsdHNhbHQ=$a2V5a2V5"],
    ["fractional p", "scrypt$16384$8$1.5$c2FsdHNhbHQ=$a2V5a2V5"],
    ["empty salt", "scrypt$16384$8$1$$a2V5a2V5"],
    ["empty key", "scrypt$16384$8$1$c2FsdHNhbHQ=$"],
    ["no separators", "scrypt16384811"],
  ])("rejects a malformed hash (%s) without throwing", async (_label, hash) => {
    await expect(verifyPassword(PASSWORD, hash)).resolves.toBe(false);
  });

  it("rejects cost parameters that would blow the memory cap, rather than trying", async () => {
    // 128 · N · r far exceeds maxmem; must be refused by parsing, not by scrypt
    // allocating gigabytes first.
    const bomb = "scrypt$1073741824$8$1$c2FsdHNhbHQ=$a2V5a2V5";
    await expect(verifyPassword(PASSWORD, bomb)).resolves.toBe(false);
  });

  it("rejects an absurdly long stored key", async () => {
    const key = Buffer.alloc(512, 7).toString("base64");
    await expect(verifyPassword(PASSWORD, `scrypt$16384$8$1$c2FsdHNhbHQ=$${key}`)).resolves.toBe(
      false,
    );
  });

  it("uses the cost parameters recorded in the hash, not the current constants", async () => {
    // A hash written with cheaper parameters must still verify after the
    // defaults are raised — that is the whole point of the self-describing form.
    const salt = randomBytes(16);
    const key = scryptSync(PASSWORD, salt, 64, { N: 1024, r: 8, p: 1 });
    const legacy = `scrypt$1024$8$1$${salt.toString("base64")}$${key.toString("base64")}`;

    expect(await verifyPassword(PASSWORD, legacy)).toBe(true);
    expect(await verifyPassword("something else", legacy)).toBe(false);
  });
});

describe("validatePasswordStrength", () => {
  it("exposes sane bounds", () => {
    expect(MIN_PASSWORD_LENGTH).toBe(10);
    expect(MAX_PASSWORD_LENGTH).toBeGreaterThan(MIN_PASSWORD_LENGTH);
  });

  it("rejects one character below the minimum and accepts exactly the minimum", () => {
    const short = validatePasswordStrength("a".repeat(MIN_PASSWORD_LENGTH - 1));
    expect(short.ok).toBe(false);
    expect(short.ok === false && short.reason).toContain(String(MIN_PASSWORD_LENGTH));

    expect(validatePasswordStrength("a".repeat(MIN_PASSWORD_LENGTH)).ok).toBe(true);
  });

  it("accepts exactly the maximum and rejects one character above it", () => {
    expect(validatePasswordStrength("a".repeat(MAX_PASSWORD_LENGTH)).ok).toBe(true);

    const long = validatePasswordStrength("a".repeat(MAX_PASSWORD_LENGTH + 1));
    expect(long.ok).toBe(false);
    expect(long.ok === false && long.reason).toContain(String(MAX_PASSWORD_LENGTH));
  });

  it("rejects the empty string", () => {
    expect(validatePasswordStrength("").ok).toBe(false);
  });

  it("rejects a long password made only of whitespace", () => {
    const spaces = validatePasswordStrength(" ".repeat(MIN_PASSWORD_LENGTH + 5));
    expect(spaces.ok).toBe(false);
    expect(spaces.ok === false && spaces.reason).toMatch(/spaces/i);
  });

  it("accepts whitespace inside a real passphrase", () => {
    expect(validatePasswordStrength(PASSWORD).ok).toBe(true);
  });

  it("counts code points, not UTF-16 units", () => {
    // 10 astral code points is 20 UTF-16 units; a .length check would wrongly
    // pass the 9-emoji case too.
    expect(validatePasswordStrength("😀".repeat(MIN_PASSWORD_LENGTH)).ok).toBe(true);
    expect(validatePasswordStrength("😀".repeat(MIN_PASSWORD_LENGTH - 1)).ok).toBe(false);
  });
});
