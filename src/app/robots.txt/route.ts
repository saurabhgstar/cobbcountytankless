import { getSettings, siteUrl } from "@/lib/data";
export const dynamic = "force-dynamic";
export async function GET() { const { site, seo } = await getSettings(); return new Response(site.indexing ? `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /preview/\nDisallow: /api/\n${seo.robots ?? ""}\n\nSitemap: ${siteUrl()}/sitemap.xml\n` : "User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain" } }); }
