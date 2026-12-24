// Verification of Torob's Product API v3 request token.
//
// Torob signs every request to the Product API v3 endpoint with an Ed25519 JWT and sends it in
// `X-Torob-Token`. The public key is published in Torob's token guide and is constant; this file is
// the one place the token becomes "trusted" and is kept beside the v3 client so both halves of the
// handshake are found together.
//
// The checks are the four the guide lists: the EdDSA signature, `exp`, `nbf`, and `aud` exactly
// matching the request's Host header. `exp` and `aud` are required; `nbf` is enforced whenever the
// token carries it, which is what PyJWT's decoder does and what Torob's tokens always include.

import { createPublicKey, verify } from "node:crypto";

/** Torob's Ed25519 public key, base64 SPKI DER, as published in the Product API token guide. */
export const TOROB_PUBLIC_KEY_BASE64 =
  "MCowBQYDK2VwAyEAt6Mu4T0pBORY11W+QeM35UsmLO3vsf+6yKpFDEImFk0=";

export type TorobTokenCheck = { ok: true } | { ok: false; reason: string };

export interface TorobTokenOptions {
  /** Overridden in tests with a generated key pair; production uses Torob's published key. */
  publicKeyBase64?: string;
  /** Overridden in tests so expiry and not-before cases need no waiting. */
  nowSeconds?: number;
}

function decodeJsonPart(part: string): unknown {
  try {
    const text = Buffer.from(part, "base64url").toString("utf8");
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Check one `X-Torob-Token` against the expected audience.
 *
 * Returns a discriminated result rather than throwing so the route has a single 401 branch and the
 * tests can assert which rule refused the token without matching exception text.
 */
export function verifyTorobToken(
  token: string | null | undefined,
  expectedAudience: string,
  options: TorobTokenOptions = {},
): TorobTokenCheck {
  if (!token || token.trim() === "") return { ok: false, reason: "missing token" };
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((part) => part === "")) {
    return { ok: false, reason: "malformed token" };
  }
  const [encodedHeader, encodedPayload, encodedSignature] = parts;

  const header = decodeJsonPart(encodedHeader);
  if (!isRecord(header) || header.alg !== "EdDSA") {
    return { ok: false, reason: "unsupported algorithm" };
  }

  try {
    const key = createPublicKey({
      key: Buffer.from(options.publicKeyBase64 ?? TOROB_PUBLIC_KEY_BASE64, "base64"),
      format: "der",
      type: "spki",
    });
    const signature = Buffer.from(encodedSignature, "base64url");
    const signed = Buffer.from(`${encodedHeader}.${encodedPayload}`, "ascii");
    if (!verify(null, signed, key, signature)) {
      return { ok: false, reason: "signature mismatch" };
    }
  } catch {
    return { ok: false, reason: "signature verification failed" };
  }

  const payload = decodeJsonPart(encodedPayload);
  if (!isRecord(payload)) return { ok: false, reason: "malformed payload" };

  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
    return { ok: false, reason: "missing exp" };
  }
  if (now >= payload.exp) return { ok: false, reason: "token expired" };
  if (payload.nbf !== undefined) {
    if (typeof payload.nbf !== "number" || !Number.isFinite(payload.nbf)) {
      return { ok: false, reason: "malformed nbf" };
    }
    if (now < payload.nbf) return { ok: false, reason: "token not yet valid" };
  }
  if (typeof payload.aud !== "string" || payload.aud !== expectedAudience) {
    return { ok: false, reason: "audience mismatch" };
  }

  return { ok: true };
}
