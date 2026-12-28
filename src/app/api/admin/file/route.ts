import { readFile } from "node:fs/promises";
import { db, enquiryFiles, eq } from "@/db";
import { userCan } from "@/lib/auth";
import { storage } from "@/lib/media";
export async function GET(req: Request) {
  if (!(await userCan("enquiries.read"))) return new Response("Not allowed", { status: 403 });
  const [f] = await db.select().from(enquiryFiles).where(eq(enquiryFiles.id, Number(new URL(req.url).searchParams.get("id")) || 0)), b = f && await readFile(storage("private", "enquiries", f.stored)).catch(() => null);
  return b ? new Response(new Uint8Array(b), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" } }) : new Response("Not found", { status: 404 });
}
