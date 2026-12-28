import "server-only";
import sharp from "sharp";
import path from "node:path";
import { mkdir, writeFile, readFile, rm } from "node:fs/promises";

export const storage = (...p: string[]) => path.join(/* turbopackIgnore: true */ process.env.STORAGE_DIR || path.join(process.cwd(), "storage"), ...p);
export const WIDTHS = [480, 960, 1600, 2400];
const MAX = 15 * 1024 * 1024;
sharp.cache(false); sharp.concurrency(1);

/** Opens an upload as a real photo. Anything else is refused, whatever its name says. */
async function open(buf: Buffer) {
  if (buf.length > MAX) throw new Error("The image is larger than 15 MB.");
  const m = await sharp(buf, { limitInputPixels: 60_000_000 }).metadata().catch(() => null);
  if (!m || !["jpeg", "png", "webp", "avif", "gif"].includes(m.format === "heif" && m.compression === "av1" ? "avif" : m.format ?? "")) throw new Error("Use a JPG, PNG, WebP or AVIF image.");
  return sharp(buf, { limitInputPixels: 60_000_000 }).rotate();
}
type Crop = { left: number; top: number; width: number; height: number };
/** Saves the image in several sizes and two modern formats. Location data in photos is removed. */
export async function saveImage(id: number, version: number, buf: Buffer, crop?: Crop) {
  const base = await (await open(buf)).resize({ width: 3200, height: 3200, fit: "inside", withoutEnlargement: true }).toColorspace("srgb").webp({ quality: 92 }).toBuffer({ resolveWithObject: true });
  let src = base.data, { width, height } = base.info;
  if (crop) {
    const left = Math.round(crop.left * width), top = Math.round(crop.top * height);
    const w = Math.min(width - left, Math.round(crop.width * width)), h = Math.min(height - top, Math.round(crop.height * height));
    if (w < 40 || h < 40 || left < 0 || top < 0) throw new Error("The crop is too small.");
    const c = await sharp(src).extract({ left, top, width: w, height: h }).webp({ quality: 92 }).toBuffer({ resolveWithObject: true });
    src = c.data; width = c.info.width; height = c.info.height;
  }
  await mkdir(storage("media"), { recursive: true });
  await writeFile(storage("media", `${id}-${version}-o.webp`), src);
  let size = src.length;
  for (const w of sizesFor(width)) {
    const r = sharp(src).resize({ width: w, withoutEnlargement: true });
    const [webp, avif] = [await r.clone().webp({ quality: 78 }).toBuffer(), await r.clone().avif({ quality: 52, effort: 3 }).toBuffer()];
    size += webp.length + avif.length;
    await writeFile(storage("media", `${id}-${version}-${w}.webp`), webp);
    await writeFile(storage("media", `${id}-${version}-${w}.avif`), avif);
  }
  return { width, height, size };
}
/** Never larger than the original, so small photos are not stretched. */
export const sizesFor = (width: number) => { const s = WIDTHS.filter((w) => w < width); return [...s, ...(width <= 2400 ? [width] : [])]; };
export const original = (id: number, version: number) => readFile(storage("media", `${id}-${version}-o.webp`));
export async function removeImage(id: number, version: number, width: number) {
  for (const f of ["o.webp", ...sizesFor(width).flatMap((w) => [`${w}.webp`, `${w}.avif`])]) await rm(storage("media", `${id}-${version}-${f}`), { force: true });
}
/** Customer photos are private: re-made as JPG and served only to signed-in staff. */
export async function savePrivatePhoto(name: string, buf: Buffer) {
  const out = await (await open(buf)).resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
  await mkdir(storage("private", "enquiries"), { recursive: true });
  await writeFile(storage("private", "enquiries", name), out, { mode: 0o600 });
  return out.length;
}
