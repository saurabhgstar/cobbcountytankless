import type { ReactNode } from "react";
import { headers } from "next/headers";
import { after } from "next/server";
import { Phone } from "lucide-react";
import { emptyPaths, getSettings } from "@/lib/data";
import { refreshReviewsIfDue } from "@/lib/reviews";
import { themeVars } from "@/lib/theme";
import { safeHref, telHref } from "@/lib/util";
import { Img } from "./Img";
import { Consent, CookieLink, Counter, Motion, Nav, PreviewListener } from "./client";

export async function Shell({ children, preview, withCode }: { children: ReactNode; preview?: boolean; withCode?: any }) {
  const s = await getSettings(), { site, header: h, footer: f, theme: t, tracking: k } = s, tel = telHref(site.phone ?? ""), skip = await emptyPaths();
  const keep = (l: any[] = []): any[] => l.filter((x) => x.label && safeHref(x.href) && !skip.has(x.href)).map((x) => ({ label: x.label, href: safeHref(x.href), children: keep(x.children) }));
  const menu = keep(h.menu), cta = h.buttonLabel && h.buttonHref ? { label: h.buttonLabel, href: safeHref(h.buttonHref) } : null;
  const code = withCode ?? (preview || s.code.safeMode || process.env.CUSTOM_CODE_SAFE_MODE === "1" ? null : s.code);
  const metas = [...String(code?.head ?? "").matchAll(/<meta\s[^>]*>/gi)].map((m) => Object.fromEntries([...m[0].matchAll(/(name|property|content)\s*=\s*"([^"]*)"/gi)].map((a) => [a[1].toLowerCase(), a[2]])));
  const js = code && (code.head || code.body || code.footer) ? { head: String(code.head ?? "").replace(/<meta\s[^>]*>/gi, ""), body: code.body ?? "", footer: code.footer ?? "" } : null;
  if (!preview) after(() => refreshReviewsIfDue());
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return <div className="site" style={themeVars(t) as any} data-motion={t.motion ? "on" : "off"}>
    {metas.map((m, i) => <meta key={i} {...m} />)}{code?.css && <style nonce={nonce} dangerouslySetInnerHTML={{ __html: String(code.css).replace(/<\/?style/gi, "") }} />}
    <a className="skip" href="#main">Skip to the main content</a>
    {h.announceOn && h.announceText && <div className="announce">{safeHref(h.announceHref) ? <a href={safeHref(h.announceHref)}>{h.announceText}</a> : h.announceText}</div>}
    <header className="top"><a href="/" className="logo" aria-label={`${site.name}, home`}>{h.logoLight ? <Img id={h.logoLight} sizes="240px" eager alt="" /> : <><svg viewBox="0 0 40 40" aria-hidden><path d="M3 31H17A14 14 0 0 0 31 17V3" fill="none" stroke="url(#lg)" strokeWidth="8" /><defs><linearGradient id="lg" x1="3" y1="31" x2="31" y2="3" gradientUnits="userSpaceOnUse"><stop stopColor="#5fb0ea" /><stop offset="1" stopColor="#ee4a37" /></linearGradient></defs></svg><span>{site.name}</span></>}</a>
      <Nav menu={menu} cta={cta} phone={site.phone ?? ""} tel={tel} />
      <div className="top-end">{site.phone && <a href={tel} className="top-tel"><Phone size={18} aria-hidden />{site.phone}</a>}{cta && <a className="btn" href={cta.href}>{cta.label}</a>}</div></header>
    <main id="main" tabIndex={-1}>{children}</main>
    <footer className="foot"><div className="wrap foot-grid"><div className="foot-lead"><p className="foot-name">{h.logoLight ? <Img id={h.logoLight} sizes="240px" alt={site.name} /> : site.name}</p><p>{f.text}</p>{site.license && <p>License {site.license}</p>}</div>
      {(f.columns ?? []).map((c: any, i: number) => <nav key={i} aria-label={c.title}><h2>{c.title}</h2><ul>{keep(c.links).map((l, j) => <li key={j}><a href={l.href}>{l.label}</a></li>)}</ul></nav>)}
      <div><h2>Contact</h2><address>{site.phone && <a href={tel}>{site.phone}</a>}{site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}<span>{site.street}<br />{[site.city, site.region].filter(Boolean).join(", ")} {site.postcode}</span></address>{keep(site.social).length > 0 && <ul className="foot-social">{keep(site.social).map((l, i) => <li key={i}><a href={l.href} rel="noopener">{l.label}</a></li>)}</ul>}</div></div>
      <div className="wrap foot-end"><span>© {new Date().getFullYear()} {site.legalName || site.name}</span><ul>{keep(f.legal).map((l, i) => <li key={i}><a href={l.href}>{l.label}</a></li>)}<li><CookieLink /></li></ul></div></footer>
    <div className="bar">{site.phone && <a href={tel}><Phone size={18} aria-hidden />Call now</a>}{cta && <a href={cta.href} className="bar-main">{cta.label}</a>}</div>
    <Motion on={!!t.motion} />{preview ? <PreviewListener /> : <><Counter /><Consent t={{ ga: k.ga, gtm: k.gtm, pixel: k.pixel, title: k.bannerTitle || "Cookies", text: k.bannerText || "", code: js, needConsent: s.code.needConsent !== false }} /></>}
    {preview && withCode && js && <Consent t={{ title: "", text: "", code: js, needConsent: false }} />}
  </div>;
}
