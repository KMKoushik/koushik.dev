import "server-only";

// Minimal Cloudflare D1 client over the REST API.
// The site runs on Vercel, so there is no Worker binding; every query goes
// through https://api.cloudflare.com with a scoped API token.
// Schema lives in db/schema.sql.

type Param = string | number | null;

interface D1QueryResult<T> {
  results: T[];
  success: boolean;
  meta: { changes: number; rows_read: number; rows_written: number };
}

interface D1Response<T> {
  success: boolean;
  errors: { code: number; message: string }[];
  result: D1QueryResult<T>[];
}

function config() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID;
  const apiToken = process.env.CLOUDFLARE_D1_API_TOKEN;

  if (!accountId || !databaseId || !apiToken) {
    throw new Error(
      "Missing D1 configuration: set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID and CLOUDFLARE_D1_API_TOKEN"
    );
  }

  return {
    url: `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,
    apiToken,
  };
}

async function run<T>(sql: string, params: Param[] = []) {
  const { url, apiToken } = config();
  const res = await fetch(url, {
    method: "POST",
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql, params }),
  });

  const body = (await res.json().catch(() => null)) as D1Response<T> | null;
  if (!res.ok || !body?.success || !body.result?.[0]) {
    const detail = body?.errors?.map((e) => e.message).join("; ");
    throw new Error(`D1 query failed (${res.status}): ${detail ?? "no response body"}`);
  }

  return body.result[0];
}

// Rows returned by a SELECT or a statement with RETURNING.
async function query<T>(sql: string, params: Param[] = []): Promise<T[]> {
  return (await run<T>(sql, params)).results;
}

// Statements without results; returns the number of rows changed.
async function exec(sql: string, params: Param[] = []): Promise<number> {
  return (await run(sql, params)).meta.changes;
}

export const db = { query, exec };
