import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

// Cloudflare D1, through the Worker's `DB` binding (see wrangler.jsonc).
// Schema lives in db/migrations.

type Param = string | number | null;

function database(): D1Database {
  return getCloudflareContext().env.DB;
}

// Rows returned by a SELECT or a statement with RETURNING.
async function query<T>(sql: string, params: Param[] = []): Promise<T[]> {
  const { results } = await database()
    .prepare(sql)
    .bind(...params)
    .all<T>();
  return results;
}

// Statements without results; returns the number of rows changed.
async function exec(sql: string, params: Param[] = []): Promise<number> {
  const { meta } = await database()
    .prepare(sql)
    .bind(...params)
    .run();
  return meta.changes;
}

export const db = { query, exec };
