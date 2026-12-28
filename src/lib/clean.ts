import "server-only";
import sanitizeHtml from "sanitize-html";
import type { Field } from "./defs";
import { safeHref } from "./util";

export const cleanHtml = (html: string) => sanitizeHtml(html, {
  allowedTags: ["p", "h2", "h3", "h4", "ul", "ol", "li", "strong", "em", "u", "s", "a", "blockquote", "br", "hr", "code", "pre", "img"],
  allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt", "width", "height", "loading"] },
  allowedSchemes: ["http", "https", "mailto", "tel"], allowProtocolRelative: false,
  exclusiveFilter: (f) => f.tag === "img" && !/^\/media\/[\w.-]+$/.test(f.attribs.src ?? ""),
  transformTags: { a: (t, a) => ({ tagName: t, attribs: a.target === "_blank" ? { ...a, rel: "noopener" } : a }) },
});
/** Keeps only known fields, each in the right shape. */
export function cleanFields(fields: Field[], raw: any): Record<string, any> {
  const out: Record<string, any> = {};
  for (const f of fields) {
    const v = raw?.[f.name];
    if (v === undefined || v === null) continue;
    switch (f.kind) {
      case "rich": out[f.name] = cleanHtml(String(v)).slice(0, 200000); break;
      case "bool": out[f.name] = v === true; break;
      case "number": { const n = Number(v); if (v !== "" && Number.isFinite(n)) out[f.name] = Math.min(f.max ?? 1e9, Math.max(f.min ?? -1e9, n)); break; }
      case "image": out[f.name] = Number.isInteger(v) && v > 0 ? v : null; break;
      case "images": case "refs": out[f.name] = Array.isArray(v) ? [...new Set(v.filter((x) => Number.isInteger(x) && x > 0))].slice(0, 60) : []; break;
      case "list": out[f.name] = Array.isArray(v) ? v.slice(0, 80).map((x) => cleanFields(f.fields!, x)) : []; break;
      case "color": out[f.name] = /^#[0-9a-f]{6}$/i.test(v) ? v : ""; break;
      case "link": out[f.name] = safeHref(v); break;
      case "select": out[f.name] = f.options!.some(([k]) => k === v) ? v : f.options![0][0]; break;
      case "code": out[f.name] = String(v).slice(0, 50000); break;
      default: out[f.name] = String(v).slice(0, 5000);
    }
  }
  return out;
}
