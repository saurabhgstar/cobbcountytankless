import { allPages, emptyPaths, getSettings, itemPath, published, siteUrl } from "@/lib/data";
import { esc } from "@/lib/util";
export const dynamic = "force-dynamic";
export async function GET() {
  const { site } = await getSettings(), skip = await emptyPaths(), rows: [string, Date][] = [];
  if (site.indexing) {
    for (const p of await allPages()) { const u = p.slug ? `/${p.slug}/` : "/"; if (p.published && !p.seo?.noindex && !skip.has(u)) rows.push([u, p.updatedAt]); }
    for (const t of ["service", "project", "post", "category", "tag"]) for (const i of await published(t)) if (!i.seo?.noindex) rows.push([itemPath(i), i.updatedAt]);
  }
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${rows.map(([u, d]) => `<url><loc>${esc(siteUrl() + u)}</loc><lastmod>${d.toISOString()}</lastmod></url>`).join("")}</urlset>`, { headers: { "Content-Type": "application/xml" } });
}
