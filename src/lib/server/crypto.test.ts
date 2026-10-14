import { beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { open, seal } from "./crypto";

beforeAll(() => {
  process.env.BACKUP_KEY = randomBytes(32).toString("base64");
});

describe("backup sealing", () => {
  it("opens what it seals", () => {
    const plain = randomBytes(5000);
    expect(open(seal(plain)).equals(plain)).toBe(true);
  });
  it("never seals the same bytes the same way twice", () => {
    const plain = Buffer.from("same");
    expect(seal(plain)).not.toBe(seal(plain));
  });
  it("refuses a tampered backup", () => {
    const sealed = Buffer.from(seal(Buffer.from("hello world")), "base64");
    sealed[14] ^= 0xff;
    expect(() => open(sealed.toString("base64"))).toThrow();
  });
});
