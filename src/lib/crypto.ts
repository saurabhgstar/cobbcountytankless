import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { argon2id, argon2Verify } from "hash-wasm";

export const token = (n = 32) => randomBytes(n).toString("hex");
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const hashPassword = (password: string) => argon2id({ password, salt: randomBytes(16), parallelism: 1, iterations: 3, memorySize: 19456, hashLength: 32, outputType: "encoded" });
export const verifyPassword = async (password: string, hash: string) => { try { return await argon2Verify({ password, hash }); } catch { return false; } };

function key() {
  const k = process.env.APP_KEY ?? "";
  if (!/^[0-9a-f]{64}$/i.test(k)) throw new Error("APP_KEY must be 64 hexadecimal characters");
  return Buffer.from(k, "hex");
}
export function encrypt(text: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function decrypt(data: string | null | undefined) {
  if (!data) return "";
  try {
    const b = Buffer.from(data, "base64"), d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch { return ""; }
}
export const hmac = (s: string) => createHmac("sha256", key()).update(s).digest("hex");
export const same = (a: string, b: string) => { const x = Buffer.from(sha(a)), y = Buffer.from(sha(b)); return timingSafeEqual(x, y); };

const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newTotpSecret() { return [...randomBytes(32)].map((b) => A[b & 31]).join(""); }
function unbase32(s: string) { let bits = 0, v = 0; const out: number[] = []; for (const ch of s) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { bits -= 8; out.push((v >>> bits) & 255); } } return Buffer.from(out); }
export function totpAt(secret: string, step: number) {
  const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", unbase32(secret)).update(m).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** Returns the matching time step, or 0. A step can be used once only. */
export function checkTotp(secret: string, code: string, lastStep: number) {
  const t = Math.floor(Date.now() / 30000);
  for (const s of [t, t - 1, t + 1]) if (s > lastStep && same(totpAt(secret, s), code)) return s;
  return 0;
}
