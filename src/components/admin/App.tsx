"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Activity, Award, ChartColumn, Code, CircleUser, ExternalLink, FileText, Hammer, HardDrive, House, Image as Pic, Inbox, LayoutTemplate, ListTree, LogOut, Mail, MailCheck, Menu, MessageCircleQuestion, MessageSquareQuote, Newspaper, Palette, PanelBottom, Search, Settings, Star, Tags, Users, UsersRound, Wrench, X } from "lucide-react";
import { ROLES } from "@/lib/perms";
import { CONTENT } from "@/lib/defs";
import { api, Asker, Icon, MeContext, setCsrf, Toaster, useMe, type Me } from "./kit";
import { Account, ActivityLog, Backups, EmailLog, Enquiries, Enquiry, Overview, People, Seo } from "./views";
import { ContentEdit, ContentList, MediaView, PageEdit, PagesList, SettingsView } from "./editors";

type N = [string, string, any, string];
const NAV: [string, N[]][] = [
  ["", [["", "Overview", House, "overview"], ["enquiries", "Enquiries", Inbox, "enquiries.read"]]],
  ["Content", [["pages", "Pages", LayoutTemplate, "content.read"], ["content/service", "Services", Wrench, "content.read"], ["content/project", "Projects", Hammer, "content.read"], ["content/post", "Blog posts", Newspaper, "content.read"], ["content/category", "Categories", ListTree, "content.read"], ["content/tag", "Tags", Tags, "content.read"], ["content/faq", "Questions", MessageCircleQuestion, "content.read"], ["content/team", "Team", UsersRound, "content.read"], ["content/brand", "Brands", Award, "content.read"], ["content/testimonial", "Testimonials", MessageSquareQuote, "content.read"], ["media", "Media", Pic, "media.read"]]],
  ["Design", [["settings/theme", "Theme", Palette, "design"], ["settings/header", "Header and menu", Menu, "design"], ["settings/footer", "Footer", PanelBottom, "design"]]],
  ["Setup", [["settings/site", "Site settings", Settings, "settings"], ["settings/email", "Email", Mail, "email"], ["email-log", "Email log", MailCheck, "email"], ["settings/reviews", "Google reviews", Star, "reviews"], ["seo", "SEO report and redirects", Search, "seo"], ["settings/seo", "SEO defaults", FileText, "seo"], ["settings/tracking", "Analytics and consent", ChartColumn, "tracking"], ["settings/code", "Custom code", Code, "code"], ["users", "Users", Users, "users"], ["activity", "Activity log", Activity, "log"], ["backups", "Backups", HardDrive, "settings"]]],
];
function Side({ path }: { path: string }) {
  const me = useMe(); const on = (h: string) => (h ? path === h || path.startsWith(h + "/") : path === "");
  return <nav aria-label="Dashboard" className="p-3 grid gap-4">{NAV.map(([g, items]) => { const l = items.filter((i) => me.perms.includes(i[3])); return l.length ? <div key={g}>{g && <p className="px-3 mb-1 text-sm font-semibold text-[#a9bfd6]">{g}</p>}<ul>{l.map(([h, t, I]) => <li key={h}><Link href={`/admin/${h}${h ? "/" : ""}`} aria-current={on(h) ? "page" : undefined} className="flex items-center gap-3 min-h-11 px-3 rounded-md text-white hover:bg-[#1c3d68] aria-[current]:bg-white aria-[current]:text-[#10294a] aria-[current]:font-semibold"><I size={18} aria-hidden />{t}</Link></li>)}</ul></div> : null; })}</nav>;
}
export function AdminApp({ me, siteName }: { me: Me; siteName: string }) {
  setCsrf(me.csrf);
  const path = usePathname().replace(/^\/admin\/?|\/$/g, ""), [a, b, c] = path.split("/"), [open, set] = useState(false), n = Number(b), can = (p: string) => me.perms.includes(p);
  useEffect(() => { set(false); scrollTo(0, 0); }, [path]);
  const view = () => {
    if (!a) return <Overview />; if (a === "account") return <Account />;
    if (a === "enquiries" && can("enquiries.read")) return n ? <Enquiry id={n} /> : <Enquiries />;
    if (a === "pages" && can("content.read")) return n ? <PageEdit key={n} id={n} /> : <PagesList />;
    if (a === "content" && CONTENT[b] && can("content.read")) return c ? <ContentEdit key={`${b}${c}`} type={b} id={Number(c) || undefined} /> : <ContentList key={b} type={b} />;
    if (a === "media") return <MediaView />; if (a === "settings") return <SettingsView key={b} k={b} />; if (a === "email-log" && can("email")) return <EmailLog />; if (a === "seo" && can("seo")) return <Seo />; if (a === "users" && can("users")) return <People />; if (a === "activity" && can("log")) return <ActivityLog />; if (a === "backups" && can("settings")) return <Backups />;
    return <p>This page does not exist, or your role does not include it. <Link className="underline" href="/admin/">Go to the overview</Link></p>;
  };
  return <MeContext value={me}><Toaster><Asker><div className="adm lg:grid lg:grid-cols-[250px_1fr]">
    <a href="#work" className="sr-only focus:not-sr-only">Skip to the main content</a>
    <aside className="hidden lg:block bg-[#10294a] h-dvh sticky top-0 overflow-y-auto"><p className="px-6 pt-5 pb-1 text-white font-bold">{siteName}</p><Side path={path} /></aside>
    {open && <div className="lg:hidden fixed inset-0 z-50 bg-[#10294a] overflow-y-auto"><div className="flex justify-between items-center text-white pl-6 pr-3 pt-3"><b>{siteName}</b><Icon label="Close menu" className="hover:bg-[#1c3d68]" onClick={() => set(false)}><X /></Icon></div><Side path={path} /></div>}
    <div className="min-w-0"><header className="sticky top-0 z-30 bg-white border-b border-[#d3dde6] flex items-center gap-1 px-3 sm:px-6 min-h-14"><Icon label="Open menu" className="lg:hidden" onClick={() => set(true)}><Menu /></Icon><a href="/" target="_blank" className="flex items-center gap-2 min-h-11 px-2 font-medium"><ExternalLink size={17} aria-hidden />View website</a><Link href="/admin/account/" className="ml-auto flex items-center gap-2 min-h-11 px-2 font-medium"><CircleUser size={19} aria-hidden /><span>{me.name}<span className="hidden sm:inline text-[#46586b] font-normal">, {ROLES[me.role as "admin"]?.label}</span></span></Link><Icon label="Sign out" onClick={async () => { await api("me.signout").catch(() => {}); location.assign("/admin/"); }}><LogOut size={18} /></Icon></header>
      <main id="work" className="p-4 sm:p-6 max-w-[1500px]">{view()}</main></div></div></Asker></Toaster></MeContext>;
}
