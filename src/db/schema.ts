import { mysqlTable, int, varchar, longtext, datetime, boolean, uniqueIndex, index, bigint, date, customType } from "drizzle-orm/mysql-core";

/** JSON kept as text, so it reads the same on MySQL and MariaDB. */
const jsonText = customType<{ data: any; driverData: string }>({
  dataType: () => "longtext",
  toDriver: (v) => JSON.stringify(v),
  fromDriver: (v) => (typeof v === "string" ? JSON.parse(v) : v),
});
const json = (name: string) => jsonText(name);
const id = () => int("id").autoincrement().primaryKey();
const when = (name: string) => datetime(name, { mode: "date", fsp: 0 });

export const users = mysqlTable("users", {
  id: id(),
  username: varchar("username", { length: 60 }).notNull().unique(),
  email: varchar("email", { length: 190 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: varchar("role", { length: 20 }).notNull(),
  active: boolean("active").notNull().default(true),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  failedAttempts: int("failed_attempts").notNull().default(0),
  lockedUntil: when("locked_until"),
  totpSecret: longtext("totp_secret"),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  totpLastStep: bigint("totp_last_step", { mode: "number" }).notNull().default(0),
  backupCodes: json("backup_codes").$type<string[]>(),
  createdAt: when("created_at").notNull(),
});

export const sessions = mysqlTable("sessions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: int("user_id").notNull(),
  mfaPending: boolean("mfa_pending").notNull().default(false),
  mfaTries: int("mfa_tries").notNull().default(0),
  csrf: varchar("csrf", { length: 64 }).notNull(),
  ip: varchar("ip", { length: 64 }),
  agent: varchar("agent", { length: 255 }),
  createdAt: when("created_at").notNull(),
  lastSeen: when("last_seen").notNull(),
  expiresAt: when("expires_at").notNull(),
}, (t) => [index("sessions_user").on(t.userId)]);

export const passwordResets = mysqlTable("password_resets", {
  tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
  userId: int("user_id").notNull(),
  expiresAt: when("expires_at").notNull(),
  usedAt: when("used_at"),
});

export const settings = mysqlTable("settings", {
  key: varchar("key", { length: 60 }).primaryKey(),
  value: json("value").$type<any>().notNull(),
  updatedAt: when("updated_at").notNull(),
});

/** Services, projects, posts, categories, tags, FAQs, team, brands, testimonials. */
export const content = mysqlTable("content", {
  id: id(),
  type: varchar("type", { length: 20 }).notNull(),
  slug: varchar("slug", { length: 190 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  status: varchar("status", { length: 12 }).notNull().default("draft"),
  sort: int("sort").notNull().default(0),
  publishAt: when("publish_at"),
  data: json("data").$type<Record<string, any>>().notNull(),
  seo: json("seo").$type<Record<string, any>>().notNull(),
  createdAt: when("created_at").notNull(),
  updatedAt: when("updated_at").notNull(),
}, (t) => [uniqueIndex("content_type_slug").on(t.type, t.slug), index("content_list").on(t.type, t.status, t.sort)]);

export const pages = mysqlTable("pages", {
  id: id(),
  slug: varchar("slug", { length: 190 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  system: boolean("system").notNull().default(false),
  published: boolean("published").notNull().default(false),
  draft: json("draft").$type<any[]>().notNull(),
  live: json("live").$type<any[]>().notNull(),
  seo: json("seo").$type<Record<string, any>>().notNull(),
  updatedAt: when("updated_at").notNull(),
  publishedAt: when("published_at"),
});

export const revisions = mysqlTable("revisions", {
  id: id(),
  pageId: int("page_id").notNull(),
  sections: json("sections").$type<any[]>().notNull(),
  userName: varchar("user_name", { length: 120 }).notNull(),
  createdAt: when("created_at").notNull(),
}, (t) => [index("revisions_page").on(t.pageId)]);

export const enquiries = mysqlTable("enquiries", {
  id: id(),
  ref: varchar("ref", { length: 16 }).notNull().unique(),
  kind: varchar("kind", { length: 20 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 190 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  service: varchar("service", { length: 190 }),
  preferredDate: date("preferred_date", { mode: "string" }),
  timeWindow: varchar("time_window", { length: 40 }),
  address: varchar("address", { length: 300 }),
  message: longtext("message").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("new"),
  assignedTo: int("assigned_to"),
  source: varchar("source", { length: 300 }),
  createdAt: when("created_at").notNull(),
}, (t) => [index("enquiries_status").on(t.status, t.createdAt)]);

export const enquiryNotes = mysqlTable("enquiry_notes", {
  id: id(),
  enquiryId: int("enquiry_id").notNull(),
  userName: varchar("user_name", { length: 120 }).notNull(),
  body: longtext("body").notNull(),
  createdAt: when("created_at").notNull(),
}, (t) => [index("notes_enquiry").on(t.enquiryId)]);

export const enquiryFiles = mysqlTable("enquiry_files", {
  id: id(),
  enquiryId: int("enquiry_id").notNull(),
  stored: varchar("stored", { length: 80 }).notNull(),
  original: varchar("original", { length: 190 }).notNull(),
  size: int("size").notNull(),
}, (t) => [index("files_enquiry").on(t.enquiryId)]);

export const media = mysqlTable("media", {
  id: id(),
  name: varchar("name", { length: 190 }).notNull(),
  alt: varchar("alt", { length: 300 }).notNull().default(""),
  folder: varchar("folder", { length: 80 }).notNull().default(""),
  width: int("width").notNull(),
  height: int("height").notNull(),
  focalX: int("focal_x").notNull().default(50),
  focalY: int("focal_y").notNull().default(50),
  version: int("version").notNull().default(1),
  size: int("size").notNull(),
  createdAt: when("created_at").notNull(),
});

export const redirects = mysqlTable("redirects", {
  id: id(),
  fromPath: varchar("from_path", { length: 300 }).notNull().unique(),
  toPath: varchar("to_path", { length: 500 }).notNull(),
  permanent: boolean("permanent").notNull().default(true),
  hits: int("hits").notNull().default(0),
});

export const emailLog = mysqlTable("email_log", {
  id: id(),
  recipient: varchar("recipient", { length: 300 }).notNull(),
  replyTo: varchar("reply_to", { length: 190 }),
  subject: varchar("subject", { length: 300 }).notNull(),
  html: longtext("html").notNull(),
  kind: varchar("kind", { length: 30 }).notNull(),
  status: varchar("status", { length: 12 }).notNull(),
  error: varchar("error", { length: 500 }),
  attempts: int("attempts").notNull().default(0),
  enquiryId: int("enquiry_id"),
  createdAt: when("created_at").notNull(),
  sentAt: when("sent_at"),
}, (t) => [index("email_created").on(t.createdAt)]);

/** Daily totals only. No visitor is identified. */
export const stats = mysqlTable("stats", {
  key: varchar("key", { length: 64 }).primaryKey(),
  day: date("day", { mode: "string" }).notNull(),
  kind: varchar("kind", { length: 10 }).notNull(),
  label: varchar("label", { length: 300 }).notNull(),
  total: int("total").notNull().default(0),
}, (t) => [index("stats_day").on(t.day, t.kind)]);

export const activity = mysqlTable("activity", {
  id: id(),
  userName: varchar("user_name", { length: 120 }).notNull(),
  action: varchar("action", { length: 60 }).notNull(),
  detail: varchar("detail", { length: 400 }).notNull(),
  createdAt: when("created_at").notNull(),
}, (t) => [index("activity_created").on(t.createdAt)]);

export const googleReviews = mysqlTable("google_reviews", {
  id: varchar("id", { length: 64 }).primaryKey(),
  author: varchar("author", { length: 190 }).notNull(),
  rating: int("rating").notNull(),
  text: longtext("text").notNull(),
  reviewedAt: varchar("reviewed_at", { length: 40 }).notNull(),
  url: varchar("url", { length: 500 }),
  visible: boolean("visible").notNull().default(false),
  fetchedAt: when("fetched_at").notNull(),
});

export const rateLimits = mysqlTable("rate_limits", {
  key: varchar("key", { length: 100 }).primaryKey(),
  hits: int("hits").notNull(),
  resetAt: when("reset_at").notNull(),
});
