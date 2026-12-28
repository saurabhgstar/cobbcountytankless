import { after, NextResponse } from "next/server";
import { ACTIONS, clearCache, forgot, login, Oops, READS, resetPassword, secondStep } from "@/lib/admin-api";
import { currentSession } from "@/lib/auth";
import { can } from "@/lib/perms";
import { same } from "@/lib/crypto";
import { sameOrigin } from "@/lib/request";
/** The only door to the dashboard's data. Every action's permission is checked here, on the server. */
export async function POST(req: Request) {
  const no = (error: string, status: number) => NextResponse.json({ error }, { status });
  if (!sameOrigin(req)) return no("This request did not come from the dashboard.", 403);
  try {
    if (Number(req.headers.get("content-length") ?? 0) > 3e6) return no("Too much data in one request.", 413);
    const b: any = await req.json().catch(() => null); if (!b || typeof b.action !== "string") return no("Bad request.", 400);
    if (b.action === "login") return NextResponse.json(await login(b.input));
    if (b.action === "forgot") { after(() => forgot(b.input).catch((e) => console.error("Password email failed:", e?.message))); return NextResponse.json({}); }
    if (b.action === "reset") return NextResponse.json(await resetPassword(b.input));
    if (b.action === "code") { const s = await currentSession(true); if (!s?.session.mfaPending) return no("Sign in again.", 401); return NextResponse.json(await secondStep(b.input, s)); }
    const s = await currentSession(); if (!s) return no("Please sign in again.", 401);
    if (!same(req.headers.get("x-csrf") ?? "", s.session.csrf)) return no("Reload the page and try again.", 403);
    const a = Object.hasOwn(ACTIONS, b.action) ? ACTIONS[b.action] : null; if (!a) return no("Unknown action.", 404);
    if (a.perm && !can(s.user.role, a.perm)) return no("Your role does not allow this.", 403);
    const v = a.in.safeParse(b.input ?? {}); if (!v.success) return no(v.error.issues[0]?.message ?? "Check what you entered.", 400);
    const out = await a.run(v.data, { user: s.user, sessionId: s.session.id }); if (!READS.test(b.action)) clearCache();
    return NextResponse.json(out ?? {}, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) { if (e instanceof Oops) return no(e.message, e.status); console.error("Dashboard action failed:", e); return no("Something went wrong on the server. Please try again.", 500); }
}
