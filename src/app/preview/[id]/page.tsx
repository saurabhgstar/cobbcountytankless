import { notFound, redirect } from "next/navigation";
import { db, pages, content, eq } from "@/db";
import { currentSession } from "@/lib/auth";
import { can } from "@/lib/perms";
import { getSettings } from "@/lib/data";
import { Shell } from "@/components/site/Shell";
import { PostPage, ProjectPage, Sections, ServicePage, TermPage } from "@/components/site/Sections";
/** Shows drafts to signed-in staff only. */
export default async function Preview({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ code?: string }> }) {
  const s = await currentSession(); if (!s || !can(s.user.role, "content.read")) redirect("/admin/");
  const { id } = await params, n = Number(id.replace(/\D/g, "")), code = (await searchParams).code === "1" && can(s.user.role, "code") ? (await getSettings()).code : undefined;
  if (id.startsWith("c")) { const [i] = await db.select().from(content).where(eq(content.id, n)); if (!i) notFound(); const V = i.type === "service" ? ServicePage : i.type === "project" ? ProjectPage : i.type === "post" ? PostPage : TermPage; return <Shell preview><V i={i} /></Shell>; }
  const [p] = await db.select().from(pages).where(eq(pages.id, n)); if (!p) notFound();
  return <Shell preview withCode={code}><Sections list={p.draft} ctx={{ preview: true }} /></Shell>;
}
