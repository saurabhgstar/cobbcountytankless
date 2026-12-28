import "server-only";
import { db, settings, content, pages, media, redirects, googleReviews, and, asc, desc, eq, isNull, lte, or, now } from "@/db";
import { cached } from "./cache";
import { DEFAULT_THEME } from "./defs";

const DEFAULTS: Record<string, any> = { theme: DEFAULT_THEME, email: { port: 587, security: "starttls" }, code: { needConsent: true }, reviews: { hours: 24 } };
export type Settings = Record<"site" | "header" | "footer" | "theme" | "email" | "reviews" | "tracking" | "seo" | "code", any>;
/** Includes encrypted secrets under `secrets`; never pass a whole group to the browser. */
export const getSettings = () => cached("settings", async () => {
  const out: any = {};
  for (const k of ["site", "header", "footer", "theme", "email", "reviews", "tracking", "seo", "code"]) out[k] = { ...DEFAULTS[k] };
  for (const r of await db.select().from(settings)) out[r.key] = { ...out[r.key], ...r.value };
  return out as Settings;
});
export type Item = typeof content.$inferSelect;
export const published = (type: string) => cached(`c:${type}`, () => db.select().from(content)
  .where(and(eq(content.type, type), eq(content.status, "published"), or(isNull(content.publishAt), lte(content.publishAt, now()))))
  .orderBy(...(type === "post" ? [desc(content.publishAt), desc(content.id)] : [asc(content.sort), asc(content.id)])));
export const pickRefs = (items: Item[], ids?: number[]) => (ids ?? []).map((i) => items.find((x) => x.id === i)).filter((x): x is Item => !!x);
export const getPage = (slug: string) => cached(`p:${slug}`, async () => (await db.select().from(pages).where(eq(pages.slug, slug)))[0] ?? null);
export const allPages = () => cached("pages", () => db.select({ id: pages.id, slug: pages.slug, title: pages.title, published: pages.published, seo: pages.seo, updatedAt: pages.updatedAt }).from(pages));
export type Media = typeof media.$inferSelect;
export const mediaMap = () => cached("media", async () => new Map((await db.select().from(media)).map((m) => [m.id, m])));
export const redirectMap = () => cached("redirects", async () => new Map((await db.select().from(redirects)).map((r) => [r.fromPath, r])));
export const visibleGoogleReviews = async () => { const s = await getSettings(); return s.reviews.on ? cached("greviews", () => db.select().from(googleReviews).where(eq(googleReviews.visible, true))) : []; };

export const itemPath = (i: { type: string; slug: string; data?: any }) =>
  i.type === "service" ? `/${i.slug}/` : i.type === "project" ? `/our-work/${i.slug}/` : i.type === "post" ? i.data?.customPath || `/blog/${i.slug}/` : `/blog/${i.type}/${i.slug}/`;
export const siteUrl = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
/** Links to these lists disappear while the list is empty, so visitors never reach an empty page. */
export async function emptyPaths() {
  const s = new Set<string>();
  if (!(await published("project")).length) s.add("/our-work/");
  if (!(await published("post")).length) s.add("/blog/");
  return s;
}
