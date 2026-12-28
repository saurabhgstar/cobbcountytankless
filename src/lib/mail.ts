import "server-only";
import nodemailer from "nodemailer";
import { db, emailLog, enquiries, eq, sql, now } from "@/db";
import { getSettings } from "./data";
import { decrypt } from "./crypto";
import { esc } from "./util";

async function transport() {
  const { email: e } = await getSettings();
  if (!e.host || !e.fromEmail) throw new Error("Email is not set up yet. Add the SMTP details under Email.");
  const pass = decrypt(e.secrets?.password);
  return { from: { name: e.fromName || "Website", address: e.fromEmail }, t: nodemailer.createTransport({
    host: e.host, port: Number(e.port) || 587, secure: e.security === "ssl", requireTLS: e.security === "starttls", ignoreTLS: e.security === "none",
    auth: e.user ? { user: e.user, pass } : undefined, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
  }) };
}
/** Writes to the log first, then sends. A failure is kept and can be retried. */
export async function sendMail(m: { to: string; subject: string; html: string; kind: string; replyTo?: string; enquiryId?: number; hideBody?: boolean }) {
  const [r] = await db.insert(emailLog).values({ recipient: m.to.slice(0, 300), subject: m.subject.slice(0, 300), html: m.hideBody ? "" : m.html, kind: m.kind, replyTo: m.replyTo, enquiryId: m.enquiryId, status: "sending", createdAt: now() });
  return deliver(r.insertId, m.html);
}
export async function deliver(id: number, html?: string): Promise<{ ok: boolean; error?: string }> {
  const [row] = await db.select().from(emailLog).where(eq(emailLog.id, id));
  if (!row) return { ok: false, error: "Not found" };
  try {
    const { t, from } = await transport();
    const body = html ?? row.html;
    await t.sendMail({ from, to: row.recipient, replyTo: row.replyTo ?? undefined, subject: row.subject, html: body, text: body.replace(/<br\s*\/?>|<\/p>/g, "\n").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&") });
    await db.update(emailLog).set({ status: "sent", error: null, attempts: sql`${emailLog.attempts} + 1`, sentAt: now() }).where(eq(emailLog.id, id));
    return { ok: true };
  } catch (err: any) {
    const error = String(err?.message ?? err).slice(0, 480);
    await db.update(emailLog).set({ status: "failed", error, attempts: sql`${emailLog.attempts} + 1` }).where(eq(emailLog.id, id));
    return { ok: false, error };
  }
}
export const wrapMail = (body: string, business: string) => `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.55;color:#152a42;max-width:600px">${body}<p style="color:#5b6b7d;font-size:13px;margin-top:28px">${esc(business)}</p></div>`;

export async function mailEnquiry(id: number) {
  const [q] = await db.select().from(enquiries).where(eq(enquiries.id, id));
  const { email: e, site } = await getSettings();
  const business = site.name || "Website";
  const v: Record<string, string> = { name: q.name, email: q.email, phone: q.phone, service: q.service || "Not given", date: q.preferredDate || "Not given", window: q.timeWindow || "Not given", address: q.address || "Not given", message: q.message || "Not given", ref: q.ref, business, businessPhone: site.phone ?? "" };
  const plain = (t: string) => t.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m).replace(/[\r\n]+/g, " ");
  const html = (t: string) => wrapMail(`<p>${esc(t).replace(/\{(\w+)\}/g, (m, k) => (k in v ? esc(v[k]) : m)).replace(/\r?\n/g, "<br>")}</p>`, business);
  const to = String(e.notify ?? "").split(/[,;\s]+/).filter((x) => /^[^@\s]+@[^@\s]+$/.test(x)).join(", ");
  if (to) await sendMail({ to, replyTo: q.email, subject: plain(e.businessSubject || "New enquiry {ref}"), html: html(e.businessBody || "{name}\n{phone}\n{email}\n\n{message}"), kind: "enquiry", enquiryId: id });
  else await db.insert(emailLog).values({ recipient: "(none set)", subject: `New enquiry ${q.ref}`, html: "", kind: "enquiry", status: "failed", error: "No address is set under Email, Send enquiries to.", enquiryId: id, createdAt: now() });
  if (e.sendCustomer && e.host) await sendMail({ to: q.email, subject: plain(e.customerSubject || "We received your message"), html: html(e.customerBody || "Thank you, {name}."), kind: "customer", enquiryId: id });
}
