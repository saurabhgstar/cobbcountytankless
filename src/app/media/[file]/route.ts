import { readFile } from "node:fs/promises";
import { storage } from "@/lib/media";
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params, m = file.match(/^\d+-\d+-\d+\.(webp|avif)$/);
  const buf = m && await readFile(storage("media", file)).catch(() => null);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": `image/${m![1]}`, "Cache-Control": "public, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'" } });
}
