// The daily digest: compact enough to read on a phone, split only when Telegram would reject it.
//
// The message is formatted in one place so the scheduler never assembles prose in an interval
// callback. These tests pin the shape (one block per changed variant, old and new price plus the
// signed delta) and the sender's contract (token stays in the URL, never in an error).

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatPriceUpdateMessage,
  sendTelegramMessage,
  splitTelegramMessage,
} from "../src/price-watch/telegram.js";

const changes = [
  {
    productName: "اجاق گاز صفحه‌ای داتیس مدل DG-203",
    colorName: "مشکی",
    sku: "SKU-1",
    fromPrice: 26_396_000,
    toPrice: 26_800_000,
  },
  {
    productName: "هود دیواری لاویدا",
    colorName: "استیل",
    sku: "SKU-2",
    fromPrice: 12_000_000,
    toPrice: 11_500_000,
  },
];

describe("the price update message", () => {
  it("lists one block per changed variant with old price, new price and signed delta", () => {
    const text = formatPriceUpdateMessage(changes, new Date("2026-10-01T06:00:00.000Z"));

    expect(text).toContain("🔄 به‌روزرسانی خودکار قیمت‌ها");
    expect(text).toContain("۲ قیمت تغییر کرد:");
    expect(text).toContain("• اجاق گاز صفحه‌ای داتیس مدل DG-203 (مشکی)");
    expect(text).toContain("۲۶٬۳۹۶٬۰۰۰ تومان → ۲۶٬۸۰۰٬۰۰۰ تومان (+۴۰۴٬۰۰۰ تومان)");
    expect(text).toContain("• هود دیواری لاویدا (استیل)");
    expect(text).toContain("۱۲٬۰۰۰٬۰۰۰ تومان → ۱۱٬۵۰۰٬۰۰۰ تومان (-۵۰۰٬۰۰۰ تومان)");
  });

  it("omits the colour parentheses when a variant has no colour name", () => {
    const text = formatPriceUpdateMessage([{ ...changes[0]!, colorName: "" }]);
    expect(text).toContain("• اجاق گاز صفحه‌ای داتیس مدل DG-203\n");
  });

  it("splits on line boundaries when the digest exceeds Telegram's limit", () => {
    const long = Array.from({ length: 5 }, (_, index) => `line-${index}-${"x".repeat(15)}`).join("\n");
    const chunks = splitTelegramMessage(long, 40);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join("\n")).toBe(long);
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(40);
  });
});

describe("the Telegram sender", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the chat id and text to the bot endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendTelegramMessage({ botToken: "fake-token", chatId: "269524898" }, "hello");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.telegram.org/botfake-token/sendMessage");
    expect(JSON.parse(String(init.body))).toMatchObject({
      chat_id: "269524898",
      text: "hello",
      disable_web_page_preview: true,
    });
  });

  it("posts through a configured relay base when Telegram is filtered", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendTelegramMessage(
      { botToken: "fake-token", chatId: "269524898", apiBase: "http://100.64.0.7:18080/" },
      "hello",
    );

    expect(fetchMock.mock.calls[0]?.[0]).toBe("http://100.64.0.7:18080/botfake-token/sendMessage");
  });

  it("reports the HTTP failure without leaking the bot token", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ ok: false, description: "Unauthorized" }), { status: 401 }),
      ),
    );

    await expect(
      sendTelegramMessage({ botToken: "super-secret-token", chatId: "269524898" }, "hello"),
    ).rejects.toThrow("Telegram sendMessage failed: HTTP 401: Unauthorized");
    await expect(
      sendTelegramMessage({ botToken: "super-secret-token", chatId: "269524898" }, "hello"),
    ).rejects.not.toThrow(/super-secret-token/);
  });
});
