import path from "node:path";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { connect, root } from "./lib.mjs";
const c = await connect();
await migrate(drizzle(c), { migrationsFolder: path.join(root, "migrations") });
await c.end();
console.log("Database is up to date.");
