import { NextResponse } from "next/server";
import { consumeSecret } from "~/lib/envshare";
import type { GetSecretResponse } from "~/lib/envshare-shared";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Atomically uses up one read (deletes the secret when none remain)
    const secret = await consumeSecret(id);
    if (!secret) {
      return NextResponse.json(
        { error: "Secret not found or expired" },
        { status: 404 }
      );
    }

    const response: GetSecretResponse = {
      encrypted: secret.encrypted,
      iv: secret.iv,
      reads: secret.reads,
      expiresAt: secret.expiresAt,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error retrieving secret:", error);
    return NextResponse.json(
      { error: "Failed to retrieve secret" },
      { status: 500 }
    );
  }
}
