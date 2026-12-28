import "server-only";
import { cookies, headers } from "next/headers";
import { db, users, sessions, activity, eq, and, gte, lt, ne, now } from "@/db";
import { sha, token } from "./crypto";
import { clientIp } from "./request";
import { can } from "./perms";

const secure = () => (process.env.SITE_URL ?? "").startsWith("https://");
export const cookieName = () => (secure() ? "__Host-session" : "session");
const DAYS = 7, IDLE_HOURS = 12;
export type User = typeof users.$inferSelect;

export async function startSession(userId: number, mfaPending: boolean) {
  const raw = token(), h = await headers(), t = now();
  await db.delete(sessions).where(lt(sessions.expiresAt, t));
  await db.insert(sessions).values({ id: sha(raw), userId, mfaPending, csrf: token(24), ip: clientIp(h), agent: (h.get("user-agent") ?? "").slice(0, 250), createdAt: t, lastSeen: t, expiresAt: new Date(t.getTime() + (mfaPending ? 600_000 : DAYS * 864e5)) });
  (await cookies()).set(cookieName(), raw, { httpOnly: true, secure: secure(), sameSite: "lax", path: "/", maxAge: mfaPending ? 600 : DAYS * 86400 });
}
export async function currentSession(allowPending = false) {
  const raw = (await cookies()).get(cookieName())?.value;
  if (!raw) return null;
  const t = now();
  const [r] = await db.select({ s: sessions, u: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha(raw)), gte(sessions.expiresAt, t), gte(sessions.lastSeen, new Date(t.getTime() - IDLE_HOURS * 36e5)), eq(users.active, true)));
  if (!r || (r.s.mfaPending && !allowPending)) return null;
  if (t.getTime() - r.s.lastSeen.getTime() > 60_000) await db.update(sessions).set({ lastSeen: t }).where(eq(sessions.id, r.s.id));
  return { session: r.s, user: r.u };
}
export async function endSession() {
  const c = await cookies(), raw = c.get(cookieName())?.value;
  if (raw) await db.delete(sessions).where(eq(sessions.id, sha(raw)));
  c.set(cookieName(), "", { path: "/", maxAge: 0, httpOnly: true, secure: secure(), sameSite: "lax" });
}
export const endOtherSessions = (userId: number, keep = "") => db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, keep)));
export async function userCan(perm: string) { const s = await currentSession(); return !!s && can(s.user.role, perm); }
export const log = (userName: string, action: string, detail: string) => db.insert(activity).values({ userName, action, detail: detail.slice(0, 390), createdAt: now() });
