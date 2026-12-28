import "server-only";
import { db, sessions, users, and, eq, gte, now } from "@/db";
import { sha } from "./crypto";
export async function currentSessionFromRequest(req: { cookies: { get(n: string): { value: string } | undefined } }) {
  const raw = (req.cookies.get("__Host-session") ?? req.cookies.get("session"))?.value;
  if (!raw) return false;
  const t = now();
  const [r] = await db.select({ id: sessions.id }).from(sessions).innerJoin(users, eq(users.id, sessions.userId)).where(and(eq(sessions.id, sha(raw)), eq(sessions.mfaPending, false), gte(sessions.expiresAt, t), gte(sessions.lastSeen, new Date(t.getTime() - 12 * 36e5)), eq(users.active, true)));
  return !!r;
}
