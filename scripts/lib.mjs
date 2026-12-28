import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import { argon2id } from "hash-wasm";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
for (const f of [".env.local", ".env"]) {
  const p = path.join(root, f);
  if (existsSync(p)) for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
}
export const storage = path.resolve(process.env.STORAGE_DIR || path.join(root, "storage"));
export function dbUrl() {
  if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set. See .env.example."); process.exit(1); }
  return new URL(process.env.DATABASE_URL);
}
export const connect = () => mysql.createConnection({ uri: dbUrl().href, timezone: "Z", charset: "utf8mb4" });
export const nowSql = () => new Date().toISOString().slice(0, 19).replace("T", " ");
export const hash = (password) => argon2id({ password, salt: randomBytes(16), parallelism: 1, iterations: 3, memorySize: 19456, hashLength: 32, outputType: "encoded" });
export function newPassword() {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let s = ""; while (s.length < 20) { const b = randomBytes(1)[0]; if (b < 224) s += a[b % 56]; } return s.match(/.{5}/g).join("-");
}
export function writePrivateNote(name, text) {
  const dir = path.join(storage, "private"); mkdirSync(dir, { recursive: true, mode: 0o700 });
  const p = path.join(dir, name); writeFileSync(p, text, { mode: 0o600 }); return p;
}
export const note = (user, pass) => `Sign-in details for the website dashboard
=========================================
Address:   ${process.env.SITE_URL ?? ""}/admin/
User name: ${user}
Password:  ${pass}

THIS FILE IS ONLY A NOTE. Editing it does not change your login.
To change your password, sign in and open Account.
After you have changed it, delete this file.
Lost your password? Use "Forgot password" on the sign-in page, or run on the server:
  npm run admin:reset -- ${user}
`;
