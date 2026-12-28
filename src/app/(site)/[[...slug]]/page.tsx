import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { after } from "next/server";
import { db, redirects, eq, sql } from "@/db";
import { resolve } from "@/lib/resolve";
import { getSettings, itemPath, published, pickRefs, siteUrl } from "@/lib/data";
import { mediaUrl } from "@/components/site/Img";
import { PostPage, ProjectPage, Sections, ServicePage, TermPage } from "@/components/site/Sections";
import { excerpt } from "@/lib/util";

type P = { params: Promise<{ slug?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const parts = async (p: P["params"]) => ((await p).slug ?? []).map((s) => { try { return decodeURIComponent(s); } catch { return s; } });

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const f = await resolve(await parts(params)), { seo: d, site } = await getSettings();
  if (!f || f.kind === "redirect") return { title: "Page not found", robots: { index: false } };
  const seo = (f.kind === "page" ? f.page.seo : f.item.seo) ?? {}, name = f.kind === "page" ? f.page.title : f.item.title;
  const title = seo.title || name, full = d.suffix && !title.includes(d.suffix) ? `${title} | ${d.suffix}` : title;
  const description = seo.description || (f.kind === "item" ? f.item.data.summary || excerpt(f.item.data.body ?? "") : "") || d.description || undefined;
  const path = f.kind === "page" ? (f.page.slug ? `/${f.page.slug}/` : "/") : itemPath(f.item), url = seo.canonical || siteUrl() + path, img = await mediaUrl(seo.image || (f.kind === "item" ? f.item.data.image : null) || d.image);
  return { title: full, description, alternates: { canonical: url }, robots: seo.noindex || !site.indexing ? { index: false, follow: false } : undefined,
    openGraph: { title, description, url, siteName: site.name, type: f.kind === "item" && f.item.type === "post" ? "article" : "website", locale: "en_US", images: img ? [siteUrl() + img] : undefined }, twitter: { card: img ? "summary_large_image" : "summary" } };
}
const Ld = ({ data }: { data: any }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;

export default async function Page({ params, searchParams }: P) {
  const f = await resolve(await parts(params));
  if (!f) notFound();
  if (f.kind === "redirect") { if (f.id) after(() => db.update(redirects).set({ hits: sql`${redirects.hits} + 1` }).where(eq(redirects.id, f.id!))); if (f.permanent) permanentRedirect(f.to); redirect(f.to); }
  const q = await searchParams, { site } = await getSettings(), base = siteUrl(), biz = { "@id": `${base}/#business` };
  const crumbs = (list: [string, string][]) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ...list].map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: base + p })) });
  if (f.kind === "page") {
    const services = await published("service"), pre = typeof q.service === "string" ? services.find((s) => s.slug === q.service)?.title : undefined;
    return <>{!f.page.slug && <Ld data={{ "@context": "https://schema.org", "@type": "Plumber", "@id": `${base}/#business`, name: site.name, legalName: site.legalName || undefined, url: `${base}/`, telephone: site.phone, email: site.email, foundingDate: site.founded ? String(site.founded) : undefined, address: { "@type": "PostalAddress", streetAddress: site.street, addressLocality: site.city, addressRegion: site.region, postalCode: site.postcode, addressCountry: "US" }, areaServed: (site.areas ?? []).map((a: any) => a.name), sameAs: (site.social ?? []).map((s: any) => s.href) }} />}
      {f.page.slug && <Ld data={crumbs([[f.page.title, `/${f.page.slug}/`]])} />}<Sections list={f.page.live} ctx={{ q: typeof q.q === "string" ? q.q : "", preset: pre }} /></>;
  }
  const i = f.item, url = base + itemPath(i);
  if (i.type === "service") { const faqs = pickRefs(await published("faq"), i.data.faqs); return <><Ld data={{ "@context": "https://schema.org", "@type": "Service", name: i.title, description: i.data.summary, url, provider: biz, areaServed: (site.areas ?? []).map((a: any) => a.name) }} />{faqs.length > 0 && <Ld data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((x) => ({ "@type": "Question", name: x.title, acceptedAnswer: { "@type": "Answer", text: excerpt(x.data.body ?? "", 5000) } })) }} />}<Ld data={crumbs([["Services", "/service/"], [i.title, itemPath(i)]])} /><ServicePage i={i} /></>; }
  if (i.type === "project") return <><Ld data={crumbs([["Our work", "/our-work/"], [i.title, itemPath(i)]])} /><ProjectPage i={i} /></>;
  if (i.type === "post") { const img = await mediaUrl(i.data.image); return <><Ld data={{ "@context": "https://schema.org", "@type": "BlogPosting", headline: i.title, description: i.data.summary, datePublished: (i.publishAt ?? i.createdAt).toISOString(), dateModified: i.updatedAt.toISOString(), url, image: img ? base + img : undefined, author: { "@type": "Organization", name: i.data.author || site.name }, publisher: biz }} /><Ld data={crumbs([["Blog", "/blog/"], [i.title, itemPath(i)]])} /><PostPage i={i} /></>; }
  return <TermPage i={i} />;
}
