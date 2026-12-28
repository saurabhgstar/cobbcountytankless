import { connect, hash, newPassword, writePrivateNote, note } from "./lib.mjs";
const name = process.argv[2];
if (!name) { console.error("Usage: npm run admin:reset -- USERNAME [--disable-two-step]"); process.exit(1); }
const c = await connect();
const [[u]] = await c.execute("SELECT id, username FROM users WHERE username = ? OR email = ?", [name, name]);
if (!u) { console.error("No user with that name or email."); process.exit(1); }
const pass = newPassword();
await c.execute("UPDATE users SET password_hash=?, must_change_password=1, failed_attempts=0, locked_until=NULL WHERE id=?", [await hash(pass), u.id]);
if (process.argv.includes("--disable-two-step")) await c.execute("UPDATE users SET totp_enabled=0, totp_secret=NULL, backup_codes=NULL WHERE id=?", [u.id]);
await c.execute("DELETE FROM sessions WHERE user_id=?", [u.id]);
await c.execute("DELETE FROM password_resets WHERE user_id=?", [u.id]);
console.log("New password saved in this private file:", writePrivateNote("password-reset.txt", note(u.username, pass)));
await c.end();
