import { db, stats, sql } from "@/db";
import { sha } from "@/lib/crypto";
import { allow, clientIp, sameOrigin } from "@/lib/request";
export async function POST(req: Request) {
  if (!sameOrigin(req) || /bot|crawl|spider|headlesschrome-audit/i.test(req.headers.get("user-agent") ?? "")) return new Response(null, { status: 204 });
  if (!(await allow(`ev:${clientIp(req.headers)}`, 120, 60))) return new Response(null, { status: 429 });
  const b = await req.json().catch(() => null);
  if (!b || !["view", "call", "button"].includes(b.kind) || typeof b.label !== "string") return new Response(null, { status: 400 });
  const label = b.label.slice(0, 200), day = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  await db.insert(stats).values({ key: sha(`${day}|${b.kind}|${label}`), day, kind: b.kind, label, total: 1 }).onDuplicateKeyUpdate({ set: { total: sql`${stats.total} + 1` } });
  return new Response(null, { status: 204 });
}
