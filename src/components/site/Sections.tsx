import type { CSSProperties, ReactNode } from "react";
import { Phone, Plus, Star, Check } from "lucide-react";
import type { Section } from "@/lib/defs";
import { SECTIONS } from "@/lib/defs";
import { getSettings, itemPath, pickRefs, published, visibleGoogleReviews, allPages, getPage, type Item } from "@/lib/data";
import { excerpt, longDate, safeHref, telHref } from "@/lib/util";
import { hmac } from "@/lib/crypto";
import { onColor } from "@/lib/theme";
import { Drawing, Pipes } from "./Drawing";
import { EnquiryForm, MapOnClick, PauseButton, Services } from "./client";
import { Img } from "./Img";

const Words = ({ t }: { t: string }) => <>{t.split(/\s+/).map((w, i) => <span key={i}><span className="w"><span style={{ "--i": i } as CSSProperties}>{w}</span></span>{" "}</span>)}</>;
const H2 = ({ t, className }: { t?: string; className?: string }) => (t ? <h2 data-lines className={className}><Words t={t} /></h2> : null);
const Head = ({ p }: { p: any }) => (p.title || p.intro ? <header className="head"><H2 t={p.title} />{p.intro && <p>{p.intro}</p>}</header> : null);
export const Rich = ({ html }: { html?: string }) => (html ? <div className="rich" dangerouslySetInnerHTML={{ __html: html }} /> : null);
export const stamp = () => { const t = String(Date.now()); return `${t}.${hmac(`form:${t}`)}`; };
async function Buttons({ p }: { p: any }) {
  const { site } = await getSettings(), href = safeHref(p.buttonHref);
  if (!(p.buttonLabel && href) && !(p.phoneButton && site.phone)) return null;
  return <div className="btns">{p.buttonLabel && href && <a className="btn" href={href}>{p.buttonLabel}</a>}{p.phoneButton && site.phone && <a className="btn btn-line" href={telHref(site.phone)}><Phone size={18} aria-hidden />Call {site.phone}</a>}</div>;
}
const Visual = ({ i, sizes, id }: { i: Item; sizes: string; id: string }) => (i.data.image ? <Img id={i.data.image} sizes={sizes} /> : <Drawing focus={i.data.focus} id={id} />);
const Faqs = ({ items }: { items: Item[] }) => <div className="faq" data-stagger>{items.map((f) => <details key={f.id}><summary><span>{f.title}</span><Plus aria-hidden /></summary><Rich html={f.data.body} /></details>)}</div>;
const Steps = ({ items }: { items: any[] }) => <div className="steps"><span className="steps-line" aria-hidden><span data-fill /></span><ol>{items.map((s, i) => <li key={i}><span className="steps-n" aria-hidden>{i + 1}</span><div><h3>{s.title}</h3><p>{s.text}</p></div></li>)}</ol></div>;
const Posts = ({ items }: { items: Item[] }) => <ul className="posts" data-stagger>{items.map((p) => <li key={p.id}>{p.data.image && <a href={itemPath(p)} tabIndex={-1} aria-hidden="true" className="posts-pic"><Img id={p.data.image} sizes="(min-width:800px) 380px, 100vw" /></a>}<div><time dateTime={(p.publishAt ?? p.createdAt).toISOString()}>{longDate(p.publishAt ?? p.createdAt)}</time><h3><a href={itemPath(p)}>{p.title}</a></h3><p>{p.data.summary}</p></div></li>)}</ul>;
const Projects = ({ items }: { items: Item[] }) => <ul className="projects">{items.map((p, i) => <li key={p.id} className={i % 3 === 0 ? "wide" : ""}><a href={itemPath(p)}><div className="pic" data-wipe>{p.data.image ? <Img id={p.data.image} sizes="(min-width:900px) 60vw, 100vw" /> : <Drawing id={`pj${p.id}`} label={false} />}</div><h3>{p.title}</h3><p>{[p.data.location, p.data.completed].filter(Boolean).join(", ") || p.data.summary}</p></a></li>)}</ul>;
const Table = ({ rows }: { rows: any[] }) => <table className="prices"><caption>Prices</caption><thead><tr><th scope="col">Item</th><th scope="col">Price</th></tr></thead><tbody>{rows.map((r, i) => <tr key={i}><th scope="row">{r.label}{r.note && <small>{r.note}</small>}</th><td>{r.price}</td></tr>)}</tbody></table>;

type Ctx = { q?: string; preview?: boolean; preset?: string };
const TONE: Record<string, string> = { hero: "dark", banner: "dark", figures: "light", services: "tint", why: "dark", steps: "light", brands: "light", gallery: "tint", reviews: "light", faq: "light", cta: "hot", areas: "tint", contact: "light", team: "tint", split: "light" };

async function body(type: string, p: any, key: string, c: Ctx): Promise<ReactNode> {
  const { site } = await getSettings();
  switch (type) {
    case "hero": return <><Pipes />{p.photos?.length > 0 && <div className="hero-pics" style={{ "--n": p.photos.length } as CSSProperties}>{p.photos.map((id: number, i: number) => <div key={id} style={{ animationDelay: `${i * 6}s` }}><Img id={id} eager={i === 0} /></div>)}</div>}<div className="wrap hero-in"><h1><Words t={p.title || site.name} /></h1>{p.intro && <p className="hero-p">{p.intro}</p>}<Buttons p={p} /></div><PauseButton /></>;
    case "banner": return <>{p.image ? <div className="banner-pic"><Img id={p.image} eager /></div> : <Pipes className="pipes-small" />}<div className="wrap"><h1><Words t={p.title || ""} /></h1>{p.intro && <p>{p.intro}</p>}</div></>;
    case "figures": { const items = (p.items ?? []).filter((x: any) => x.value); if (!items.length) return null; return <div className="wrap"><dl className="figures">{items.map((x: any, i: number) => { const v = String(x.value).replace("{years}", String(new Date().getFullYear() - (site.founded || new Date().getFullYear()))), n = Number(v.replace(/,/g, "")); return <div key={i}><dt>{x.label}</dt><dd><span data-count={Number.isFinite(n) ? n : undefined}>{v}</span>{x.suffix}</dd></div>; })}</dl></div>; }
    case "services": { const s = await published("service"); return s.length ? <div className="wrap"><Head p={p} /><Services items={s.map((x) => ({ title: x.title, summary: x.data.summary ?? "", href: itemPath(x) }))} visuals={s.map((x, i) => <Visual key={x.id} i={x} id={`s${key}${i}`} sizes="(min-width:1000px) 640px, 100vw" />)} /></div> : null; }
    case "serviceList": { const s = await published("service"); return s.length ? <div className="wrap"><Head p={p} /><ul className="slist">{s.map((x, i) => <li key={x.id}><a href={itemPath(x)}><div className="pic" data-wipe><Visual i={x} id={`l${key}${i}`} sizes="(min-width:900px) 45vw, 100vw" /></div><div><h2>{x.title}</h2><p>{x.data.summary}</p><span className="link">About this service</span></div></a></li>)}</ul></div> : null; }
    case "why": return <div className={`wrap why ${p.photos?.length ? "why-pics" : ""}`}><div className="why-lead"><H2 t={p.title} className="huge" />{p.intro && <p>{p.intro}</p>}</div>{p.photos?.length > 0 && <div className="overlap">{p.photos.slice(0, 3).map((id: number) => <div key={id} data-wipe><div data-drift><Img id={id} sizes="(min-width:900px) 40vw, 80vw" /></div></div>)}</div>}<ul className="reasons" data-stagger>{(p.items ?? []).map((x: any, i: number) => <li key={i}><h3>{x.title}</h3><p>{x.text}</p></li>)}</ul></div>;
    case "steps": return p.items?.length ? <div className="wrap side"><Head p={p} /><Steps items={p.items} /></div> : null;
    case "brands": { const b = await published("brand"); return b.length ? <div className="wrap brands"><H2 t={p.title} className="small" /><ul data-stagger>{b.map((x) => <li key={x.id}>{(() => { const v = x.data.image ? <Img id={x.data.image} sizes="180px" alt={x.title} /> : x.title; return safeHref(x.data.href) ? <a href={safeHref(x.data.href)} rel="noopener">{v}</a> : v; })()}</li>)}</ul></div> : null; }
    case "gallery": { const s = await published("project"); return s.length ? <div data-gallery><div className="wrap gal-head"><Head p={p} /><Buttons p={p} /></div><div className="gal"><ul data-track tabIndex={0} aria-label="Projects, scroll sideways">{s.slice(0, 12).map((x) => <li key={x.id}><a href={itemPath(x)}><div className="pic">{x.data.image ? <Img id={x.data.image} sizes="(min-width:900px) 560px, 80vw" /> : <Drawing id={`g${x.id}`} label={false} />}</div><h3>{x.title}</h3><p>{x.data.location}</p></a></li>)}</ul></div></div> : null; }
    case "projectList": { const s = await published("project"); return s.length ? <div className="wrap"><Head p={p} /><Projects items={s} /></div> : null; }
    case "reviews": { const [t, g] = [await published("testimonial"), await visibleGoogleReviews()]; const all = [...t.map((x) => ({ who: x.title, text: x.data.quote, stars: x.data.rating, from: x.data.source, url: "" })), ...g.map((x) => ({ who: x.author, text: x.text, stars: x.rating, from: "Google", url: safeHref(x.url) }))].filter((x) => x.text); return all.length ? <div className="wrap"><Head p={p} /><ul className="reviews" data-stagger>{all.map((r, i) => <li key={i}><figure>{r.stars > 0 && <div role="img" aria-label={`${r.stars} out of 5 stars`} className="stars">{Array.from({ length: r.stars }, (_, n) => <Star key={n} size={18} fill="currentColor" aria-hidden />)}</div>}<blockquote>{r.text}</blockquote><figcaption>{r.who}{r.from && <>, {r.url ? <a href={r.url} rel="noopener">{r.from}</a> : r.from}</>}</figcaption></figure></li>)}</ul></div> : null; }
    case "faq": { const s = (await published("faq")).filter((x) => p.all || x.data.home); return s.length ? <div className="wrap side"><Head p={p} /><Faqs items={s} /></div> : null; }
    case "cta": return <div className="wrap cta"><H2 t={p.title} className="huge" /><div>{p.intro && <p>{p.intro}</p>}<Buttons p={p} /></div></div>;
    case "areas": return site.areas?.length ? <div className="wrap areas"><div><Head p={p} /><ul data-stagger>{site.areas.map((a: any, i: number) => <li key={i}>{a.name}{a.note && <small>{a.note}</small>}</li>)}</ul></div>{site.mapQuery && <MapOnClick query={site.mapQuery} name={site.legalName || site.name} />}</div> : null;
    case "contact": case "request": {
      const s = await getSettings();
      return <div className="wrap contact"><div><Head p={p} /><EnquiryForm kind={type} services={(await published("service")).map((x) => x.title)} windows={(site.windows ?? []).map((w: any) => w.text).filter(Boolean)} stamp={stamp()} turnstile={s.tracking.turnstileSite && s.tracking.secrets?.turnstileSecret ? s.tracking.turnstileSite : undefined} phone={site.phone ?? ""} preset={c.preset} /></div>
        <aside><h2 className="small">Contact details</h2><dl>{site.phone && <><dt>Phone</dt><dd><a href={telHref(site.phone)} className="big">{site.phone}</a></dd></>}{site.email && <><dt>Email</dt><dd><a href={`mailto:${site.email}`}>{site.email}</a></dd></>}{site.street && <><dt>Address</dt><dd>{site.street}<br />{site.city}, {site.region} {site.postcode}</dd></>}{site.hours?.length > 0 && <><dt>Hours</dt><dd>{site.hours.map((h: any, i: number) => <span key={i} className="hours"><span>{h.days}</span><span>{h.time}</span></span>)}</dd></>}</dl></aside></div>;
    }
    case "team": { const s = await published("team"); return s.length ? <div className="wrap"><Head p={p} /><ul className="team">{s.map((x) => <li key={x.id}>{x.data.image && <div className="pic" data-wipe><Img id={x.data.image} sizes="(min-width:900px) 420px, 100vw" /></div>}<h3>{x.title}</h3><p className="role">{x.data.role}</p><p>{x.data.summary}</p></li>)}</ul></div> : null; }
    case "posts": { const s = await published("post"); return s.length ? <div className="wrap"><Head p={p} /><Posts items={p.count ? s.slice(0, p.count) : s} /></div> : null; }
    case "text": return <div className="wrap narrow"><H2 t={p.title} /><Rich html={p.body} /></div>;
    case "split": return <div className={`wrap split ${p.flip ? "flip" : ""}`}><div><H2 t={p.title} /><Rich html={p.body} /><Buttons p={p} /></div><div className="pic" data-wipe>{p.image ? <div data-drift><Img id={p.image} sizes="(min-width:900px) 50vw, 100vw" /></div> : <Drawing focus={p.focus} id={`x${key}`} />}</div></div>;
    case "photo": return p.image ? <figure className="wide-photo"><div data-wipe><Img id={p.image} /></div>{p.caption && <figcaption className="wrap">{p.caption}</figcaption>}</figure> : null;
    case "search": return <SearchBox q={c.q} />;
  }
  return null;
}
async function SearchBox({ q = "" }: { q?: string }) {
  const term = q.trim().slice(0, 80), words = term.toLowerCase().split(/\s+/).filter((w) => w.length > 1), hits: { t: string; h: string; d: string; n: number }[] = [];
  if (words.length) {
    const score = (title: string, text: string) => words.every((w) => `${title} ${text}`.toLowerCase().includes(w)) ? 1 + words.filter((w) => title.toLowerCase().includes(w)).length * 5 : 0;
    for (const type of ["service", "project", "post", "faq"]) for (const i of await published(type)) { const text = excerpt(`${i.data.summary ?? ""} ${i.data.body ?? ""}`, 1e5), n = score(i.title, text); if (n) hits.push({ t: i.title, h: type === "faq" ? "/service/#questions" : itemPath(i), d: excerpt(i.data.summary || text), n }); }
    for (const x of await allPages()) if (x.published && !x.seo?.noindex) { const pg = await getPage(x.slug), text = excerpt((pg?.live ?? []).filter((s: any) => !s.hidden).map((s: any) => `${s.props.title ?? ""} ${s.props.intro ?? ""} ${s.props.body ?? ""}`).join(" "), 1e5), n = score(x.title, text); if (n) hits.push({ t: x.title, h: x.slug ? `/${x.slug}/` : "/", d: x.seo?.description || excerpt(text), n }); }
  }
  hits.sort((a, b) => b.n - a.n);
  return <div className="wrap narrow"><form role="search" action="/search/" className="search"><label htmlFor="q">What are you looking for?</label><div><input id="q" name="q" type="search" defaultValue={term} maxLength={80} /><button className="btn">Search</button></div></form>
    {term && <p role="status">{hits.length ? `${hits.length} ${hits.length === 1 ? "result" : "results"} for “${term}”` : `Nothing found for “${term}”. Try a shorter word, such as “repair” or “gas”.`}</p>}
    <ul className="results">{hits.slice(0, 30).map((r, i) => <li key={i}><h2><a href={r.h}>{r.t}</a></h2><p>{r.d}</p></li>)}</ul></div>;
}
const ANCHOR: Record<string, string> = { faq: "questions" };
export async function Sections({ list, ctx = {} }: { list: Section[]; ctx?: Ctx }) {
  const out: ReactNode[] = [];
  for (const [i, s] of list.entries()) {
    if (s.hidden || !SECTIONS[s.type]) continue;
    const inner = await body(s.type, s.props ?? {}, String(i), ctx); if (!inner) continue;
    const st = s.style ?? {}, tone = s.type === "hero" || s.type === "banner" ? st.tone || "dark" : st.tone || TONE[s.type] || "light";
    out.push(<section key={s.id} id={st.anchor || ANCHOR[s.type]} data-id={ctx.preview ? s.id : undefined} className={`sec sec-${s.type} t-${tone} sp-${st.space || "m"}`} style={st.bg ? { "--bg": st.bg, "--fg": onColor(st.bg) } as CSSProperties : undefined}>{inner}</section>);
  }
  return <>{out}</>;
}

export async function ServicePage({ i }: { i: Item }) {
  const d = i.data, [faq, svc, projects] = [pickRefs(await published("faq"), d.faqs), pickRefs(await published("service"), d.related).filter((x) => x.id !== i.id), (await published("project")).filter((p) => p.data.services?.includes(i.id))], some = (l: any[], k: string) => (l ?? []).filter((x) => x[k]);
  const ask = { buttonLabel: "Request service", buttonHref: `/request-service/?service=${encodeURIComponent(i.slug)}`, phoneButton: true };
  return <><section className="sec sec-banner t-dark sp-m">{d.image ? <div className="banner-pic"><Img id={d.image} eager /></div> : <Pipes className="pipes-small" />}<div className="wrap"><h1><Words t={i.title} /></h1><p>{d.summary}</p><Buttons p={ask} /></div></section>
    <section className="sec t-light sp-m"><div className="wrap split"><Rich html={d.body} /><div className="pic pic-tall" data-wipe><Drawing focus={d.focus} id="svcmain" /></div></div></section>
    {some(d.included, "text").length > 0 && <section className="sec t-tint sp-m"><div className="wrap side"><Head p={{ title: "What is included" }} /><ul className="ticks" data-stagger>{some(d.included, "text").map((x, n) => <li key={n}><Check aria-hidden />{x.text}</li>)}</ul></div></section>}
    {some(d.benefits, "title").length > 0 && <section className="sec t-dark sp-m"><div className="wrap why"><div className="why-lead"><H2 t="What you gain" className="huge" /></div><ul className="reasons" data-stagger>{some(d.benefits, "title").map((x, n) => <li key={n}><h3>{x.title}</h3><p>{x.text}</p></li>)}</ul></div></section>}
    {some(d.steps, "title").length > 0 && <section className="sec t-light sp-m"><div className="wrap side"><Head p={{ title: "What happens" }} /><Steps items={some(d.steps, "title")} /></div></section>}
    {some(d.prices, "label").length > 0 && <section className="sec t-tint sp-m"><div className="wrap narrow"><Table rows={some(d.prices, "label")} /></div></section>}
    {d.photos?.length > 0 && <section className="sec t-light sp-m"><div className="wrap photos">{d.photos.map((id: number) => <div key={id} data-wipe><Img id={id} sizes="(min-width:900px) 33vw, 100vw" /></div>)}</div></section>}
    {projects.length > 0 && <section className="sec t-light sp-m"><div className="wrap"><Head p={{ title: "Jobs like this" }} /><Projects items={projects.slice(0, 3)} /></div></section>}
    {faq.length > 0 && <section className="sec t-light sp-m" id="questions"><div className="wrap side"><Head p={{ title: "Common questions" }} /><Faqs items={faq} /></div></section>}
    {svc.length > 0 && <section className="sec t-tint sp-m"><div className="wrap"><Head p={{ title: "Related services" }} /><ul className="rel">{svc.map((x) => <li key={x.id}><a href={itemPath(x)}><h3>{x.title}</h3><p>{x.data.summary}</p></a></li>)}</ul></div></section>}
    <Sections list={[{ id: "end", type: "cta", props: { title: "Tell us what your heater needs", intro: "We will contact you to confirm a time.", ...ask } }]} /></>;
}
export async function ProjectPage({ i }: { i: Item }) {
  const d = i.data, svc = pickRefs(await published("service"), d.services);
  return <><section className="sec sec-banner t-dark sp-m">{d.image ? <div className="banner-pic"><Img id={d.image} eager /></div> : <Pipes className="pipes-small" />}<div className="wrap"><h1><Words t={i.title} /></h1><p>{[d.location, d.completed].filter(Boolean).join(", ")}</p></div></section>
    <section className="sec t-light sp-m"><div className="wrap narrow">{d.summary && <p className="lead">{d.summary}</p>}<Rich html={d.body} />{svc.length > 0 && <><h2 className="small">Services used</h2><ul className="tags">{svc.map((x) => <li key={x.id}><a href={itemPath(x)}>{x.title}</a></li>)}</ul></>}</div></section>
    {d.photos?.length > 0 && <section className="sec t-tint sp-m"><div className="wrap photos">{d.photos.map((id: number) => <div key={id} data-wipe><Img id={id} sizes="(min-width:900px) 33vw, 100vw" /></div>)}</div></section>}
    <Sections list={[{ id: "end", type: "cta", props: { title: "Planning something similar?", buttonLabel: "Request service", buttonHref: "/request-service/", phoneButton: true } }]} /></>;
}
export async function PostPage({ i }: { i: Item }) {
  const d = i.data, cats = pickRefs(await published("category"), d.categories), tags = pickRefs(await published("tag"), d.tags), more = (await published("post")).filter((x) => x.id !== i.id).slice(0, 3), date = i.publishAt ?? i.createdAt;
  return <><section className="sec sec-banner t-dark sp-m">{d.image ? <div className="banner-pic"><Img id={d.image} eager /></div> : <Pipes className="pipes-small" />}<div className="wrap"><h1><Words t={i.title} /></h1><p>{d.summary}</p></div></section>
    <section className="sec t-light sp-m"><article className="wrap narrow"><p className="meta"><time dateTime={date.toISOString()}>{longDate(date)}</time>{d.author && <span>By {d.author}</span>}{cats.map((c) => <a key={c.id} href={itemPath(c)}>{c.title}</a>)}</p><Rich html={d.body} />{tags.length > 0 && <ul className="tags" aria-label="Tags">{tags.map((c) => <li key={c.id}><a href={itemPath(c)}>{c.title}</a></li>)}</ul>}</article></section>
    {more.length > 0 && <section className="sec t-tint sp-m"><div className="wrap"><Head p={{ title: "More to read" }} /><Posts items={more} /></div></section>}
    <Sections list={[{ id: "end", type: "cta", props: { title: "Need help with your heater?", buttonLabel: "Request service", buttonHref: "/request-service/", phoneButton: true } }]} /></>;
}
export async function TermPage({ i }: { i: Item }) {
  const key = i.type === "tag" ? "tags" : "categories", s = (await published("post")).filter((p) => p.data[key]?.includes(i.id));
  return <><section className="sec sec-banner t-dark sp-m"><Pipes className="pipes-small" /><div className="wrap"><h1><Words t={i.title} /></h1><p>{i.data.summary}</p></div></section><section className="sec t-light sp-m"><div className="wrap">{s.length ? <Posts items={s} /> : <p>There are no posts here at the moment. <a href="/blog/">See all posts</a></p>}</div></section></>;
}
