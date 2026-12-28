import { mediaMap } from "@/lib/data";
import { sizesFor } from "@/lib/media";
export async function Img({ id, sizes = "100vw", eager, className, alt }: { id?: number | null; sizes?: string; eager?: boolean; className?: string; alt?: string }) {
  const m = id ? (await mediaMap()).get(id) : null;
  if (!m) return null;
  const set = (x: string) => sizesFor(m.width).map((w) => `/media/${m.id}-${m.version}-${w}.${x} ${w}w`).join(", "), all = sizesFor(m.width);
  return <picture><source type="image/avif" srcSet={set("avif")} sizes={sizes} /><img src={`/media/${m.id}-${m.version}-${all.find((w) => w >= 900) ?? all[all.length - 1]}.webp`} srcSet={set("webp")} sizes={sizes} width={m.width} height={m.height} alt={alt ?? m.alt} className={className} style={{ objectPosition: `${m.focalX}% ${m.focalY}%` }} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" /></picture>;
}
export async function mediaUrl(id?: number | null, min = 1200) {
  const m = id ? (await mediaMap()).get(id) : null; if (!m) return "";
  const all = sizesFor(m.width); return `/media/${m.id}-${m.version}-${all.find((w) => w >= min) ?? all[all.length - 1]}.webp`;
}
