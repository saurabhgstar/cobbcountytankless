import "server-only";
import { db, googleReviews, settings, sql, eq, now } from "@/db";
import { getSettings } from "./data";
import { decrypt, sha } from "./crypto";
import { clearCache } from "./cache";

/** Uses the official Places API. New reviews stay hidden until someone chooses to show them. */
export async function refreshReviews() {
  const { reviews: r } = await getSettings(), key = decrypt(r.secrets?.apiKey);
  if (!key || !r.placeId) throw new Error("Add the API key and Place ID first.");
  const res = await fetch(`${process.env.GOOGLE_PLACES_URL ?? "https://places.googleapis.com"}/v1/places/${encodeURIComponent(r.placeId)}`, { headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "rating,userRatingCount,googleMapsUri,reviews" }, signal: AbortSignal.timeout(10000), cache: "no-store" });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google answered: ${String(j?.error?.message ?? res.status).slice(0, 200)}`);
  for (const x of j.reviews ?? []) {
    const row = { author: String(x.authorAttribution?.displayName ?? "Google user").slice(0, 190), rating: Math.min(5, Math.max(1, Number(x.rating) || 1)), text: String(x.originalText?.text ?? x.text?.text ?? ""), reviewedAt: String(x.publishTime ?? "").slice(0, 40), url: String(x.googleMapsUri ?? x.authorAttribution?.uri ?? "").slice(0, 500), fetchedAt: now() };
    await db.insert(googleReviews).values({ id: sha(String(x.name)), ...row }).onDuplicateKeyUpdate({ set: row });
  }
  await saveMeta({ at: Date.now(), rating: j.rating ?? null, count: j.userRatingCount ?? null, url: j.googleMapsUri ?? "", error: "" });
  return (j.reviews ?? []).length as number;
}
async function saveMeta(value: any) { await db.insert(settings).values({ key: "reviewsMeta", value, updatedAt: now() }).onDuplicateKeyUpdate({ set: { value, updatedAt: sql`VALUES(updated_at)` } }); clearCache(); }
let running = false;
/** Called after a page is served, so no separate timer is needed on the host. */
export async function refreshReviewsIfDue() {
  const s: any = await getSettings();
  if (running || !s.reviews.on || !s.reviews.secrets?.apiKey || Date.now() - (s.reviewsMeta?.at ?? 0) < (s.reviews.hours || 24) * 36e5) return;
  running = true;
  try { await refreshReviews(); } catch (e: any) { await saveMeta({ ...(s.reviewsMeta ?? {}), at: Date.now(), error: String(e.message).slice(0, 300) }); } finally { running = false; }
}
