import "server-only";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const g = globalThis as unknown as { pool?: mysql.Pool };
function pool() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return (g.pool ??= mysql.createPool({ uri: process.env.DATABASE_URL, connectionLimit: 8, timezone: "Z", charset: "utf8mb4" }));
}
export const db = drizzle({ client: new Proxy({} as mysql.Pool, { get: (_, k) => { const p = pool() as any; const v = p[k]; return typeof v === "function" ? v.bind(p) : v; } }), schema, mode: "default" });
export * from "./schema";
export { and, asc, desc, eq, gte, inArray, isNull, like, lt, lte, ne, or, sql } from "drizzle-orm";
/** Current time without milliseconds, to match the database. */
export const now = () => new Date(Math.floor(Date.now() / 1000) * 1000);
