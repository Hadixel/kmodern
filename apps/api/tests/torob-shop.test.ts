import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfigService } from "../src/config/config.service.js";
import type { AuditEntry, AuditClient } from "../src/common/audit.js";
import {
  answerTorobPriceReports,
  getTorobClicks,
  getTorobPriceReports,
  getTorobShop,
  listTorobProducts,
  setTorobProductsActive,
  type TorobActor,
} from "../src/torob/torob.service.js";

function configWith(token: string | undefined): ConfigService {
  return new ConfigService({
    NODE_ENV: "test",
    DATABASE_URL: "postgresql://test@localhost:5555/kmodern_test",
    TOROB_API_TOKEN: token,
  });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const actor: TorobActor = {
  adminUserId: "admin-1",
  ip: "127.0.0.1",
  userAgent: "vitest",
};

function auditStub(entries: AuditEntry[]): AuditClient {
  return {
    adminAuditLog: {
      create: async (args: { data: AuditEntry }) => {
        entries.push(args.data);
        return args.data;
      },
    },
  } as unknown as AuditClient;
}

describe("Torob Shop API service", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refuses with 503 naming TOROB_API_TOKEN when no token is configured", async () => {
    await expect(getTorobShop(configWith(undefined))).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining("TOROB_API_TOKEN"),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("calls Torob with the bearer token and maps 401/403, 429 and 5xx failures", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ domain: "kmodern.ir", name: "کی مدرن", shop_status: "active" }),
    );
    await getTorobShop(configWith("secret-token"));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.torob.com/shop-api/v1/shop/");
    expect((init.headers as Record<string, string>)["authorization"]).toBe("Bearer secret-token");

    for (const [status, expected] of [
      [401, 502],
      [403, 502],
      [429, 429],
      [500, 502],
      [503, 502],
    ] as const) {
      fetchMock.mockResolvedValueOnce(jsonResponse({ detail: "nope" }, status));
      await expect(getTorobShop(configWith("secret-token"))).rejects.toMatchObject({
        status: expected,
      });
    }

    fetchMock.mockRejectedValueOnce(new Error("connect ECONNREFUSED"));
    await expect(getTorobShop(configWith("secret-token"))).rejects.toMatchObject({ status: 502 });
  });

  it("maps list, clicks and price-report queries to Torob's snake_case parameters", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ previous: null, next: null, results: [] }))
      .mockResolvedValueOnce(jsonResponse({ count: 0, results: [] }))
      .mockResolvedValueOnce(jsonResponse({ count: 0, unanswered_count: 0, results: [] }));

    await listTorobProducts(configWith("t"), {
      cursor: "cursor-1",
      status: "no_problem",
      size: 25,
    });
    await getTorobClicks(configWith("t"), { date: "2026-12-16", page: 2, size: 50 });
    await getTorobPriceReports(configWith("t"), {
      activeReports: "active",
      page: 3,
      size: 20,
    });

    const calls = fetchMock.mock.calls.map((call) => {
      const [url, init] = call as [string, RequestInit];
      return { url, method: init.method, body: init.body };
    });
    expect(calls).toEqual([
      {
        url: "https://api.torob.com/shop-api/v1/products/?cursor=cursor-1&page_size=25",
        method: "POST",
        body: JSON.stringify({ status: "no_problem" }),
      },
      {
        url: "https://api.torob.com/shop-api/v1/clicks/?date=2026-12-16&page=2&page_size=50",
        method: "GET",
        body: undefined,
      },
      {
        url: "https://api.torob.com/shop-api/v1/price-reports/?active_reports=active&page=3&page_size=20",
        method: "GET",
        body: undefined,
      },
    ]);
  });

  it("activates products, posts snake_case ids and writes an audit line after success", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        results: [
          { product_id: "p1", found: true },
          { product_id: "p2", found: false },
        ],
      }),
    );
    const entries: AuditEntry[] = [];

    const result = await setTorobProductsActive(
      auditStub(entries),
      configWith("t"),
      { productIds: ["p1", "p2"], active: true },
      actor,
    );

    expect(result.results).toHaveLength(2);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.torob.com/shop-api/v1/products/activate/");
    expect(JSON.parse(String(init.body))).toEqual({ product_ids: ["p1", "p2"] });
    expect(entries).toEqual([
      expect.objectContaining({
        adminUserId: "admin-1",
        action: "torob.products.activate",
        entityType: "TorobProduct",
        entityId: null,
        ip: "127.0.0.1",
        userAgent: "vitest",
        meta: { productIds: ["p1", "p2"], found: ["p1"] },
      }),
    ]);
  });

  it("does not write an audit line when Torob refuses the mutation", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ detail: "denied" }, 403));
    const entries: AuditEntry[] = [];

    await expect(
      setTorobProductsActive(
        auditStub(entries),
        configWith("t"),
        { productIds: ["p1"], active: false },
        actor,
      ),
    ).rejects.toMatchObject({ status: 502 });
    expect(entries).toHaveLength(0);
  });

  it("answers price reports and records the answer in the audit trail", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ answered_report_ids: [7] }));
    const entries: AuditEntry[] = [];

    await answerTorobPriceReports(
      auditStub(entries),
      configWith("t"),
      {
        reportIds: [7],
        status: "claimed_to_be_corrected",
        description: "قیمت به‌روز شد",
      },
      actor,
    );

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.torob.com/shop-api/v1/price-reports/answer/");
    expect(JSON.parse(String(init.body))).toEqual({
      report_ids: [7],
      status: "claimed_to_be_corrected",
      description: "قیمت به‌روز شد",
    });
    expect(entries).toEqual([
      expect.objectContaining({
        action: "torob.price_reports.answer",
        entityType: "TorobPriceReport",
        entityId: "7",
        meta: {
          reportIds: [7],
          status: "claimed_to_be_corrected",
          description: "قیمت به‌روز شد",
        },
      }),
    ]);
  });
});
