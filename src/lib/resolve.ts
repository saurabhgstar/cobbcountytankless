import "server-only";
import { getPage, itemPath, published, redirectMap, emptyPaths, type Item } from "./data";
export type Found = { kind: "page"; page: NonNullable<Awaited<ReturnType<typeof getPage>>> } | { kind: "item"; item: Item } | { kind: "redirect"; to: string; permanent: boolean; id?: number } | null;
/** Turns a web address into the right page, post, service, project or redirect. */
export async function resolve(parts: string[]): Promise<Found> {
  const path = parts.length ? `/${parts.join("/")}/` : "/", slug = parts.join("/");
  const page = await getPage(slug);
  if (page?.published && !(await emptyPaths()).has(path)) return { kind: "page", page };
  for (const type of ["service", "project", "post", "category", "tag"]) { const item = (await published(type)).find((i) => itemPath(i) === path); if (item) return { kind: "item", item }; }
  if (parts[0] === "blog" && parts.length === 2) { const p = (await published("post")).find((i) => i.slug === parts[1]); if (p) return { kind: "redirect", to: itemPath(p), permanent: true }; }
  const r = (await redirectMap()).get(path);
  if (r) return { kind: "redirect", to: r.toPath, permanent: r.permanent, id: r.id };
  if (page?.published) return { kind: "redirect", to: path === "/our-work/" ? "/service/" : "/", permanent: false };
  return null;
}
