import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema.ts";

const DEFAULT_PATH = fileURLToPath(new URL("../../../../data/nba.db", import.meta.url));

/** Open the database read-only: the app never writes; only the pipeline does. */
export function openDb(path = process.env.NBA_DB_PATH ?? DEFAULT_PATH) {
  const sqlite = new Database(path, { readonly: true, fileMustExist: true });
  return drizzle(sqlite, { schema });
}

export type Db = ReturnType<typeof openDb>;
