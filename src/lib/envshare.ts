import "server-only";

import { db } from "./db";
import type { EnvShareSecret } from "./envshare-shared";

interface SecretRow {
  encrypted: string;
  iv: string;
  reads: number;
  created_at: number;
  expires_at: number;
}

// Generate a URL-safe nanoid (12 chars)
export function generateId(): string {
  const alphabet =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let id = "";
  for (let i = 0; i < 12; i++) {
    id += alphabet[bytes[i] % alphabet.length];
  }
  return id;
}

export async function storeSecret(
  id: string,
  secret: EnvShareSecret
): Promise<void> {
  // Opportunistically clear out expired secrets.
  await db.exec("DELETE FROM envshare_secrets WHERE expires_at <= ?", [
    Date.now(),
  ]);

  await db.exec(
    `INSERT INTO envshare_secrets (id, encrypted, iv, reads, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      id,
      secret.encrypted,
      secret.iv,
      secret.reads,
      secret.createdAt,
      secret.expiresAt,
    ]
  );
}

// Read a secret and use up one of its reads in a single atomic statement, so
// concurrent requests can never read it more times than allowed.
// Returns the secret with its remaining reads (-1 = unlimited), or null if it
// doesn't exist, has expired, or has no reads left.
export async function consumeSecret(
  id: string
): Promise<EnvShareSecret | null> {
  const [row] = await db.query<SecretRow>(
    `UPDATE envshare_secrets
     SET reads = CASE WHEN reads = -1 THEN -1 ELSE reads - 1 END
     WHERE id = ? AND expires_at > ? AND (reads > 0 OR reads = -1)
     RETURNING encrypted, iv, reads, created_at, expires_at`,
    [id, Date.now()]
  );

  if (!row) return null;

  if (row.reads === 0) {
    await deleteSecret(id);
  }

  return {
    encrypted: row.encrypted,
    iv: row.iv,
    reads: row.reads,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

export async function deleteSecret(id: string): Promise<void> {
  await db.exec("DELETE FROM envshare_secrets WHERE id = ?", [id]);
}
