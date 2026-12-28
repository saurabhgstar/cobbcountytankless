import type { Metadata } from "next";
import { currentSession } from "@/lib/auth";
import { permsOf } from "@/lib/perms";
import { getSettings } from "@/lib/data";
import { AdminApp } from "@/components/admin/App";
import { SignIn } from "@/components/admin/SignIn";
export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };
export default async function Admin({ params }: { params: Promise<{ path?: string[] }> }) {
  const path = (await params).path ?? [], s = await currentSession(true), name = (await getSettings()).site.name || "Website";
  if (path[0] === "reset") return <SignIn name={name} start="reset" />;
  if (!s || s.session.mfaPending) return <SignIn name={name} start={s ? "code" : "login"} />;
  const u = s.user; return <AdminApp siteName={name} me={{ id: u.id, name: u.name, username: u.username, email: u.email, role: u.role, perms: permsOf(u.role), csrf: s.session.csrf }} />;
}
