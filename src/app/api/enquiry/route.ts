import { after, NextResponse } from "next/server";
import { z } from "zod";
import { db, enquiries, enquiryFiles, now } from "@/db";
import { getSettings, published, siteUrl } from "@/lib/data";
import { decrypt, hmac, same, token } from "@/lib/crypto";
import { mailEnquiry } from "@/lib/mail";
import { savePrivatePhoto } from "@/lib/media";
import { allow, clientIp, sameOrigin } from "@/lib/request";
import { esc } from "@/lib/util";

const line = (max: number) => z.string().trim().max(max).transform((s) => s.replace(/[\r\n\t]+/g, " "));
const base = z.object({
  kind: z.enum(["contact", "request"]), name: line(120).refine((s) => s.length >= 2, "Enter your name."), email: line(190).refine((s) => /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(s), "Enter an email address, for example name@example.com."),
  phone: line(40).refine((s) => s.replace(/\D/g, "").length >= 10, "Enter a phone number with the area code."), message: z.string().trim().max(4000, "Keep the message under 4,000 characters.").default(""),
  service: line(190).default(""), address: line(300).default(""), window: line(40).default(""), date: z.string().default(""), source: line(300).default(""),
}).superRefine((v, c) => {
  const bad = (path: string, message: string) => c.addIssue({ code: "custom", path: [path], message });
  if (v.kind === "contact" && v.message.length < 5) bad("message", "Tell us what you need.");
  if (v.kind === "request") { if (!v.service) bad("service", "Choose a service."); if (v.address.length < 5) bad("address", "Enter the address where you need the work."); }
  if (v.date && (!/^\d{4}-\d\d-\d\d$/.test(v.date) || Number.isNaN(Date.parse(v.date)) || Date.parse(v.date) < Date.now() - 2 * 864e5 || Date.parse(v.date) > Date.now() + 730 * 864e5)) bad("date", "Choose a date from today onward.");
});
export async function POST(req: Request) {
  const json = (req.headers.get("accept") ?? "").includes("application/json");
  const fail = (errors: Record<string, string>, status = 400) => json ? NextResponse.json({ errors }, { status }) : new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Please check the form</title><body style="font:18px/1.6 system-ui;max-width:36em;margin:3em auto;padding:0 1em"><h1>Please check the form</h1><ul>${Object.values(errors).map((e) => `<li>${esc(e)}</li>`).join("")}</ul><p>Use the back button to return. Your answers are still there.</p>`, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
  const done = () => json ? NextResponse.json({ ok: true }) : NextResponse.redirect(`${siteUrl()}/thank-you/`, 303);
  const { site, tracking } = await getSettings(), call = site.phone ? ` or call ${site.phone}` : "";
  if (!sameOrigin(req)) return fail({ form: "This request did not come from our website." }, 403);
  const ip = clientIp(req.headers);
  if (Number(req.headers.get("content-length") ?? 0) > 45 * 1048576) return fail({ photos: "The photos are too large together. Send fewer or smaller ones." }, 413);
  if (!(await allow(`form:${ip}`, 5, 900))) return fail({ form: `You have sent several messages in a short time. Wait 15 minutes${call}.` }, 429);
  const f = await req.formData().catch(() => null); if (!f) return fail({ form: "The form could not be read. Please try again." });
  const [t, sig] = String(f.get("stamp") ?? "").split("."), age = Date.now() - Number(t);
  if (!t || !sig || !same(sig, hmac(`form:${t}`)) || age > 864e5) return fail({ form: "This page has been open for a long time. Reload it and send the form again." });
  // Hidden field filled in, or sent faster than a person can type: pretend it worked and store nothing.
  if (String(f.get("company_site") ?? "") || age < 2500) return done();
  const p = base.safeParse(Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === "string")));
  if (!p.success) return fail(Object.fromEntries(p.error.issues.map((i) => [String(i.path[0] ?? "form"), i.message]).reverse()));
  const v = p.data;
  if (v.kind === "request" && v.service !== "Something else" && !(await published("service")).some((s) => s.title === v.service)) return fail({ service: "Choose a service from the list." });
  if ((v.message.match(/https?:\/\//g) ?? []).length > 3) return fail({ message: "Remove some of the web links and send it again." });
  const secret = decrypt(tracking.secrets?.turnstileSecret);
  if (tracking.turnstileSite && secret) {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: new URLSearchParams({ secret, response: String(f.get("cf-turnstile-response") ?? ""), remoteip: ip }), signal: AbortSignal.timeout(8000) }).then((x) => x.json()).catch(() => null) as any;
    if (!r?.success) return fail({ form: "Please complete the check that you are a person, then send the form again." });
  }
  const files = v.kind === "request" ? f.getAll("photos").filter((x): x is File => x instanceof File && x.size > 0) : [];
  if (files.length > 4) return fail({ photos: "Choose up to 4 photos." });
  const saved: { stored: string; original: string; size: number }[] = [];
  for (const x of files) {
    if (x.size > 10 * 1048576) return fail({ photos: "Each photo must be smaller than 10 MB." });
    try { const stored = `${token(16)}.jpg`; saved.push({ stored, original: x.name.replace(/[^\w .()-]/g, "_").slice(0, 180), size: await savePrivatePhoto(stored, Buffer.from(await x.arrayBuffer())) }); } catch { return fail({ photos: `“${x.name.slice(0, 60)}” could not be read. Use a JPG, PNG or WebP photo.` }); }
  }
  const ref = `CT-${token(4).toUpperCase()}`;
  // Saved first. Email comes after, so a mail problem can never lose an enquiry.
  const id = await db.transaction(async (tx) => {
    const [r] = await tx.insert(enquiries).values({ ref, kind: v.kind, name: v.name, email: v.email.toLowerCase(), phone: v.phone, service: v.service || null, preferredDate: v.date || null, timeWindow: v.window || null, address: v.address || null, message: v.message, source: v.source, createdAt: now() });
    if (saved.length) await tx.insert(enquiryFiles).values(saved.map((s) => ({ ...s, enquiryId: r.insertId })));
    return r.insertId;
  });
  after(() => mailEnquiry(id).catch((e) => console.error("Email step failed for", ref, e?.message)));
  return done();
}
