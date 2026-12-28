import { NextResponse } from "next/server";
import { db, media, eq, now } from "@/db";
import { currentSession, log } from "@/lib/auth";
import { can } from "@/lib/perms";
import { same } from "@/lib/crypto";
import { clearCache } from "@/lib/cache";
import { removeImage, saveImage } from "@/lib/media";
import { sameOrigin } from "@/lib/request";
export const maxDuration = 120;
export async function POST(req: Request) {
  const no = (error: string, status = 400) => NextResponse.json({ error }, { status }), s = await currentSession();
  if (!sameOrigin(req) || !s || !same(req.headers.get("x-csrf") ?? "", s.session.csrf)) return no("Please sign in again.", 401); if (!can(s.user.role, "media.write")) return no("Your role does not allow this.", 403);
  if (Number(req.headers.get("content-length") ?? 0) > 16 * 1048576) return no("The image is larger than 15 MB.", 413);
  const f = await req.formData().catch(() => null), file = f?.get("file"), replace = Number(f?.get("replace") ?? 0); if (!(file instanceof File)) return no("Choose an image.");
  const buf = Buffer.from(await file.arrayBuffer()), name = file.name.replace(/[^\w .()-]/g, "_").slice(0, 180) || "image";
  let id = 0;
  try {
    if (replace) { const [m] = await db.select().from(media).where(eq(media.id, replace)); if (!m) return no("This image no longer exists.", 404); const r = await saveImage(m.id, m.version + 1, buf); await db.update(media).set({ ...r, version: m.version + 1, name, focalX: 50, focalY: 50 }).where(eq(media.id, m.id)); await removeImage(m.id, m.version, m.width); await log(s.user.name, "Replaced image", name); clearCache(); return NextResponse.json({ id: m.id }); }
    const [ins] = await db.insert(media).values({ name, folder: String(f?.get("folder") ?? "").trim().slice(0, 80), width: 1, height: 1, size: 0, createdAt: now() }); id = ins.insertId;
    const r = await saveImage(id, 1, buf); await db.update(media).set(r).where(eq(media.id, id)); await log(s.user.name, "Uploaded image", name); clearCache(); return NextResponse.json({ id });
  } catch (e: any) { if (id) await db.delete(media).where(eq(media.id, id)); return no(/image|crop|MB/.test(e?.message ?? "") ? e.message : "This image could not be read."); }
}
