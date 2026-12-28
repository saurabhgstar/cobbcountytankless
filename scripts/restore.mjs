/** npm run restore -- database-….sql [uploads-….tar.gz] --yes   Replaces the current data. */
import { spawnSync } from "node:child_process";
import { openSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import path from "node:path"; import os from "node:os";
import { dbUrl, storage } from "./lib.mjs";
const args = process.argv.slice(2).filter((a) => a !== "--yes"), [sql, tar] = args;
if (!sql || !process.argv.includes("--yes")) { console.error("This REPLACES the current database. Make a backup first, then run:\n  npm run restore -- database-FILE.sql [uploads-FILE.tar.gz] --yes"); process.exit(1); }
const u = dbUrl(), cnf = path.join(os.tmpdir(), `r-${process.pid}.cnf`);
writeFileSync(cnf, `[client]\nhost=${u.hostname}\nport=${u.port || 3306}\nuser=${decodeURIComponent(u.username)}\npassword="${decodeURIComponent(u.password).replace(/["\\]/g, "\\$&")}"\n`, { mode: 0o600 });
let r; for (const cmd of ["mariadb", "mysql"]) { r = spawnSync(cmd, [`--defaults-extra-file=${cnf}`, "--default-character-set=utf8mb4", u.pathname.slice(1)], { stdio: [openSync(sql, "r"), "inherit", "inherit"] }); if (!r.error) break; }
rmSync(cnf);
if (r.error || r.status) { console.error("The database restore failed."); process.exit(1); }
if (tar) { mkdirSync(storage, { recursive: true }); if (spawnSync("tar", ["-xzf", path.resolve(tar), "-C", storage], { stdio: "inherit" }).status) process.exit(1); }
console.log("Restored. Restart the website.");
