import { describe, expect, it } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import { verifyTorobToken } from "@/catalogue/lib/torob-token";

function keyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicKeyBase64 = publicKey.export({ format: "der", type: "spki" }).toString("base64");
  return { publicKeyBase64, privateKey };
}

function encode(part: unknown): string {
  return Buffer.from(JSON.stringify(part), "utf8").toString("base64url");
}

function tokenFor(
  privateKey: ReturnType<typeof keyPair>["privateKey"],
  payload: Record<string, unknown>,
  header: Record<string, unknown> = { alg: "EdDSA", typ: "JWT" },
): string {
  const signed = `${encode(header)}.${encode(payload)}`;
  const signature = sign(null, Buffer.from(signed, "ascii"), privateKey).toString("base64url");
  return `${signed}.${signature}`;
}

describe("verifyTorobToken", () => {
  const { publicKeyBase64, privateKey } = keyPair();
  const options = { publicKeyBase64, nowSeconds: 1_700_000_000 };
  const validPayload = {
    aud: "kmodern.ir",
    exp: 1_700_000_300,
    nbf: 1_699_999_900,
  };

  it("accepts a token signed by the key with matching audience and lifetime", () => {
    const token = tokenFor(privateKey, validPayload);
    expect(verifyTorobToken(token, "kmodern.ir", options)).toEqual({ ok: true });
  });

  it("rejects a missing or malformed token", () => {
    expect(verifyTorobToken(undefined, "kmodern.ir", options).ok).toBe(false);
    expect(verifyTorobToken("", "kmodern.ir", options).ok).toBe(false);
    expect(verifyTorobToken("a.b", "kmodern.ir", options).ok).toBe(false);
    expect(verifyTorobToken("a..c", "kmodern.ir", options).ok).toBe(false);
    expect(verifyTorobToken("not-base64.not-base64.not-base64", "kmodern.ir", options).ok).toBe(false);
  });

  it("rejects any algorithm other than EdDSA, including alg=none", () => {
    const none = tokenFor(privateKey, validPayload, { alg: "none", typ: "JWT" });
    expect(verifyTorobToken(none, "kmodern.ir", options).ok).toBe(false);
    const hs = tokenFor(privateKey, validPayload, { alg: "HS256", typ: "JWT" });
    expect(verifyTorobToken(hs, "kmodern.ir", options).ok).toBe(false);
  });

  it("rejects a tampered payload and a token signed by another key", () => {
    const token = tokenFor(privateKey, validPayload);
    const [header, , signature] = token.split(".");
    const tampered = `${header}.${encode({ ...validPayload, exp: 9_999_999_999 })}.${signature}`;
    expect(verifyTorobToken(tampered, "kmodern.ir", options).ok).toBe(false);

    const other = keyPair();
    const foreign = tokenFor(other.privateKey, validPayload);
    expect(verifyTorobToken(foreign, "kmodern.ir", options)).toEqual({
      ok: false,
      reason: "signature mismatch",
    });
  });

  it("enforces exp, nbf and aud", () => {
    const expired = tokenFor(privateKey, { ...validPayload, exp: 1_699_999_999 });
    expect(verifyTorobToken(expired, "kmodern.ir", options)).toEqual({
      ok: false,
      reason: "token expired",
    });

    const notYet = tokenFor(privateKey, { ...validPayload, nbf: 1_700_000_001 });
    expect(verifyTorobToken(notYet, "kmodern.ir", options)).toEqual({
      ok: false,
      reason: "token not yet valid",
    });

    const missingExp = tokenFor(privateKey, { aud: "kmodern.ir", nbf: 1_699_999_900 });
    expect(verifyTorobToken(missingExp, "kmodern.ir", options).ok).toBe(false);

    const wrongAud = tokenFor(privateKey, { ...validPayload, aud: "other.example" });
    expect(verifyTorobToken(wrongAud, "kmodern.ir", options)).toEqual({
      ok: false,
      reason: "audience mismatch",
    });

    const missingAud = tokenFor(privateKey, { exp: 1_700_000_300, nbf: 1_699_999_900 });
    expect(verifyTorobToken(missingAud, "kmodern.ir", options).ok).toBe(false);

    const noNbf = tokenFor(privateKey, { aud: "kmodern.ir", exp: 1_700_000_300 });
    expect(verifyTorobToken(noNbf, "kmodern.ir", options)).toEqual({ ok: true });
  });

  it("rejects a malformed nbf", () => {
    const badNbf = tokenFor(privateKey, { aud: "kmodern.ir", exp: 1_700_000_300, nbf: "soon" });
    expect(verifyTorobToken(badNbf, "kmodern.ir", options)).toEqual({
      ok: false,
      reason: "malformed nbf",
    });
  });
});
