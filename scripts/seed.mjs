/** Adds starting content only where nothing exists. It never changes anything edited in the dashboard. */
import { randomUUID } from "node:crypto";
import { connect, hash, newPassword, writePrivateNote, note, nowSql } from "./lib.mjs";
import * as S from "./seed-content.mjs";
const c = await connect(), t = nowSql();
const count = async (table) => Number((await c.query(`SELECT COUNT(*) n FROM ${table}`))[0][0].n);
const [[flag]] = await c.query("SELECT 1 ok FROM settings WHERE `key`='seeded'");
if (!flag) {
  await c.beginTransaction();
  for (const [k, v] of Object.entries(S.settings)) await c.execute("INSERT IGNORE INTO settings (`key`, value, updated_at) VALUES (?,?,?)", [k, JSON.stringify(v), t]);
  const add = async (type, slug, title, data, sort, publishAt = null, status = "published") => (await c.execute("INSERT INTO content (type, slug, title, status, sort, publish_at, data, seo, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [type, slug, title, status, sort, publishAt, JSON.stringify(data), "{}", t, t]))[0].insertId;
  if (!(await count("content"))) {
    const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const faq = []; for (const [i, [q, body, home]] of S.faqs.entries()) faq.push(await add("faq", slug(q), q, { body, home }, i));
    const ids = []; for (const [i, s] of S.services.entries()) ids.push(await add("service", s.slug, s.title, {}, i));
    for (const [i, { slug: _s, title: _t, faqs, related, ...d }] of S.services.entries()) await c.execute("UPDATE content SET data=? WHERE id=?", [JSON.stringify({ image: null, photos: [], prices: [], ...d, faqs: faqs.map((n) => faq[n]), related: related.map((n) => ids[n]) }), ids[i]]);
    for (const [i, b] of S.brands.entries()) await add("brand", slug(b), b, {}, i);
    for (const [i, { title, ...d }] of S.team.entries()) await add("team", slug(title), title, d, i);
    const cat = await add("category", "choosing-a-heater", "Choosing a heater", { summary: "Help with picking the right heater and the right place for it." }, 0);
    const tag = await add("tag", "outdoor-units", "Outdoor units", {}, 0);
    await add("post", S.post.slug, S.post.title, { ...S.post.data, categories: [cat], tags: [tag] }, 0, S.post.publishAt);
  }
  if (!(await count("pages"))) for (const p of S.pages) { const j = JSON.stringify(p.sections.map((s) => ({ id: randomUUID().slice(0, 8), ...s }))); await c.execute("INSERT INTO pages (slug, title, `system`, published, draft, live, seo, updated_at, published_at) VALUES (?,?,1,1,?,?,?,?,?)", [p.slug, p.title, j, j, JSON.stringify(p.seo ?? {}), t, t]); }
  for (const [a, b] of S.redirects) await c.execute("INSERT IGNORE INTO redirects (from_path, to_path) VALUES (?,?)", [a, b]);
  await c.execute("INSERT INTO settings (`key`, value, updated_at) VALUES ('seeded','true',?)", [t]);
  await c.commit(); console.log("Starting content added.");
} else console.log("Content already exists. Nothing was changed.");
if (!(await count("users"))) {
  const user = process.env.ADMIN_USERNAME || "admin", pass = newPassword();
  const file = writePrivateNote("first-login.txt", note(user, pass));
  await c.execute("INSERT INTO users (username, email, name, password_hash, role, must_change_password, created_at) VALUES (?,?,?,?,'super',1,?)", [user, (process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase(), "Administrator", await hash(pass), t]);
  console.log("First administrator created. The password is in this private file:", file);
}
await c.end();
