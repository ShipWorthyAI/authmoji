import { drizzle } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";

import { relations } from "./relations";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ??
  "postgres://authmoji:authmoji@localhost:5432/authmoji";

const globalForDb = globalThis as unknown as {
  postgresClient?: Sql;
};

export const client: Sql =
  globalForDb.postgresClient ?? postgres(connectionString);

if (process.env.NODE_ENV !== "production") {
  globalForDb.postgresClient = client;
}

export const db = drizzle({ client, relations });

export type Database = typeof db;
export { relations, schema };
export * from "./schema";
