// Telegram notifications for the daily price update.
//
// Plain functions over `fetch`, the same shape as `sms/kavenegar.ts`, `shipping/postex.ts` and
// `torob/torob.client.ts`: no framework, no token captured at import time, and a timeout so a slow
// Telegram does not keep the scheduled run open. The message formatter lives beside the sender so
// the "minimal diff" the owner receives is pinned by a test rather than assembled in an interval
// callback.

import { formatJalaliDateTime } from "@kmodern/contracts";
import { formatToman, toFaDigits } from "@kmodern/contracts/format";

const DEFAULT_BASE = "https://api.telegram.org";
const TIMEOUT_MS = 10_000;
/** Telegram's sendMessage limit is 4096 characters; leave room for the chunk splitter's joins. */
const MAX_MESSAGE_LENGTH = 3_900;

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  /** Optional relay/base URL (no trailing slash) for deployments where Telegram is filtered. */
  apiBase?: string;
}

export interface PriceChangeNotification {
  productName: string;
  colorName: string;
  sku: string;
  fromPrice: number;
  toPrice: number;
}

function signedDelta(amount: number): string {
  const sign = amount > 0 ? "+" : amount < 0 ? "-" : "";
  return `${sign}${formatToman(Math.abs(amount))}`;
}

/** A compact digest of the prices that actually moved, one two-line block per changed variant. */
export function formatPriceUpdateMessage(
  changes: readonly PriceChangeNotification[],
  at: Date = new Date(),
): string {
  const lines = [
    "🔄 به‌روزرسانی خودکار قیمت‌ها",
    `🕒 ${formatJalaliDateTime(at)}`,
    "",
    `${toFaDigits(changes.length)} قیمت تغییر کرد:`,
    "",
  ];
  for (const change of changes) {
    const delta = change.toPrice - change.fromPrice;
    const color = change.colorName.trim();
    lines.push(`• ${change.productName}${color ? ` (${color})` : ""}`);
    lines.push(
      `  ${formatToman(change.fromPrice)} → ${formatToman(change.toPrice)} (${signedDelta(delta)})`,
    );
  }
  return lines.join("\n");
}

/**
 * Split a long digest into Telegram-sized messages on line boundaries.
 *
 * Daily updates are normally a handful of lines; a catalogue-wide repricing can exceed the API's
 * 4096-character limit, and a message that was too long would be rejected after the prices had
 * already been applied. Splitting keeps every changed item in the notification instead of dropping
 * the tail or losing the whole message.
 */
export function splitTelegramMessage(text: string, maxLength = MAX_MESSAGE_LENGTH): string[] {
  if (text.length <= maxLength) return text ? [text] : [];
  const chunks: string[] = [];
  let current = "";
  for (const line of text.split("\n")) {
    if (line.length > maxLength) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      for (let offset = 0; offset < line.length; offset += maxLength) {
        chunks.push(line.slice(offset, offset + maxLength));
      }
      continue;
    }
    const next = current ? `${current}\n${line}` : line;
    if (next.length > maxLength) {
      if (current) chunks.push(current);
      current = line;
    } else {
      current = next;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/** Send one digest, chunked if needed. Throws only with the HTTP status/description, never the token. */
export async function sendTelegramMessage(
  cfg: TelegramConfig,
  text: string,
): Promise<{ messages: number }> {
  const base = (cfg.apiBase ?? DEFAULT_BASE).replace(/\/+$/, "");
  const chunks = splitTelegramMessage(text);
  for (const chunk of chunks) {
    const response = await fetch(`${base}/bot${cfg.botToken}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: cfg.chatId,
        text: chunk,
        disable_web_page_preview: true,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      let detail = "";
      try {
        const payload = (await response.json()) as { description?: unknown };
        if (typeof payload.description === "string") detail = `: ${payload.description}`;
      } catch {
        // The status is enough; an unreadable error body must not replace the real failure.
      }
      throw new Error(`Telegram sendMessage failed: HTTP ${response.status}${detail}`);
    }
  }
  return { messages: chunks.length };
}
