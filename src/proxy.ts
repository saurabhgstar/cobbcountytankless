import { NextResponse, type NextRequest } from "next/server";
import { getSettings } from "@/lib/data";
import { currentSessionFromRequest } from "@/lib/session-check";
import { esc, telHref } from "@/lib/util";

export async function proxy(req: NextRequest) {
  const p = req.nextUrl.pathname, nonce = Buffer.from(crypto.randomUUID()).toString("base64"), dev = process.env.NODE_ENV === "development";
  const admin = p.startsWith("/admin") || p.startsWith("/preview");
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${admin ? "" : " https:"}`, "font-src 'self' data:", `connect-src 'self'${admin ? "" : " https:"}${dev ? " ws:" : ""}`,
    `frame-src 'self' https://www.google.com https://challenges.cloudflare.com${admin ? "" : " https://www.googletagmanager.com https://www.youtube-nocookie.com"}`,
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'", ...(process.env.SITE_URL?.startsWith("https://") ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  const secure = (r: NextResponse) => {
    r.headers.set("Content-Security-Policy", csp);
    r.headers.set("X-Content-Type-Options", "nosniff"); r.headers.set("X-Frame-Options", "SAMEORIGIN");
    r.headers.set("Referrer-Policy", "strict-origin-when-cross-origin"); r.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()"); r.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    if (process.env.SITE_URL?.startsWith("https://")) r.headers.set("Strict-Transport-Security", "max-age=31536000");
    return r;
  };
  let noindex = admin || p.startsWith("/api");
  if (!admin && !p.startsWith("/api") && !p.startsWith("/media")) {
    const { site } = await getSettings().catch(() => ({ site: {} as any }));
    noindex = !site.indexing;
    if (site.maintenance && !(await currentSessionFromRequest(req))) {
      const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(site.name)}</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;background:#10294a;color:#fff;font:18px/1.6 system-ui;padding:24px;text-align:center"><h1 style="font-size:2rem">${esc(site.name)}</h1><p style="max-width:34em">${esc(site.maintenanceText)}</p>${site.phone ? `<p><a style="color:#fff" href="${telHref(site.phone)}">Call ${esc(site.phone)}</a></p>` : ""}</body></html>`;
      return secure(new NextResponse(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "3600", "Cache-Control": "no-store" } }));
    }
  }
  const h = new Headers(req.headers);
  h.set("x-nonce", nonce); h.set("x-path", p); h.set("Content-Security-Policy", csp);
  const res = secure(NextResponse.next({ request: { headers: h } }));
  if (noindex) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  if (admin) res.headers.set("Cache-Control", "no-store");
  return res;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"] };
