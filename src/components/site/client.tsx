"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Pause, Phone, Play, X, ChevronDown, MapPin } from "lucide-react";

export function PauseButton() {
  const [off, set] = useState(false);
  useEffect(() => { const v = sessionStorage.getItem("paused") === "1"; set(v); document.documentElement.toggleAttribute("data-paused", v); }, []);
  const flip = () => { const v = !off; set(v); document.documentElement.toggleAttribute("data-paused", v); sessionStorage.setItem("paused", v ? "1" : "0"); };
  return <button type="button" className="pause" onClick={flip}>{off ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}{off ? "Play animation" : "Pause animation"}</button>;
}
type Link = { label: string; href: string; children?: Link[] };
export function Nav({ menu, cta, phone, tel }: { menu: Link[]; cta: Link | null; phone: string; tel: string }) {
  const path = usePathname(), ref = useRef<HTMLDialogElement>(null), [open, setOpen] = useState<number | null>(null);
  useEffect(() => { ref.current?.close(); setOpen(null); }, [path]);
  const cur = (h: string) => (h !== "/" && path.startsWith(h) ? "page" : undefined);
  return <>
    <nav aria-label="Main" className="nav-wide" onKeyDown={(e) => e.key === "Escape" && setOpen(null)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(null)}><ul>{menu.map((m, i) => <li key={i} onMouseLeave={() => m.children?.length && setOpen(null)} onMouseEnter={() => m.children?.length && setOpen(i)}>
      <a href={m.href} aria-current={cur(m.href)}>{m.label}</a>
      {!!m.children?.length && <><button type="button" aria-label={`Show links under ${m.label}`} aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}><ChevronDown size={16} aria-hidden /></button>{open === i && <ul className="drop">{m.children.map((c, j) => <li key={j}><a href={c.href}>{c.label}</a></li>)}</ul>}</>}
    </li>)}</ul></nav>
    <button type="button" className="nav-open" onClick={() => ref.current?.showModal()}><Menu aria-hidden /><span>Menu</span></button>
    <dialog ref={ref} className="nav-panel" aria-label="Menu"><button type="button" className="nav-close" onClick={() => ref.current?.close()}><X aria-hidden /> Close</button>
      <ul>{menu.map((m, i) => <li key={i}><a href={m.href} aria-current={cur(m.href)} onClick={() => ref.current?.close()}>{m.label}</a>{!!m.children?.length && <ul>{m.children.map((c, j) => <li key={j}><a href={c.href} onClick={() => ref.current?.close()}>{c.label}</a></li>)}</ul>}</li>)}</ul>
      <div className="nav-foot">{cta && <a className="btn" href={cta.href} onClick={() => ref.current?.close()}>{cta.label}</a>}{phone && <a className="btn btn-line" href={tel}><Phone size={18} aria-hidden />Call {phone}</a>}</div></dialog>
  </>;
}
export function Services({ items, visuals }: { items: { title: string; summary: string; href: string }[]; visuals: ReactNode[] }) {
  const [on, set] = useState(0);
  return <div className="svc"><ul className="svc-list" data-stagger>{items.map((s, i) => <li key={s.href} data-on={i === on || undefined} onMouseEnter={() => set(i)}>
    <h3><button type="button" aria-expanded={i === on} aria-controls={`svc-${i}`} onClick={() => set(i)} onFocus={() => set(i)}>{s.title}</button></h3>
    <div className="svc-more" id={`svc-${i}`} inert={i !== on}><div><p>{s.summary}</p><a href={s.href} className="link">About {s.title.toLowerCase()}</a></div></div>
  </li>)}</ul><div className="svc-view" aria-live="off">{visuals.map((v, i) => <div key={i} className="svc-pic" data-on={i === on || undefined} aria-hidden={i !== on}>{v}</div>)}</div></div>;
}
export function MapOnClick({ query, name }: { query: string; name: string }) {
  const [on, set] = useState(false);
  return <div className="map">{on ? <iframe title={`Map showing ${name}`} src={`https://www.google.com/maps?q=${encodeURIComponent(query)}&z=10&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /> : <><button type="button" className="btn" onClick={() => set(true)}><MapPin size={18} aria-hidden />Show the map</button><p>The map comes from Google, which may set cookies.</p></>}</div>;
}
export function EnquiryForm({ kind, services, windows, stamp, turnstile, phone, preset }: { kind: "contact" | "request"; services: string[]; windows: string[]; stamp: string; turnstile?: string; phone: string; preset?: string }) {
  const [errors, setErrors] = useState<Record<string, string>>({}), [state, set] = useState<"idle" | "sending">("idle"), [names, setNames] = useState<string[]>([]);
  const router = useRouter(), form = useRef<HTMLFormElement>(null), path = usePathname(), req = kind === "request";
  useEffect(() => { if (turnstile && !document.getElementById("ts")) { const s = document.createElement("script"); s.id = "ts"; s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js"; s.async = true; document.head.append(s); } }, [turnstile]);
  const check = (f: FormData) => {
    const e: Record<string, string> = {}, v = (k: string) => String(f.get(k) ?? "").trim();
    if (v("name").length < 2) e.name = "Enter your name.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("email"))) e.email = "Enter an email address, for example name@example.com.";
    if (v("phone").replace(/\D/g, "").length < 10) e.phone = "Enter a phone number with the area code.";
    if (req && !v("service")) e.service = "Choose a service.";
    if (req && v("address").length < 5) e.address = "Enter the address where you need the work.";
    if (!req && v("message").length < 5) e.message = "Tell us what you need.";
    const files = f.getAll("photos").filter((x): x is File => x instanceof File && x.size > 0);
    if (files.length > 4) e.photos = "Choose up to 4 photos."; else if (files.some((x) => x.size > 10 * 1048576)) e.photos = "Each photo must be smaller than 10 MB.";
    return e;
  };
  const show = (e: Record<string, string>) => { setErrors(e); const k = Object.keys(e)[0]; if (k) requestAnimationFrame(() => (form.current?.querySelector<HTMLElement>(k === "form" ? "[role=alert]" : `[name="${k}"]`))?.focus()); };
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault(); const f = new FormData(ev.currentTarget), e = check(f); show(e); if (Object.keys(e).length) return;
    set("sending");
    try { const r = await fetch("/api/enquiry/", { method: "POST", body: f, headers: { Accept: "application/json" } }), j = await r.json(); if (r.ok) return router.push("/thank-you/"); show(j.errors ?? { form: "Your message was not sent. Please try again or call us." }); (window as any).turnstile?.reset?.(); }
    catch { show({ form: `Your message was not sent. Check your connection and try again${phone ? `, or call ${phone}` : ""}.` }); }
    set("idle");
  }
  const F = (name: string, label: string, el: (p: any) => ReactNode, hint?: string) => <div className="field" data-bad={errors[name] ? "" : undefined}><label htmlFor={`${kind}-${name}`}>{label}</label>{hint && <small id={`${kind}-${name}-h`}>{hint}</small>}{el({ id: `${kind}-${name}`, name, "aria-invalid": !!errors[name] || undefined, "aria-describedby": [hint && `${kind}-${name}-h`, errors[name] && `${kind}-${name}-e`].filter(Boolean).join(" ") || undefined })}{errors[name] && <span className="err" id={`${kind}-${name}-e`}>{errors[name]}</span>}</div>;
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  return <form ref={form} className="form" action="/api/enquiry/" method="post" encType="multipart/form-data" onSubmit={submit} noValidate>
    <input type="hidden" name="kind" value={kind} /><input type="hidden" name="stamp" value={stamp} /><input type="hidden" name="source" value={path} />
    <div className="trap" aria-hidden="true"><label>Leave this empty<input name="company_site" tabIndex={-1} autoComplete="off" /></label></div>
    {errors.form && <p role="alert" tabIndex={-1} className="form-err">{errors.form}</p>}
    {F("name", "Your name", (p) => <input {...p} autoComplete="name" required maxLength={120} />)}
    <div className="two">{F("phone", "Phone", (p) => <input {...p} type="tel" autoComplete="tel" required maxLength={40} />)}{F("email", "Email", (p) => <input {...p} type="email" autoComplete="email" required maxLength={190} />)}</div>
    {req && <>{F("service", "What do you need?", (p) => <select {...p} defaultValue={preset ?? ""} required><option value="">Choose a service</option>{services.map((s) => <option key={s}>{s}</option>)}<option>Something else</option></select>)}
      {F("address", "Address where you need the work", (p) => <input {...p} autoComplete="street-address" required maxLength={300} />)}
      <div className="two">{F("date", "Preferred date (optional)", (p) => <input {...p} type="date" min={today} suppressHydrationWarning />)}{F("window", "Time of day (optional)", (p) => <select {...p} defaultValue=""><option value="">No preference</option>{windows.map((s) => <option key={s}>{s}</option>)}</select>)}</div></>}
    {F("message", req ? "Anything else we should know? (optional)" : "How can we help?", (p) => <textarea {...p} rows={5} maxLength={4000} required={!req} />, req ? "The brand, an error code or when the problem started all help." : undefined)}
    {req && F("photos", "Photos (optional)", (p) => <input {...p} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => setNames([...(e.target.files ?? [])].map((x) => x.name))} />, "Up to 4 photos: the heater, its label or the error code.")}
    {names.length > 0 && <p className="files">{names.length === 1 ? "1 photo" : `${names.length} photos`} ready to send</p>}
    {turnstile && <div className="cf-turnstile" data-sitekey={turnstile} />}
    <button className="btn" disabled={state === "sending"}>{state === "sending" ? "Sending…" : req ? "Send request" : "Send message"}</button>
    <p className="fine">This does not book a visit. We will contact you to confirm a time. <a href="/privacy/">How we use your details</a></p>
  </form>;
}
/** Counts page views and button use as daily totals. No cookie and no visitor ID. */
export function Counter() {
  const path = usePathname();
  useEffect(() => { send("view", path); }, [path]);
  useEffect(() => { const f = (e: MouseEvent) => { const a = (e.target as Element).closest?.("a"); if (!a) return; const h = a.getAttribute("href") ?? ""; if (h.startsWith("tel:")) send("call", location.pathname); else if (a.classList.contains("btn")) send("button", a.textContent?.trim().slice(0, 80) || h); }; addEventListener("click", f); return () => removeEventListener("click", f); }, []);
  return null;
}
const send = (kind: string, label: string) => { try { navigator.sendBeacon("/api/event/", new Blob([JSON.stringify({ kind, label })], { type: "application/json" })); } catch {} };

type Track = { ga?: string; gtm?: string; pixel?: string; title: string; text: string; code?: { head: string; body: string; footer: string } | null; needConsent: boolean };
let ran = false;
export function Consent({ t }: { t: Track }) {
  const [open, setOpen] = useState(false), [choose, setChoose] = useState(false), [c, setC] = useState({ analytics: false, marketing: false }), ref = useRef<HTMLDivElement>(null);
  const uses = !!(t.ga || t.gtm || t.pixel || (t.code && t.needConsent));
  useEffect(() => {
    if (t.code && !t.needConsent) runCode(t.code);
    let saved: any = null; try { saved = JSON.parse(localStorage.getItem("consent") ?? "null"); } catch {}
    if (saved) { setC(saved); apply(saved); } else if (uses) setOpen(true);
    const f = () => { setOpen(true); setChoose(true); requestAnimationFrame(() => ref.current?.focus()); }; addEventListener("cookie-settings", f); return () => removeEventListener("cookie-settings", f);
  }, []);
  function apply(v: typeof c) {
    if (ran || !(v.analytics || v.marketing)) return; ran = true; const w = window as any;
    const add = (src: string) => { const s = document.createElement("script"); s.async = true; s.src = src; document.head.append(s); };
    if (v.analytics && t.ga) { w.dataLayer = w.dataLayer || []; w.gtag = function () { w.dataLayer.push(arguments); }; w.gtag("js", new Date()); w.gtag("config", t.ga); add(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(t.ga)}`); }
    if (v.marketing && t.gtm) { w.dataLayer = w.dataLayer || []; w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" }); add(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(t.gtm)}`); }
    if (v.marketing && t.pixel) { const n: any = (w.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }); w._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = []; w.fbq("init", t.pixel); w.fbq("track", "PageView"); add("https://connect.facebook.net/en_US/fbevents.js"); }
    if (v.marketing && t.code && t.needConsent) runCode(t.code);
  }
  function save(v: typeof c) { let old: any = null; try { old = JSON.parse(localStorage.getItem("consent") ?? "null"); localStorage.setItem("consent", JSON.stringify(v)); } catch {} setC(v); setOpen(false); if (ran && old && ((old.analytics && !v.analytics) || (old.marketing && !v.marketing))) return location.reload(); apply(v); }
  if (!open) return null;
  return <div ref={ref} tabIndex={-1} role="region" aria-label="Cookie choices" className="consent"><h2>{t.title}</h2><p>{uses ? t.text : "This website is not using any optional cookies at the moment."}</p>
    {uses && choose && <div className="consent-list"><label><input type="checkbox" checked disabled /> Needed to run the website</label><label><input type="checkbox" checked={c.analytics} onChange={(e) => setC({ ...c, analytics: e.target.checked })} /> Website statistics</label><label><input type="checkbox" checked={c.marketing} onChange={(e) => setC({ ...c, marketing: e.target.checked })} /> Advertising and other tools</label></div>}
    <div className="consent-btns">{uses ? <><button type="button" className="btn" onClick={() => save({ analytics: true, marketing: true })}>Accept all</button><button type="button" className="btn" onClick={() => save({ analytics: false, marketing: false })}>Reject all</button>{choose ? <button type="button" className="btn btn-line" onClick={() => save(c)}>Save my choice</button> : <button type="button" className="btn btn-line" onClick={() => setChoose(true)}>Choose</button>}</> : <button type="button" className="btn" onClick={() => setOpen(false)}>Close</button>}</div></div>;
}
function runCode(c: { head: string; body: string; footer: string }) {
  const put = (html: string, to: Element, first?: boolean) => { if (!html?.trim()) return; const r = document.createRange(); r.selectNode(document.body); const f = r.createContextualFragment(html); first ? to.prepend(f) : to.append(f); };
  try { put(c.head, document.head); put(c.body, document.body, true); put(c.footer, document.body); } catch (e) { console.warn("Custom code could not run", e); }
}
export const CookieLink = () => <button type="button" onClick={() => dispatchEvent(new Event("cookie-settings"))}>Cookie settings</button>;

/** All scroll motion. Content is visible first; it is only hidden just before it animates in. */
export function Motion({ on }: { on: boolean }) {
  const path = usePathname();
  useEffect(() => {
    if (!on) return; let stop = () => {}, dead = false;
    const start = async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]); if (dead) return;
      gsap.registerPlugin(ScrollTrigger); const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, wide = matchMedia("(min-width: 1000px)").matches;
      const ctx = gsap.context(() => {
        const each = (q: string, f: (e: HTMLElement) => void) => document.querySelectorAll<HTMLElement>(`main ${q}`).forEach(f);
        const below = (e: Element) => e.getBoundingClientRect().top > innerHeight * 0.92, at = (e: Element, start = "top 88%") => ({ trigger: e, start, once: true });
        if (!calm && wide) each("[data-gallery]", (e) => { const t = e.querySelector<HTMLElement>("[data-track]")!, far = () => t.scrollWidth - t.parentElement!.clientWidth; if (far() < 80) return; t.parentElement!.style.overflow = "hidden"; gsap.to(t, { x: () => -far(), ease: "none", scrollTrigger: { trigger: e, start: "center center", end: () => `+=${far()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true } }); });
        each("[data-lines]", (e) => { if (!below(e)) return; if (calm) return void gsap.from(e, { opacity: 0, duration: 0.6, scrollTrigger: at(e) }); const w = [...e.querySelectorAll<HTMLElement>(".w>span")], tops = [...new Set(w.map((x) => x.parentElement!.offsetTop))]; gsap.from(w, { yPercent: 115, duration: 0.8, ease: "power3.out", delay: (i) => tops.indexOf(w[i].parentElement!.offsetTop) * 0.12, scrollTrigger: at(e) }); });
        each("[data-stagger]", (e) => { if (!below(e)) return; gsap.from([...e.children], { opacity: 0, ...(calm ? {} : { x: -28 }), duration: 0.6, stagger: 0.09, ease: "power2.out", clearProps: "transform,opacity", scrollTrigger: at(e) }); });
        each("[data-wipe]", (e) => { if (!below(e)) return; gsap.from(e, calm ? { opacity: 0, duration: 0.7, scrollTrigger: at(e) } : { clipPath: "inset(0 100% 0 0)", duration: 1.1, ease: "power3.inOut", clearProps: "clipPath", scrollTrigger: at(e, "top 80%") }); });
        each("[data-count]", (e) => { const v = Number(e.dataset.count); if (calm || !below(e) || !Number.isFinite(v)) return; const o = { n: v > 1000 && v < 2100 ? v - 60 : 0 }, plain = v > 1000 && v < 2100; gsap.to(o, { n: v, duration: 1.5, ease: "power2.out", scrollTrigger: at(e), onUpdate: () => { e.textContent = plain ? String(Math.round(o.n)) : Math.round(o.n).toLocaleString("en-US"); } }); });
        if (!calm) { each("[data-drift]", (e) => { gsap.fromTo(e, { yPercent: -5 }, { yPercent: 5, ease: "none", scrollTrigger: { trigger: e.parentElement, scrub: 0.5 } }); }); each("[data-fill]", (e) => { gsap.fromTo(e, { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: e.parentElement, start: "top 70%", end: "bottom 60%", scrub: 0.4 } }); }); }
      });
      document.fonts?.ready.then(() => !dead && ScrollTrigger.refresh()); stop = () => ctx.revert();
    };
    const id = "requestIdleCallback" in window ? requestIdleCallback(() => start(), { timeout: 1200 }) : setTimeout(start, 300);
    return () => { dead = true; if ("cancelIdleCallback" in window) cancelIdleCallback(id as number); stop(); };
  }, [path, on]);
  return null;
}
/** Lets the theme editor show colors and sizes before they are saved. */
export function PreviewListener() {
  useEffect(() => { const f = (e: MessageEvent) => { if (e.origin !== location.origin || e.data?.type !== "theme") return; for (const [k, v] of Object.entries(e.data.vars)) document.querySelector<HTMLElement>(".site")!.style.setProperty(k, String(v)); }; addEventListener("message", f); parent.postMessage({ type: "preview-ready" }, location.origin); return () => removeEventListener("message", f); }, []);
  return null;
}
