/** npm run backup [-- folder]  Saves the database and all uploads. */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync, openSync, closeSync } from "node:fs";
import path from "node:path"; import os from "node:os";
import { dbUrl, storage } from "./lib.mjs";
const u = dbUrl(), dest = path.resolve(process.argv[2] || path.join(storage, "backups")), stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
mkdirSync(dest, { recursive: true, mode: 0o700 });
const cnf = path.join(os.tmpdir(), `b-${process.pid}.cnf`), sql = path.join(dest, `database-${stamp}.sql`);
writeFileSync(cnf, `[client]\nhost=${u.hostname}\nport=${u.port || 3306}\nuser=${decodeURIComponent(u.username)}\npassword="${decodeURIComponent(u.password).replace(/["\\]/g, "\\$&")}"\n`, { mode: 0o600 });
const out = openSync(sql, "w", 0o600);
let r = { status: 1 };
for (const cmd of ["mariadb-dump", "mysqldump"]) { r = spawnSync(cmd, [`--defaults-extra-file=${cnf}`, "--single-transaction", "--no-tablespaces", "--default-character-set=utf8mb4", u.pathname.slice(1)], { stdio: ["ignore", out, "inherit"] }); if (!r.error) break; }
closeSync(out); rmSync(cnf);
if (r.error || r.status) { rmSync(sql); console.error("The database backup failed."); process.exit(1); }
const dirs = ["media", "private"].filter((d) => existsSync(path.join(storage, d))), files = path.join(dest, `uploads-${stamp}.tar.gz`);
if (dirs.length && spawnSync("tar", ["-czf", files, "-C", storage, ...dirs], { stdio: "inherit" }).status) { console.error("The uploads backup failed."); process.exit(1); }
console.log("Saved:\n ", sql, dirs.length ? "\n  " + files : "", "\nAlso keep a copy of APP_KEY. Download these files to another place.");
