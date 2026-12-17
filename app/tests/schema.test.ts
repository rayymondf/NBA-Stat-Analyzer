import { readFileSync } from "node:fs";
import Database from "better-sqlite3";
import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import { allTables } from "../src/server/db/schema.ts";

const sql = readFileSync(new URL("../../db/schema.sql", import.meta.url), "utf8");

type Col = { name: string; type: string; notnull: number; pk: number };

describe("Drizzle schema matches db/schema.sql", () => {
  const db = new Database(":memory:");
  db.exec(sql);
  const sqlTables = (
    db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]
  ).map((t) => t.name);

  it("has the same tables", () => {
    const drizzleTables = Object.values(allTables).map((t) => getTableConfig(t).name);
    expect(drizzleTables.sort()).toEqual(sqlTables.sort());
  });

  for (const table of Object.values(allTables) as SQLiteTable[]) {
    const config = getTableConfig(table);
    it(`${config.name}: same columns, types, nullability, primary key`, () => {
      const actual = db.prepare(`PRAGMA table_info(${config.name})`).all() as Col[];
      const pkCols = new Set([
        ...config.columns.filter((c) => c.primary).map((c) => c.name),
        ...config.primaryKeys.flatMap((pk) => pk.columns.map((c) => c.name)),
      ]);
      const expected = config.columns.map((c) => ({
        name: c.name,
        type: c.getSQLType().toUpperCase(),
        notnull: c.notNull ? 1 : 0,
        pk: pkCols.has(c.name),
      }));
      const got = actual.map((c) => ({
        name: c.name,
        type: c.type,
        // SQLite reports INTEGER PRIMARY KEY as nullable; Drizzle marks it notNull.
        notnull: c.notnull || (c.pk && pkCols.size === 1) ? 1 : 0,
        pk: c.pk > 0,
      }));
      expect(got.sort((a, b) => a.name.localeCompare(b.name))).toEqual(
        expected.sort((a, b) => a.name.localeCompare(b.name)),
      );
    });
  }
});
