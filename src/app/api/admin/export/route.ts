import { currentSession, log } from "@/lib/auth";
import { can } from "@/lib/perms";
import { exportEnquiries } from "@/lib/admin-api";
export async function GET(req: Request) {
  const s = await currentSession(); if (!s || !can(s.user.role, "enquiries.read")) return new Response("Not allowed", { status: 403 });
  const q = Object.fromEntries(new URL(req.url).searchParams) as any; if (q.assigned) q.assigned = Number(q.assigned) || 0;
  const csv = await exportEnquiries(q).catch(() => null); if (csv === null) return new Response("Bad filter", { status: 400 }); await log(s.user.name, "Exported enquiries", "CSV file");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="enquiries-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
