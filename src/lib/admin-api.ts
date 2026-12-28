import "server-only";
import { z } from "zod";
import QRCode from "qrcode";
import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import * as D from "@/db";
import { and, asc, db, desc, eq, gte, inArray, like, lte, ne, or, sql, now } from "@/db";
import { CONTENT, PRESETS, SECTIONS, SEO_FIELDS, SETTINGS, STATUSES, STYLE_FIELDS, secretFields, type Field } from "./defs";
import { cleanFields } from "./clean";
import { clearCache } from "./cache";
import { can, permsOf, ROLES } from "./perms";
import { checkTotp, decrypt, encrypt, hashPassword, newTotpSecret, sha, token, verifyPassword } from "./crypto";
import { endOtherSessions, endSession, log, startSession, type User } from "./auth";
import { deliver, sendMail, wrapMail } from "./mail";
import { getSettings, itemPath, siteUrl } from "./data";
import { original, removeImage, saveImage, storage } from "./media";
import { refreshReviews } from "./reviews";
import { esc, slugify } from "./util";
import { allow, clientIp } from "./request";
import { rm } from "node:fs/promises";

export class Oops extends Error { constructor(m: string, public status = 400) { super(m); } }
type Ctx = { user: User; sessionId: string };
type Action = { perm: string | null; in: z.ZodType; run: (v: any, c: Ctx) => Promise<any> };
const act = <T extends z.ZodType>(perm: string | null, schema: T, run: (v: z.infer<T>, c: Ctx) => Promise<any>): Action => ({ perm, in: schema, run });
const none = z.object({}).passthrough(), id = z.object({ id: z.number().int().positive() }), any = z.record(z.string(), z.any());
const type = z.string().refine((t) => t in CONTENT);
const password = z.string().min(12, "Use at least 12 characters for the password.").max(200);
const found = <T>(r: T | undefined): T => { if (!r) throw new Oops("This no longer exists. Reload the page.", 404); return r; };
const badPass = (p: string, u: { username: string; email: string }) => { const l = p.toLowerCase(); if (l.includes(u.username.toLowerCase()) || l.includes(u.email.split("@")[0].toLowerCase()) || new Set(p).size < 6 || /^(password|1234|qwerty)/i.test(p)) throw new Oops("Choose a password that is harder to guess. Do not include your name."); };

const cleanSections = (list: any[]) => list.slice(0, 60).filter((s) => s && SECTIONS[s.type]).map((s) => ({ id: /^[\w-]{4,40}$/.test(s.id) ? s.id : randomUUID().slice(0, 8), type: s.type, hidden: s.hidden === true, props: cleanFields(SECTIONS[s.type].fields, s.props), style: { ...cleanFields(STYLE_FIELDS, s.style), anchor: slugify(String(s.style?.anchor ?? "")) } }));
const RESERVED = /^(admin|api|media|preview|_next|blog\/.*|robots\.txt|sitemap\.xml|our-work\/.*)$/;
async function freeSlug(slug: string, self: { page?: number; content?: number; type?: string }) {
  if (RESERVED.test(slug)) throw new Oops("That web address is reserved. Choose another.");
  if (!self.type || self.type === "service") {
    const [p] = await db.select({ id: D.pages.id }).from(D.pages).where(eq(D.pages.slug, slug)); if (p && p.id !== self.page) throw new Oops("Another page already uses this web address.");
    const [c] = await db.select({ id: D.content.id }).from(D.content).where(and(eq(D.content.type, "service"), eq(D.content.slug, slug))); if (c && c.id !== self.content) throw new Oops("A service already uses this web address.");
  }
}
/** When an address changes, the old one keeps working. */
async function moved(from: string, to: string) {
  if (from === to) return;
  await db.delete(D.redirects).where(eq(D.redirects.fromPath, to));
  await db.update(D.redirects).set({ toPath: to }).where(eq(D.redirects.toPath, from));
  await db.insert(D.redirects).values({ fromPath: from, toPath: to }).onDuplicateKeyUpdate({ set: { toPath: to } });
}
/** Finds every place an image is used, so nobody deletes it by accident. */
export async function mediaUses(mediaId: number) {
  const uses: string[] = [], walk = (fields: Field[], v: any): boolean => fields.some((f) => { const x = v?.[f.name]; return f.kind === "image" ? x === mediaId : f.kind === "images" ? (x ?? []).includes(mediaId) : f.kind === "list" ? (x ?? []).some((y: any) => walk(f.fields!, y)) : f.kind === "rich" ? String(x ?? "").includes(`/media/${mediaId}-`) : false; });
  for (const p of await db.select().from(D.pages)) if ([...p.draft, ...p.live].some((s: any) => SECTIONS[s.type] && walk(SECTIONS[s.type].fields, s.props)) || p.seo?.image === mediaId) uses.push(`Page: ${p.title}`);
  for (const c of await db.select().from(D.content)) if (walk(CONTENT[c.type].fields, c.data) || c.seo?.image === mediaId) uses.push(`${CONTENT[c.type].label}: ${c.title}`);
  for (const s of await db.select().from(D.settings)) if (SETTINGS[s.key] && walk(SETTINGS[s.key].fields, s.value)) uses.push(SETTINGS[s.key].label);
  return uses;
}
const publicUser = (u: User) => ({ id: u.id, username: u.username, email: u.email, name: u.name, role: u.role, active: u.active, totpEnabled: u.totpEnabled, locked: !!u.lockedUntil && u.lockedUntil > now(), createdAt: u.createdAt });
const enquiryWhere = (v: any) => and(v.status ? eq(D.enquiries.status, v.status) : undefined, v.assigned ? eq(D.enquiries.assignedTo, v.assigned) : undefined, v.from ? gte(D.enquiries.createdAt, new Date(v.from)) : undefined, v.to ? lte(D.enquiries.createdAt, new Date(Date.parse(v.to) + 864e5)) : undefined,
  v.q ? or(...["name", "email", "phone", "ref", "message", "address"].map((k) => like((D.enquiries as any)[k], `%${v.q.replace(/[%_\\]/g, "\\$&")}%`))) : undefined);
const enquiryFilter = z.object({ q: z.string().max(100).default(""), status: z.string().max(20).default(""), assigned: z.number().int().default(0), from: z.string().max(10).default(""), to: z.string().max(10).default(""), page: z.number().int().min(1).default(1) });

export const ACTIONS: Record<string, Action> = {
  /* ---- Start page ---- */
  overview: act("overview", none, async (_, { user }) => {
    const since = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10), rows = await db.select().from(D.stats).where(gte(D.stats.day, since as any));
    const sum = (kind: string) => rows.filter((r) => r.kind === kind).reduce((a, r) => a + r.total, 0);
    const top = (kind: string) => Object.entries(rows.filter((r) => r.kind === kind).reduce((a, r) => ({ ...a, [r.label]: (a[r.label] ?? 0) + r.total }), {} as Record<string, number>)).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(Date.parse(since) + i * 864e5).toISOString().slice(0, 10); return { d, n: rows.filter((r) => r.kind === "view" && String(r.day).slice(0, 10) === d).reduce((a, r) => a + r.total, 0) }; });
    const [{ n: fresh }] = await db.select({ n: sql<number>`count(*)` }).from(D.enquiries).where(eq(D.enquiries.status, "new"));
    const latest = await db.select({ id: D.enquiries.id, name: D.enquiries.name, service: D.enquiries.service, status: D.enquiries.status, createdAt: D.enquiries.createdAt }).from(D.enquiries).orderBy(desc(D.enquiries.id)).limit(6);
    const s = await getSettings(), todo: { text: string; href: string }[] = [], need = (p: string, bad: any, text: string, href: string) => { if (bad && can(user.role, p)) todo.push({ text, href }); };
    if (user.mustChangePassword) todo.push({ text: "Change your first password", href: "/admin/account" });
    if (!user.totpEnabled) todo.push({ text: "Turn on two-step sign-in", href: "/admin/account" });
    const [{ n: failed }] = await db.select({ n: sql<number>`count(*)` }).from(D.emailLog).where(eq(D.emailLog.status, "failed"));
    need("email", !s.email.host || !s.email.notify, "Set up email, so enquiries reach your inbox", "/admin/settings/email"); need("email", Number(failed), `${failed} ${Number(failed) === 1 ? "email" : "emails"} could not be sent`, "/admin/email-log");
    need("settings", !s.site.hours?.length, "Add opening hours", "/admin/settings/site"); need("settings", !s.site.license, "Add the license number", "/admin/settings/site"); need("settings", !s.site.indexing, "Search engines cannot list this website yet", "/admin/settings/site"); need("settings", s.site.maintenance, "Maintenance mode is on", "/admin/settings/site");
    need("reviews", (s as any).reviewsMeta?.error, "Google reviews could not be refreshed", "/admin/settings/reviews");
    const [{ n: pics }] = await db.select({ n: sql<number>`count(*)` }).from(D.media); need("media.write", !Number(pics), "Upload photos of the team and your work", "/admin/media");
    const [{ n: noAlt }] = await db.select({ n: sql<number>`count(*)` }).from(D.media).where(eq(D.media.alt, "")); need("media.write", Number(noAlt), `${noAlt} ${Number(noAlt) === 1 ? "image has" : "images have"} no description`, "/admin/media");
    for (const p of await db.select().from(D.pages)) need("content.write", JSON.stringify(p.draft) !== JSON.stringify(p.live), `“${p.title}” has changes that are not published`, `/admin/pages/${p.id}`);
    const seen = can(user.role, "log") ? await db.select().from(D.activity).orderBy(desc(D.activity.id)).limit(8) : [];
    return { fresh: Number(fresh), views: sum("view"), calls: sum("call"), clicks: sum("button"), topPages: top("view"), topButtons: top("button"), days, latest, todo, activity: seen };
  }),

  /* ---- Pages ---- */
  "pages.list": act("content.read", none, async () => (await db.select().from(D.pages).orderBy(asc(D.pages.id))).map(({ draft, live, ...p }) => ({ ...p, changed: JSON.stringify(draft) !== JSON.stringify(live) }))),
  "pages.get": act("content.read", id, async (v) => found((await db.select().from(D.pages).where(eq(D.pages.id, v.id)))[0])),
  "pages.create": act("content.write", z.object({ title: z.string().trim().min(1, "Enter a title.").max(200), copyOf: z.number().int().optional() }), async (v, c) => {
    const slug = slugify(v.title); if (!slug) throw new Oops("Use letters or numbers in the title."); await freeSlug(slug, {});
    const src = v.copyOf ? (await db.select().from(D.pages).where(eq(D.pages.id, v.copyOf)))[0]?.draft : null, draft = src ? src.map((s: any) => ({ ...s, id: randomUUID().slice(0, 8) })) : [{ id: randomUUID().slice(0, 8), type: "banner", props: { title: v.title }, style: {} }];
    const [r] = await db.insert(D.pages).values({ slug, title: v.title, draft, live: [], seo: {}, updatedAt: now() }); await log(c.user.name, "Created page", v.title); return { id: r.insertId };
  }),
  "pages.save": act("content.write", z.object({ id: z.number(), sections: z.array(z.any()), publish: z.boolean().default(false), seen: z.string().optional(), force: z.boolean().default(false) }), async (v, c) => {
    const p = found((await db.select().from(D.pages).where(eq(D.pages.id, v.id)))[0]), draft = cleanSections(v.sections);
    if (v.seen && !v.force && p.updatedAt.toISOString() !== v.seen) throw new Oops("Someone else changed this page while you were editing. Reload to see their version.", 409);
    const t = now(); if (t <= p.updatedAt) t.setTime(p.updatedAt.getTime() + 1000);
    await db.update(D.pages).set({ draft, updatedAt: t, ...(v.publish ? { live: draft, published: true, publishedAt: t } : {}) }).where(eq(D.pages.id, v.id));
    if (v.publish) { await db.insert(D.revisions).values({ pageId: v.id, sections: draft, userName: c.user.name, createdAt: t }); const old = await db.select({ id: D.revisions.id }).from(D.revisions).where(eq(D.revisions.pageId, v.id)).orderBy(desc(D.revisions.id)).limit(500).offset(40); if (old.length) await db.delete(D.revisions).where(inArray(D.revisions.id, old.map((o) => o.id))); }
    await log(c.user.name, v.publish ? "Published page" : "Saved draft", p.title); return { sections: draft, updatedAt: t };
  }),
  "pages.meta": act("content.write", z.object({ id: z.number(), title: z.string().trim().min(1).max(200), slug: z.string().max(180), seo: any, published: z.boolean() }), async (v, c) => {
    const p = found((await db.select().from(D.pages).where(eq(D.pages.id, v.id)))[0]); let slug = p.slug;
    if (!p.system) { slug = v.slug.split("/").map(slugify).filter(Boolean).join("/"); if (!slug) throw new Oops("Enter a web address."); await freeSlug(slug, { page: p.id }); if (slug !== p.slug && p.published) await moved(`/${p.slug}/`, `/${slug}/`); }
    if (v.published && !p.live.length) throw new Oops("Publish the page from the editor first.");
    await db.update(D.pages).set({ title: v.title, slug, seo: cleanFields(SEO_FIELDS, v.seo), published: p.slug === "" ? true : v.published }).where(eq(D.pages.id, v.id)); await log(c.user.name, "Changed page settings", v.title); return {};
  }),
  "pages.delete": act("content.write", id, async (v, c) => { const p = found((await db.select().from(D.pages).where(eq(D.pages.id, v.id)))[0]); if (p.system) throw new Oops("The website needs this page. You can hide it instead."); await db.delete(D.pages).where(eq(D.pages.id, v.id)); await db.delete(D.revisions).where(eq(D.revisions.pageId, v.id)); await log(c.user.name, "Deleted page", p.title); return {}; }),
  "pages.versions": act("content.read", id, async (v) => db.select({ id: D.revisions.id, userName: D.revisions.userName, createdAt: D.revisions.createdAt }).from(D.revisions).where(eq(D.revisions.pageId, v.id)).orderBy(desc(D.revisions.id)).limit(40)),
  "pages.version": act("content.read", id, async (v) => found((await db.select().from(D.revisions).where(eq(D.revisions.id, v.id)))[0])),

  /* ---- Services, projects, posts and so on ---- */
  "content.list": act("content.read", z.object({ type }), async (v) => (await db.select().from(D.content).where(eq(D.content.type, v.type)).orderBy(...(v.type === "post" ? [desc(sql`COALESCE(${D.content.publishAt}, ${D.content.createdAt})`)] : [asc(D.content.sort), asc(D.content.id)]))).map((i) => ({ id: i.id, title: i.title, slug: i.slug, status: i.status, publishAt: i.publishAt, image: i.data.image ?? null, path: CONTENT[i.type].path ? itemPath(i) : null }))),
  "content.get": act("content.read", id, async (v) => { const i = found((await db.select().from(D.content).where(eq(D.content.id, v.id)))[0]); return { ...i, path: CONTENT[i.type].path ? itemPath(i) : null }; }),
  "content.save": act("content.write", z.object({ id: z.number().optional(), type, title: z.string().trim().min(1, "Enter a title.").max(250), slug: z.string().max(190).default(""), status: z.enum(["draft", "published", "hidden"]), publishAt: z.string().nullable().default(null), data: any, seo: any.default({}) }), async (v, c) => {
    const slug = slugify(v.slug || v.title) || randomUUID().slice(0, 8), data = cleanFields(CONTENT[v.type].fields, v.data), at = v.publishAt ? new Date(v.publishAt) : v.type === "post" && v.status === "published" ? now() : null;
    if (at && Number.isNaN(at.getTime())) throw new Oops("Enter a valid date.");
    if (data.customPath) { if (!/^\/[\w\-/]+\/$/.test(data.customPath) || RESERVED.test(data.customPath.slice(1, -1))) throw new Oops("The fixed address must look like /2022/07/07/my-post/"); }
    const dup = (await db.select({ id: D.content.id }).from(D.content).where(and(eq(D.content.type, v.type), eq(D.content.slug, slug))))[0]; if (dup && dup.id !== v.id) throw new Oops(`Another ${CONTENT[v.type].one} already uses this web address.`);
    if (v.type === "service") await freeSlug(slug, { content: v.id, type: "service" });
    const row = { title: v.title, slug, status: v.status, publishAt: at, data, seo: cleanFields(SEO_FIELDS, v.seo), updatedAt: now() }; let cid = v.id;
    if (cid) { const old = found((await db.select().from(D.content).where(and(eq(D.content.id, cid), eq(D.content.type, v.type))))[0]); if (CONTENT[v.type].path && old.status === "published") await moved(itemPath(old), itemPath({ type: v.type, slug, data })); await db.update(D.content).set(row).where(eq(D.content.id, cid)); }
    else { const [{ m }] = await db.select({ m: sql<number>`COALESCE(MAX(${D.content.sort}), -1)` }).from(D.content).where(eq(D.content.type, v.type)); [{ insertId: cid }] = await db.insert(D.content).values({ ...row, type: v.type, sort: Number(m) + 1, createdAt: now() }) as any; }
    await log(c.user.name, `${v.id ? "Changed" : "Added"} ${CONTENT[v.type].one}`, v.title); return { id: cid, slug };
  }),
  "content.status": act("content.write", z.object({ id: z.number(), status: z.enum(["draft", "published", "hidden"]) }), async (v, c) => { const i = found((await db.select().from(D.content).where(eq(D.content.id, v.id)))[0]); await db.update(D.content).set({ status: v.status, updatedAt: now(), ...(i.type === "post" && v.status === "published" && !i.publishAt ? { publishAt: now() } : {}) }).where(eq(D.content.id, v.id)); await log(c.user.name, { published: "Published", hidden: "Hid", draft: "Moved to drafts" }[v.status], i.title); return {}; }),
  "content.order": act("content.write", z.object({ type, ids: z.array(z.number()).max(500) }), async (v, c) => { await db.transaction(async (tx) => { for (const [n, i] of v.ids.entries()) await tx.update(D.content).set({ sort: n }).where(and(eq(D.content.id, i), eq(D.content.type, v.type))); }); await log(c.user.name, "Changed the order", CONTENT[v.type].label); return {}; }),
  "content.delete": act("content.write", id, async (v, c) => { const i = found((await db.select().from(D.content).where(eq(D.content.id, v.id)))[0]); await db.delete(D.content).where(eq(D.content.id, v.id)); await log(c.user.name, `Deleted ${CONTENT[i.type].one}`, i.title); return {}; }),

  /* ---- Enquiries ---- */
  "enquiries.list": act("enquiries.read", enquiryFilter, async (v) => { const w = enquiryWhere(v), [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(D.enquiries).where(w); return { total: Number(n), rows: await db.select().from(D.enquiries).where(w).orderBy(desc(D.enquiries.id)).limit(25).offset((v.page - 1) * 25), people: await db.select({ id: D.users.id, name: D.users.name }).from(D.users).where(eq(D.users.active, true)) }; }),
  "enquiries.get": act("enquiries.read", id, async (v) => ({ ...found((await db.select().from(D.enquiries).where(eq(D.enquiries.id, v.id)))[0]), notes: await db.select().from(D.enquiryNotes).where(eq(D.enquiryNotes.enquiryId, v.id)).orderBy(asc(D.enquiryNotes.id)), files: await db.select({ id: D.enquiryFiles.id, original: D.enquiryFiles.original, size: D.enquiryFiles.size }).from(D.enquiryFiles).where(eq(D.enquiryFiles.enquiryId, v.id)), emails: await db.select({ id: D.emailLog.id, kind: D.emailLog.kind, status: D.emailLog.status, error: D.emailLog.error }).from(D.emailLog).where(eq(D.emailLog.enquiryId, v.id)), people: await db.select({ id: D.users.id, name: D.users.name }).from(D.users).where(eq(D.users.active, true)) })),
  "enquiries.update": act("enquiries.write", z.object({ id: z.number(), status: z.string().refine((s) => STATUSES.some(([k]) => k === s)).optional(), assignedTo: z.number().nullable().optional() }), async ({ id: i, ...set }, c) => { const q = found((await db.select().from(D.enquiries).where(eq(D.enquiries.id, i)))[0]); if (set.assignedTo && !(await db.select({ id: D.users.id }).from(D.users).where(eq(D.users.id, set.assignedTo))).length) throw new Oops("That person no longer has an account."); if (Object.keys(set).length) await db.update(D.enquiries).set(set).where(eq(D.enquiries.id, i)); await log(c.user.name, "Updated enquiry", `${q.ref}${set.status ? `: ${set.status}` : ""}`); return {}; }),
  "enquiries.note": act("enquiries.write", z.object({ id: z.number(), body: z.string().trim().min(1, "Write a note first.").max(4000) }), async (v, c) => { found((await db.select({ id: D.enquiries.id }).from(D.enquiries).where(eq(D.enquiries.id, v.id)))[0]); await db.insert(D.enquiryNotes).values({ enquiryId: v.id, userName: c.user.name, body: v.body, createdAt: now() }); return {}; }),
  "enquiries.delete": act("enquiries.write", id, async (v, c) => { const q = found((await db.select().from(D.enquiries).where(eq(D.enquiries.id, v.id)))[0]); for (const f of await db.select().from(D.enquiryFiles).where(eq(D.enquiryFiles.enquiryId, v.id))) await rm(storage("private", "enquiries", f.stored), { force: true }); await db.transaction(async (tx) => { await tx.delete(D.enquiryFiles).where(eq(D.enquiryFiles.enquiryId, v.id)); await tx.delete(D.enquiryNotes).where(eq(D.enquiryNotes.enquiryId, v.id)); await tx.delete(D.emailLog).where(eq(D.emailLog.enquiryId, v.id)); await tx.delete(D.enquiries).where(eq(D.enquiries.id, v.id)); }); await log(c.user.name, "Deleted enquiry", q.ref); return {}; }),

  /* ---- Media ---- */
  "media.list": act("media.read", none, async () => db.select().from(D.media).orderBy(desc(D.media.id))),
  "media.save": act("media.write", z.object({ id: z.number(), alt: z.string().trim().max(300), name: z.string().trim().min(1).max(190), folder: z.string().trim().max(80), focalX: z.number().int().min(0).max(100), focalY: z.number().int().min(0).max(100) }), async ({ id: i, ...set }, c) => { await db.update(D.media).set(set).where(eq(D.media.id, i)); await log(c.user.name, "Changed image", set.name); return {}; }),
  "media.crop": act("media.write", z.object({ id: z.number(), left: z.number().min(0).max(1), top: z.number().min(0).max(1), width: z.number().min(0.01).max(1), height: z.number().min(0.01).max(1) }), async ({ id: i, ...crop }, c) => { const m = found((await db.select().from(D.media).where(eq(D.media.id, i)))[0]), r = await saveImage(i, m.version + 1, await original(i, m.version), crop); await db.update(D.media).set({ ...r, version: m.version + 1, focalX: 50, focalY: 50 }).where(eq(D.media.id, i)); await removeImage(i, m.version, m.width); await log(c.user.name, "Cropped image", m.name); return {}; }),
  "media.uses": act("media.read", id, async (v) => mediaUses(v.id)),
  "media.delete": act("media.write", z.object({ id: z.number(), confirm: z.boolean().default(false) }), async (v, c) => { const m = found((await db.select().from(D.media).where(eq(D.media.id, v.id)))[0]), uses = await mediaUses(v.id); if (uses.length && !v.confirm) throw new Oops(`This image is in use: ${uses.join("; ")}`, 409); await db.delete(D.media).where(eq(D.media.id, v.id)); await removeImage(m.id, m.version, m.width); await log(c.user.name, "Deleted image", m.name); return {}; }),

  /* ---- Settings ---- */
  "settings.get": act(null, z.object({ key: z.string().refine((k) => k in SETTINGS) }), async (v, c) => { if (!can(c.user.role, SETTINGS[v.key].perm)) throw new Oops("Your role does not allow this.", 403); const { secrets, ...value } = (await getSettings() as any)[v.key]; return { value, saved: Object.fromEntries(secretFields(v.key).map((k) => [k, !!secrets?.[k]])), meta: v.key === "reviews" ? (await getSettings() as any).reviewsMeta ?? null : undefined }; }),
  "settings.save": act(null, z.object({ key: z.string().refine((k) => k in SETTINGS), value: any }), async (v, c) => {
    const def = SETTINGS[v.key]; if (!can(c.user.role, def.perm)) throw new Oops("Your role does not allow this.", 403);
    const old = (await getSettings() as any)[v.key] ?? {}, value: any = cleanFields(def.fields.filter((f) => f.kind !== "secret"), v.value), secrets = { ...(old.secrets ?? {}) };
    for (const k of secretFields(v.key)) { const x = v.value[k]; if (x === null) delete secrets[k]; else if (typeof x === "string" && x) secrets[k] = encrypt(x.slice(0, 1000)); }
    if (v.key === "tracking") for (const [k, re, m] of [["ga", /^(G|AW|UA)-[\w-]{4,20}$/, "Google Analytics ID"], ["gtm", /^GTM-\w{4,12}$/, "Tag Manager ID"], ["pixel", /^\d{6,20}$/, "Meta Pixel ID"]] as const) { value[k] = (value[k] ?? "").trim(); if (value[k] && !re.test(value[k])) throw new Oops(`Check the ${m}. It does not look right.`); }
    if (v.key === "theme") for (const k of ["dark", "tint", "accent", "cold", "ink", "light"]) if (!value[k]) value[k] = (PRESETS["Navy and red"] as any)[k];
    if (Object.keys(secrets).length) value.secrets = secrets;
    await db.insert(D.settings).values({ key: v.key, value, updatedAt: now() }).onDuplicateKeyUpdate({ set: { value, updatedAt: now() } }); await log(c.user.name, "Changed settings", def.label); return {};
  }),
  "email.test": act("email", z.object({ to: z.email("Enter an email address.") }), async (v, c) => { const r = await sendMail({ to: v.to, subject: "Test email from your website", html: wrapMail("<p>This is a test. If you can read it, your email settings work.</p>", (await getSettings()).site.name), kind: "test" }); if (!r.ok) throw new Oops(`The test was not sent. The mail server said: ${r.error}`); await log(c.user.name, "Sent a test email", v.to); return {}; }),
  "email.log": act("email", z.object({ page: z.number().int().min(1).default(1) }), async (v) => ({ rows: await db.select({ id: D.emailLog.id, recipient: D.emailLog.recipient, subject: D.emailLog.subject, kind: D.emailLog.kind, status: D.emailLog.status, error: D.emailLog.error, attempts: D.emailLog.attempts, createdAt: D.emailLog.createdAt, retry: sql<number>`${D.emailLog.html} <> '' OR ${D.emailLog.enquiryId} IS NOT NULL` }).from(D.emailLog).orderBy(desc(D.emailLog.id)).limit(40).offset((v.page - 1) * 40) })),
  "email.retry": act("email", id, async (v) => { const r = found((await db.select().from(D.emailLog).where(eq(D.emailLog.id, v.id)))[0]); if (r.status === "sent") throw new Oops("This email has already been sent."); if (!r.html && r.enquiryId) { const { mailEnquiry } = await import("./mail"); if (!(await getSettings()).email.notify) throw new Oops("First enter an address under Email, Send enquiries to."); await db.delete(D.emailLog).where(eq(D.emailLog.id, r.id)); await mailEnquiry(r.enquiryId); return {}; } if (!r.html) throw new Oops("Sign-in emails are not stored. Ask the person to request a new one."); const x = await deliver(v.id); if (!x.ok) throw new Oops(`Still not sent. The mail server said: ${x.error}`); return {}; }),
  "reviews.list": act("reviews", none, async () => db.select().from(D.googleReviews).orderBy(desc(D.googleReviews.reviewedAt))),
  "reviews.refresh": act("reviews", none, async (_, c) => { const n = await refreshReviews().catch((e) => { throw new Oops(e.message); }); await log(c.user.name, "Refreshed Google reviews", `${n} received`); return { n }; }),
  "reviews.show": act("reviews", z.object({ id: z.string().max(64), visible: z.boolean() }), async (v) => { await db.update(D.googleReviews).set({ visible: v.visible }).where(eq(D.googleReviews.id, v.id)); return {}; }),

  /* ---- SEO ---- */
  "seo.report": act("seo", none, async () => {
    const rows: any[] = [], add = (name: string, path: string, seo: any, fallback: string, edit: string, live: boolean) => { const issues: string[] = []; if (!seo?.title) issues.push("Uses the page name as its search title"); else if (seo.title.length > 65) issues.push("Search title is long"); if (!seo?.description && !fallback) issues.push("No search description"); else if ((seo?.description ?? "").length > 170) issues.push("Search description is long"); if (seo?.noindex) issues.push("Hidden from search engines"); rows.push({ name, path, edit, issues, live }); };
    for (const p of await db.select().from(D.pages)) add(p.title, p.slug ? `/${p.slug}/` : "/", p.seo, "", `/admin/pages/${p.id}`, p.published);
    for (const c of await db.select().from(D.content)) if (CONTENT[c.type].seo) add(c.title, itemPath(c), c.seo, c.data.summary, `/admin/content/${c.type}/${c.id}`, c.status === "published");
    return { rows, noAlt: await db.select({ id: D.media.id, name: D.media.name }).from(D.media).where(eq(D.media.alt, "")), indexing: !!(await getSettings()).site.indexing, sitemap: `${siteUrl()}/sitemap.xml` };
  }),
  "redirects.list": act("seo", none, async () => db.select().from(D.redirects).orderBy(asc(D.redirects.fromPath))),
  "redirects.save": act("seo", z.object({ from: z.string().max(300), to: z.string().max(500), permanent: z.boolean() }), async (v, c) => { const norm = (p: string) => { p = p.trim().replace(/^https?:\/\/[^/]+/, ""); if (!p.startsWith("/")) p = "/" + p; return /\.\w+$|\/$/.test(p) ? p : p + "/"; }, from = norm(v.from), to = /^https?:\/\//.test(v.to) ? v.to : norm(v.to); if (from === "/" || from.startsWith("/admin")) throw new Oops("This address cannot be redirected."); if (from === to || /^\/[\/\\]/.test(to)) throw new Oops("Choose a different destination."); const seen = new Set([from]); let t = to; for (;;) { if (seen.has(t)) throw new Oops("This would send visitors round in a circle."); seen.add(t); const n = (await db.select().from(D.redirects).where(eq(D.redirects.fromPath, t)))[0]; if (!n) break; t = n.toPath; } await db.insert(D.redirects).values({ fromPath: from, toPath: to, permanent: v.permanent }).onDuplicateKeyUpdate({ set: { toPath: to, permanent: v.permanent } }); await log(c.user.name, "Saved redirect", `${from} to ${to}`); return {}; }),
  "redirects.delete": act("seo", id, async (v, c) => { const r = found((await db.select().from(D.redirects).where(eq(D.redirects.id, v.id)))[0]); await db.delete(D.redirects).where(eq(D.redirects.id, v.id)); await log(c.user.name, "Deleted redirect", r.fromPath); return {}; }),
  "log.list": act("log", z.object({ page: z.number().int().min(1).default(1), q: z.string().max(100).default("") }), async (v) => db.select().from(D.activity).where(v.q ? or(like(D.activity.userName, `%${v.q}%`), like(D.activity.action, `%${v.q}%`), like(D.activity.detail, `%${v.q}%`)) : undefined).orderBy(desc(D.activity.id)).limit(50).offset((v.page - 1) * 50)),

  /* ---- People ---- */
  "users.list": act("users", none, async () => (await db.select().from(D.users).orderBy(asc(D.users.id))).map(publicUser)),
  "users.save": act("users", z.object({ id: z.number().optional(), username: z.string().trim().regex(/^[\w.-]{3,60}$/, "User names need 3 or more letters, numbers, dots or dashes."), email: z.email("Enter an email address."), name: z.string().trim().min(2, "Enter the person's name.").max(120), role: z.string().refine((r) => r in ROLES), active: z.boolean(), password: z.union([password, z.literal("")]).default("") }), async (v, c) => {
    const email = v.email.toLowerCase(), old = v.id ? found((await db.select().from(D.users).where(eq(D.users.id, v.id)))[0]) : null;
    if ((v.role === "super" || old?.role === "super") && c.user.role !== "super") throw new Oops("Only a super administrator can do this.", 403);
    if (old?.id === c.user.id && (v.role !== old.role || !v.active)) throw new Oops("You cannot change your own role or switch yourself off.");
    if (old?.role === "super" && (v.role !== "super" || !v.active)) { const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(D.users).where(and(eq(D.users.role, "super"), eq(D.users.active, true), ne(D.users.id, old.id))); if (!Number(n)) throw new Oops("Keep at least one super administrator."); }
    const [dup] = await db.select({ id: D.users.id }).from(D.users).where(and(or(eq(D.users.username, v.username), eq(D.users.email, email)), ne(D.users.id, v.id ?? 0))); if (dup) throw new Oops("Someone already uses that user name or email.");
    if (!old && !v.password) throw new Oops("Set a first password of at least 12 characters."); if (v.password) badPass(v.password, v);
    const set: any = { username: v.username, email, name: v.name, role: v.role, active: v.active, ...(v.password ? { passwordHash: await hashPassword(v.password), mustChangePassword: true, failedAttempts: 0, lockedUntil: null } : {}) };
    if (old) { await db.update(D.users).set(set).where(eq(D.users.id, old.id)); if (old.id !== c.user.id && (v.password || !v.active || v.role !== old.role)) await endOtherSessions(old.id); } else await db.insert(D.users).values({ ...set, createdAt: now() });
    await log(c.user.name, old ? "Changed user" : "Added user", `${v.name} (${ROLES[v.role as "admin"].label})`); return {};
  }),
  "users.unlock": act("users", id, async (v, c) => { const u = found((await db.select().from(D.users).where(eq(D.users.id, v.id)))[0]); await db.update(D.users).set({ failedAttempts: 0, lockedUntil: null }).where(eq(D.users.id, v.id)); await log(c.user.name, "Unlocked user", u.name); return {}; }),
  "users.delete": act("users", id, async (v, c) => { const u = found((await db.select().from(D.users).where(eq(D.users.id, v.id)))[0]); if (u.id === c.user.id) throw new Oops("You cannot delete your own account."); if (u.role === "super" && c.user.role !== "super") throw new Oops("Only a super administrator can do this.", 403); await db.delete(D.sessions).where(eq(D.sessions.userId, u.id)); await db.update(D.enquiries).set({ assignedTo: null }).where(eq(D.enquiries.assignedTo, u.id)); await db.delete(D.users).where(eq(D.users.id, u.id)); await log(c.user.name, "Deleted user", u.name); return {}; }),

  /* ---- Own account ---- */
  me: act(null, none, async (_, c) => ({ ...publicUser(c.user), perms: permsOf(c.user.role), mustChangePassword: c.user.mustChangePassword, sessions: (await db.select().from(D.sessions).where(and(eq(D.sessions.userId, c.user.id), gte(D.sessions.expiresAt, now()))).orderBy(desc(D.sessions.lastSeen))).map((s) => ({ agent: s.agent, ip: s.ip, lastSeen: s.lastSeen, here: s.id === c.sessionId })), codesLeft: c.user.backupCodes?.length ?? 0 })),
  "me.save": act(null, z.object({ name: z.string().trim().min(2).max(120), username: z.string().trim().regex(/^[\w.-]{3,60}$/, "User names need 3 or more letters, numbers, dots or dashes."), email: z.email("Enter an email address."), current: z.string().max(200) }), async (v, c) => { await confirm(c, v.current); const email = v.email.toLowerCase(), [dup] = await db.select({ id: D.users.id }).from(D.users).where(and(or(eq(D.users.username, v.username), eq(D.users.email, email)), ne(D.users.id, c.user.id))); if (dup) throw new Oops("Someone already uses that user name or email."); await db.update(D.users).set({ name: v.name, username: v.username, email }).where(eq(D.users.id, c.user.id)); await log(v.name, "Changed own details", v.username); return {}; }),
  "me.password": act(null, z.object({ current: z.string().max(200), next: password }), async (v, c) => { await confirm(c, v.current); if (v.current === v.next) throw new Oops("Choose a new password."); badPass(v.next, c.user); await db.update(D.users).set({ passwordHash: await hashPassword(v.next), mustChangePassword: false }).where(eq(D.users.id, c.user.id)); await endOtherSessions(c.user.id, c.sessionId); await log(c.user.name, "Changed own password", "Other devices were signed out"); return {}; }),
  "me.signout-others": act(null, none, async (_, c) => { await endOtherSessions(c.user.id, c.sessionId); await log(c.user.name, "Signed out other devices", ""); return {}; }),
  "me.totp-start": act(null, z.object({ current: z.string().max(200) }), async (v, c) => { await confirm(c, v.current); if (c.user.totpEnabled) throw new Oops("Two-step sign-in is already on."); const secret = newTotpSecret(), s = await getSettings(); await db.update(D.users).set({ totpSecret: encrypt(secret), totpLastStep: 0 }).where(eq(D.users.id, c.user.id)); return { secret, qr: await QRCode.toDataURL(`otpauth://totp/${encodeURIComponent(s.site.name || "Website")}:${encodeURIComponent(c.user.username)}?secret=${secret}&issuer=${encodeURIComponent(s.site.name || "Website")}`, { width: 220, margin: 1 }) }; }),
  "me.totp-on": act(null, z.object({ code: z.string().regex(/^\d{6}$/, "Enter the 6 numbers from the app.") }), async (v, c) => { if (c.user.totpEnabled) throw new Oops("Two-step sign-in is already on."); const step = checkTotp(decrypt(c.user.totpSecret), v.code, 0); if (!step) throw new Oops("That code is not right. Check the time on your phone and try the next code."); const codes = Array.from({ length: 10 }, () => token(5).match(/.{5}/g)!.join("-")); await db.update(D.users).set({ totpEnabled: true, totpLastStep: step, backupCodes: codes.map(sha) }).where(eq(D.users.id, c.user.id)); await endOtherSessions(c.user.id, c.sessionId); await log(c.user.name, "Turned on two-step sign-in", ""); return { codes }; }),
  "me.totp-off": act(null, z.object({ current: z.string().max(200) }), async (v, c) => { await confirm(c, v.current); await db.update(D.users).set({ totpEnabled: false, totpSecret: null, backupCodes: null }).where(eq(D.users.id, c.user.id)); await log(c.user.name, "Turned off two-step sign-in", ""); return {}; }),
  "me.signout": act(null, none, async (_, c) => { await endSession(); await log(c.user.name, "Signed out", ""); return {}; }),
};
async function confirm(c: Ctx, pass: string) { if (!(await allow(`pw:${c.user.id}`, 10, 900))) throw new Oops("Too many tries. Wait 15 minutes.", 429); if (!(await verifyPassword(pass, c.user.passwordHash))) throw new Oops("Your current password is not right."); }
export const READS = /^(overview|me)$|\.(list|get|uses|report|log|versions?)$/;

/* ---- Before sign-in ---- */
/** Checking a stand-in password takes the same time as a real one, so timing does not reveal which users exist. */
let dummy: Promise<string> | undefined;
export async function login(v: any) {
  const p = z.object({ user: z.string().trim().min(1).max(190), password: z.string().min(1).max(200) }).safeParse(v); if (!p.success) throw new Oops("Enter your user name and password.");
  const ip = clientIp(await headers()); if (!(await allow(`login:${ip}`, 30, 900))) throw new Oops("Too many tries from this connection. Wait 15 minutes.", 429);
  const [u] = await db.select().from(D.users).where(or(eq(D.users.username, p.data.user), eq(D.users.email, p.data.user.toLowerCase()))), wrong = new Oops("The user name or password is not right. After 6 wrong tries, an account is locked for 15 minutes.", 401);
  if (!u || !u.active || (u.lockedUntil && u.lockedUntil > now())) { await verifyPassword(p.data.password, await (dummy ??= hashPassword(token()))); throw wrong; }
  if (!(await verifyPassword(p.data.password, u.passwordHash))) { const n = u.failedAttempts + 1, lock = n >= 6; await db.update(D.users).set({ failedAttempts: lock ? 0 : sql`${D.users.failedAttempts} + 1`, lockedUntil: lock ? new Date(Date.now() + 9e5) : null }).where(eq(D.users.id, u.id)); if (lock) await log(u.name, "Account locked", `6 wrong passwords, last from ${ip}`); throw wrong; }
  await db.update(D.users).set({ failedAttempts: 0, lockedUntil: null }).where(eq(D.users.id, u.id)); await startSession(u.id, u.totpEnabled);
  if (!u.totpEnabled) await log(u.name, "Signed in", ip); return { step: u.totpEnabled ? "code" : "done" };
}
export async function secondStep(v: any, s: { session: typeof D.sessions.$inferSelect; user: User }) {
  const code = String(v?.code ?? "").trim().toLowerCase().replace(/\s/g, ""), u = s.user; if (s.session.mfaTries >= 5) { await endSession(); throw new Oops("Too many wrong codes. Sign in again.", 401); }
  let ok = false;
  if (/^\d{6}$/.test(code)) { const step = checkTotp(decrypt(u.totpSecret), code, u.totpLastStep); if (step) { const [r] = await db.update(D.users).set({ totpLastStep: step }).where(and(eq(D.users.id, u.id), sql`${D.users.totpLastStep} < ${step}`)); ok = r.affectedRows === 1; } }
  else if (u.backupCodes?.includes(sha(code))) { ok = true; await db.update(D.users).set({ backupCodes: u.backupCodes.filter((x: string) => x !== sha(code)) }).where(eq(D.users.id, u.id)); }
  if (!ok) { await db.update(D.sessions).set({ mfaTries: sql`${D.sessions.mfaTries} + 1` }).where(eq(D.sessions.id, s.session.id)); throw new Oops("That code is not right.", 401); }
  await db.delete(D.sessions).where(eq(D.sessions.id, s.session.id)); await startSession(u.id, false); await log(u.name, "Signed in", "With two-step sign-in"); return { step: "done" };
}
export async function forgot(v: any) {
  const ip = clientIp(await headers()), name = String(v?.user ?? "").trim().slice(0, 190).toLowerCase(); if (!name || !(await allow(`forgot:${ip}`, 6, 3600))) return;
  const [u] = await db.select().from(D.users).where(and(or(eq(D.users.email, name), eq(D.users.username, name)), eq(D.users.active, true))); if (!u || !(await allow(`forgotu:${u.id}`, 3, 3600))) return;
  const raw = token(); await db.delete(D.passwordResets).where(eq(D.passwordResets.userId, u.id)); await db.insert(D.passwordResets).values({ tokenHash: sha(raw), userId: u.id, expiresAt: new Date(Date.now() + 36e5) });
  const link = `${siteUrl()}/admin/reset/#${raw}`; await sendMail({ to: u.email, subject: "Choose a new password", html: wrapMail(`<p>Hello ${esc(u.name)},</p><p>Use this link to choose a new password. It works once and expires in one hour.</p><p><a href="${link}">${link}</a></p><p>If you did not ask for this, ignore this email.</p>`, (await getSettings()).site.name), kind: "password", hideBody: true });
}
export async function resetPassword(v: any) {
  const p = z.object({ token: z.string().max(100), password }).safeParse(v); if (!p.success) throw new Oops(p.error.issues[0].message); if (!(await allow(`reset:${clientIp(await headers())}`, 10, 3600))) throw new Oops("Too many tries. Wait an hour.", 429);
  const h = sha(p.data.token), [r] = await db.select({ t: D.passwordResets, u: D.users }).from(D.passwordResets).innerJoin(D.users, eq(D.users.id, D.passwordResets.userId)).where(eq(D.passwordResets.tokenHash, h)); if (!r || r.t.usedAt || r.t.expiresAt < now() || !r.u.active) throw new Oops("This link has expired or was already used. Ask for a new one."); badPass(p.data.password, r.u);
  const hash = await hashPassword(p.data.password), [upd] = await db.update(D.passwordResets).set({ usedAt: now() }).where(and(eq(D.passwordResets.tokenHash, h), sql`${D.passwordResets.usedAt} IS NULL`)); if (!upd.affectedRows) throw new Oops("This link was already used.");
  await db.update(D.users).set({ passwordHash: hash, mustChangePassword: false, failedAttempts: 0, lockedUntil: null }).where(eq(D.users.id, r.u.id)); await endOtherSessions(r.u.id); await log(r.u.name, "Reset password", "With an emailed link"); return {};
}
export async function exportEnquiries(v: any) {
  const f = enquiryFilter.parse(v), rows = await db.select().from(D.enquiries).where(enquiryWhere(f)).orderBy(desc(D.enquiries.id)).limit(20000), cols = ["ref", "createdAt", "status", "kind", "name", "phone", "email", "service", "preferredDate", "timeWindow", "address", "message"] as const;
  // A leading apostrophe stops spreadsheets from running customer text as a formula.
  const cell = (x: any) => { let s = x instanceof Date ? x.toISOString().slice(0, 16).replace("T", " ") : String(x ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  return "\ufeff" + [["Reference", "Received (UTC)", "Status", "Form", "Name", "Phone", "Email", "Service", "Preferred date", "Time", "Address", "Message"].map(cell).join(","), ...rows.map((r) => cols.map((k) => cell(r[k])).join(","))].join("\r\n");
}
export { clearCache };
