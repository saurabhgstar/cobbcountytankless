import "server-only";
import { db, rateLimits, sql, eq, lt, now } from "@/db";
/** Reads the address added by the nearest trusted proxy, so it cannot be faked by the visitor. */
export function clientIp(h: Headers) {
  const list = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const n = Math.max(1, Number(process.env.TRUSTED_PROXIES ?? 1));
  return (list[Math.max(0, list.length - n)] ?? "unknown").slice(0, 64);
}
/** True while the caller is under the limit. */
export async function allow(key: string, max: number, seconds: number) {
  const k = key.slice(0, 100), t = now(), reset = new Date(t.getTime() + seconds * 1000);
  await db.insert(rateLimits).values({ key: k, hits: 1, resetAt: reset }).onDuplicateKeyUpdate({
    set: { hits: sql`IF(${rateLimits.resetAt} < ${t}, 1, ${rateLimits.hits} + 1)`, resetAt: sql`IF(${rateLimits.resetAt} < ${t}, ${reset}, ${rateLimits.resetAt})` },
  });
  if (Math.random() < 0.01) await db.delete(rateLimits).where(lt(rateLimits.resetAt, t));
  const [row] = await db.select().from(rateLimits).where(eq(rateLimits.key, k));
  return (row?.hits ?? 1) <= max;
}
export function sameOrigin(req: Request) {
  const o = req.headers.get("origin");
  if (!o) return false;
  try { const h = new URL(o).host; return h === req.headers.get("host") || h === new URL(process.env.SITE_URL ?? "http://x").host; } catch { return false; }
}
