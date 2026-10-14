import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { requireEnv } from "./env";

/**
 * Backups are sealed with AES-256-GCM before they reach Neon, so a leaked database or a stray
 * query shows only noise. The key (BACKUP_KEY, 32 random bytes as base64) lives in Vercel's
 * environment, never in the database. Losing it makes every backup unreadable — keep a copy.
 */
function key(): Buffer {
  const k = Buffer.from(requireEnv("BACKUP_KEY"), "base64");
  if (k.length !== 32) throw new Error("BACKUP_KEY must be 32 bytes, base64-encoded. Generate one with: openssl rand -base64 32");
  return k;
}

export function seal(plain: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, body, cipher.getAuthTag()]).toString("base64");
}

export function open(sealed: string): Buffer {
  const raw = Buffer.from(sealed, "base64");
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(raw.length - 16);
  const body = raw.subarray(12, raw.length - 16);
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]);
}
