import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const verify = vi.fn();

vi.mock("@/catalogue/lib/torob-token", () => ({
  verifyTorobToken: (...args: unknown[]) => verify(...args),
}));

const GATEWAY_BASE = "http://gateway.test:3102";

function stubResponse(body: unknown, init: { status?: number } = {}) {
  const status = init.status ?? 200;
  const text = body === undefined ? "" : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => text,
  } as unknown as Response;
}

const v3Response = {
  api_version: "torob_api_v3",
  current_page: 1,
  total: 1,
  max_pages: 1,
  next_cursor: null,
  products: [
    {
      page_unique: "var-black",
      page_url: "https://kmodern.ir/product/datees-oven-203",
      product_group_id: "prod-1",
      title: "فر توکار داتیس",
      subtitle: "داتیس 203",
      current_price: 18_000_000,
      old_price: 20_000_000,
      availability: true,
      category_name: "فر توکار",
      image_links: ["https://kmodern.ir/media/oven-black.jpg"],
      spec: { برند: "داتیس" },
      short_desc: null,
      date_added: "2026-01-01T00:00:00.000Z",
      date_updated: "2026-01-02T00:00:00.000Z",
    },
  ],
};

function request(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("https://kmodern.ir/torob_api/v3/products", {
    method: "POST",
    headers: { "content-type": "application/json", host: "kmodern.ir", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /torob_api/v3/products", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_API_URL = GATEWAY_BASE;
    process.env.NEXT_PUBLIC_BASE_URL = "https://kmodern.ir";
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    verify.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.NEXT_PUBLIC_API_URL;
    delete process.env.NEXT_PUBLIC_BASE_URL;
  });

  it("rejects a missing or invalid Torob token with 401 and does not call the gateway", async () => {
    verify.mockReturnValue({ ok: false, reason: "missing token" });
    const { POST } = await import("@/app/torob_api/v3/products/route");

    const res = await POST(request({ page: 1, sort: "date_added_desc" }));

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "invalid token" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an unsupported token version with 401 before verifying the token", async () => {
    const { POST } = await import("@/app/torob_api/v3/products/route");

    const res = await POST(
      request(
        { page: 1, sort: "date_added_desc" },
        { "x-torob-token": "token", "x-torob-token-version": "2" },
      ),
    );

    expect(res.status).toBe(401);
    expect(verify).not.toHaveBeenCalled();
  });

  it("verifies against the Host header and forwards the body unchanged with the storefront origin", async () => {
    verify.mockReturnValue({ ok: true });
    fetchMock.mockResolvedValue(stubResponse(v3Response));
    const { POST } = await import("@/app/torob_api/v3/products/route");

    const res = await POST(
      request(
        { page: 1, sort: "date_added_desc" },
        { "x-torob-token": "signed-token", "x-torob-token-version": "1" },
      ),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(v3Response);
    expect(verify).toHaveBeenCalledWith("signed-token", "kmodern.ir");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      `${GATEWAY_BASE}/storefront/torob/v3/products?baseUrl=https%3A%2F%2Fkmodern.ir`,
    );
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ page: 1, sort: "date_added_desc" });
  });

  it("rejects invalid JSON and non-object or empty bodies with a Torob { error } envelope", async () => {
    verify.mockReturnValue({ ok: true });
    const { POST } = await import("@/app/torob_api/v3/products/route");

    const invalidJson = new NextRequest("https://kmodern.ir/torob_api/v3/products", {
      method: "POST",
      headers: { host: "kmodern.ir", "x-torob-token": "signed-token" },
      body: "{",
    });
    expect((await POST(invalidJson)).status).toBe(400);

    expect((await POST(request([]))).status).toBe(400);
    expect((await POST(request({}))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("turns a gateway 400 validation error into a Torob { error } response and other failures into 502", async () => {
    verify.mockReturnValue({ ok: true });
    fetchMock.mockResolvedValueOnce(
      stubResponse(
        {
          statusCode: 400,
          message: "sort parameter is not provided",
          timestamp: "2026-12-17T00:00:00.000Z",
        },
        { status: 400 },
      ),
    );
    const { POST } = await import("@/app/torob_api/v3/products/route");

    const bad = await POST(request({ page: 1 }));
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: "sort parameter is not provided" });

    fetchMock.mockResolvedValueOnce(
      stubResponse(
        { statusCode: 502, message: "ارتباط با سرویس برقرار نشد.", timestamp: null },
        { status: 502 },
      ),
    );
    const down = await POST(request({ page: 1, sort: "date_added_desc" }));
    expect(down.status).toBe(502);
    expect(await down.json()).toEqual({ error: "catalogue unavailable" });
  });
});
