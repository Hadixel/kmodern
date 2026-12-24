import { NextRequest, NextResponse } from "next/server";
import { GatewayError } from "@kmodern/transport/client";
import { getTorobV3Products } from "@/catalogue/lib/torob";
import { verifyTorobToken } from "@/catalogue/lib/torob-token";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function torobError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

/**
 * Torob Product API v3 endpoint (`POST /torob_api/v3/products`).
 *
 * Verifies Torob's Ed25519 JWT against this request's Host header, forwards the body unchanged to
 * the gateway's catalogue read, and answers with Torob's `{ error }` envelope for anything refused.
 * The catalogue rules are the gateway's; this route owns only the protocol's authentication and
 * error shape.
 */
export async function POST(req: NextRequest) {
  const host = req.headers.get("host") ?? req.nextUrl.host;
  const tokenVersion = req.headers.get("x-torob-token-version");
  if (tokenVersion !== null && tokenVersion !== "1") {
    return torobError("unsupported token version", 401);
  }

  const check = verifyTorobToken(req.headers.get("x-torob-token"), host);
  if (!check.ok) return torobError("invalid token", 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return torobError("request body must be valid JSON", 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return torobError("request body must be a JSON object", 400);
  }
  if (Object.keys(body).length === 0) {
    return torobError("request body is empty", 400);
  }

  try {
    const response = await getTorobV3Products(body as Record<string, unknown>);
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof GatewayError) {
      if (error.statusCode === 400) return torobError(error.message, 400);
      return torobError("catalogue unavailable", 502);
    }
    throw error;
  }
}
