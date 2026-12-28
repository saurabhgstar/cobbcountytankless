export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
export const telHref = (p: string) => { const d = p.replace(/\D/g, ""); return `tel:+${d.length === 10 ? "1" + d : d}`; };
/** Only same-site paths, web links, phone and email links are allowed. */
export function safeHref(h: unknown): string {
  const s = String(h ?? "").trim();
  if (/^\/(?![\/\\])/.test(s) || s.startsWith("#")) return s;
  return /^(https?:\/\/|tel:|mailto:)/i.test(s) ? s : "";
}
export const excerpt = (html: string, n = 155) => { const t = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, "") + "…"; };
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const longDate = (d: Date | string) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York" });
