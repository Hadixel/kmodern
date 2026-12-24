// Torob's seller panel, as the gateway serves it to the panel.
//
// Every function here is an outbound call to Torob's Shop API wrapped in the gateway's own
// exceptions, plus an audit line wherever the call changes something in the Torob shop. The token is
// configuration (`ConfigService.torobApiToken`), never a row: it is a secret created in the Torob
// panel and belongs beside the other deployment secrets, and a gateway without it answers 503 with a
// sentence naming the variable rather than pretending the shop has no products.
//
// The plain-function shape is `price-watch.service.ts`'s: Torob is not a dependency the container
// needs to inject, and a test can call a function with a stub client and a fixed token without
// booting a module.

import { ConfigService } from "../config/config.service.js";
import { writeAudit, type AuditClient } from "../common/audit.js";
import {
  TorobAuthException,
  TorobNotConfiguredException,
  TorobRateLimitException,
  TorobUnavailableException,
} from "./exceptions/torob.exception.js";
import * as torobApi from "./torob.client.js";
import type {
  AnswerTorobReportsDto,
  TorobClicksQueryDto,
  TorobPriceReportsQueryDto,
  TorobProductsQueryDto,
} from "./dto/torob.dto.js";

/** The operator and where they came from, for the audit columns. The controller decides it. */
export interface TorobActor {
  adminUserId: string;
  ip: string | null;
  userAgent: string | null;
}

function tokenOf(config: ConfigService): string {
  const token = config.torobApiToken;
  if (!token) throw new TorobNotConfiguredException();
  return token;
}

/**
 * One Torob call, translated.
 *
 * Torob's statuses are a small closed set: 401/403 means the token is wrong or revoked, 429 is the
 * five-per-second shop limit, and everything else is Torob being unavailable. `fetch` itself throws
 * on a timeout or a dead network, which is the same sentence as a 5xx.
 */
async function callTorob<T>(config: ConfigService, call: (token: string) => Promise<T>): Promise<T> {
  const token = tokenOf(config);
  try {
    return await call(token);
  } catch (error) {
    if (error instanceof torobApi.TorobApiError) {
      if (error.status === 401 || error.status === 403) throw new TorobAuthException();
      if (error.status === 429) throw new TorobRateLimitException();
      throw new TorobUnavailableException();
    }
    throw new TorobUnavailableException();
  }
}

/** The shop's status, balance-related counts and product summary. */
export function getTorobShop(config: ConfigService): Promise<torobApi.TorobShop> {
  return callTorob(config, torobApi.getShop);
}

/** One page of the shop's products as Torob currently sees them. */
export function listTorobProducts(
  config: ConfigService,
  query: TorobProductsQueryDto,
): Promise<torobApi.TorobProductList> {
  return callTorob(config, (token) =>
    torobApi.listProducts(token, {
      cursor: query.cursor,
      status: query.status,
      pageSize: query.size,
    }),
  );
}

/**
 * Activate or deactivate a batch of products in the Torob shop.
 *
 * One function with a flag rather than two near-identical bodies, so the audit action and the shape
 * it records cannot drift between the two directions. The audit line is written only after Torob
 * accepted the batch: a line for a call that failed would say the shop changed when it did not.
 */
export async function setTorobProductsActive(
  db: AuditClient,
  config: ConfigService,
  input: { productIds: string[]; active: boolean },
  actor: TorobActor,
): Promise<torobApi.TorobProductBatchResult> {
  const result = await callTorob(config, (token) =>
    input.active
      ? torobApi.activateProducts(token, input.productIds)
      : torobApi.deactivateProducts(token, input.productIds),
  );
  await writeAudit(db, {
    adminUserId: actor.adminUserId,
    action: input.active ? "torob.products.activate" : "torob.products.deactivate",
    entityType: "TorobProduct",
    entityId: input.productIds.length === 1 ? input.productIds[0] : null,
    ip: actor.ip,
    userAgent: actor.userAgent,
    meta: {
      productIds: input.productIds,
      found: result.results.filter((row) => row.found).map((row) => row.product_id),
    },
  });
  return result;
}

/** One day's clicks, as Torob reports them. */
export function getTorobClicks(
  config: ConfigService,
  query: TorobClicksQueryDto,
): Promise<torobApi.TorobClicksResponse> {
  return callTorob(config, (token) =>
    torobApi.getClicks(token, { date: query.date, page: query.page, pageSize: query.size }),
  );
}

/** Price reports shoppers filed against the shop's products. */
export function getTorobPriceReports(
  config: ConfigService,
  query: TorobPriceReportsQueryDto,
): Promise<torobApi.TorobPriceReportsResponse> {
  return callTorob(config, (token) =>
    torobApi.getPriceReports(token, {
      activeReports: query.activeReports,
      page: query.page,
      pageSize: query.size,
    }),
  );
}

/** Answer a batch of price reports, and record who answered them and how. */
export async function answerTorobPriceReports(
  db: AuditClient,
  config: ConfigService,
  body: AnswerTorobReportsDto,
  actor: TorobActor,
): Promise<{ answered_report_ids: number[] }> {
  const result = await callTorob(config, (token) =>
    torobApi.answerPriceReports(token, {
      reportIds: body.reportIds,
      status: body.status,
      description: body.description,
    }),
  );
  await writeAudit(db, {
    adminUserId: actor.adminUserId,
    action: "torob.price_reports.answer",
    entityType: "TorobPriceReport",
    entityId: body.reportIds.length === 1 ? String(body.reportIds[0]) : null,
    ip: actor.ip,
    userAgent: actor.userAgent,
    meta: {
      reportIds: body.reportIds,
      status: body.status,
      description: body.description ?? null,
    },
  });
  return result;
}
