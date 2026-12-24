// The Torob panel's routes.
//
// Every route is an operator's, so every one calls `requireAdmin` first. Reads are GETs so the
// panel's `readThrough` can serve them; the two that change the Torob shop (activate/deactivate and
// answering price reports) are POSTs and therefore covered by the global `OriginGuard` without
// restating it here.

import { Body, Controller, Get, Inject, Post, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "../auth/auth.service.js";
import { requireAdmin } from "../auth/identity.js";
import { ConfigService } from "../config/config.service.js";
import { DATA_CLIENT } from "../prisma/data-client.token.js";
import type { PrismaClient } from "../prisma/index.js";
import {
  AnswerTorobReportsDto,
  TorobClicksQueryDto,
  TorobPriceReportsQueryDto,
  TorobProductIdsDto,
  TorobProductsQueryDto,
} from "./dto/torob.dto.js";
import {
  answerTorobPriceReports,
  getTorobClicks,
  getTorobPriceReports,
  getTorobShop,
  listTorobProducts,
  setTorobProductsActive,
  type TorobActor,
} from "./torob.service.js";

@Controller("torob")
export class TorobController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
    @Inject(DATA_CLIENT) private readonly db: PrismaClient,
  ) {}

  @Get("shop")
  async shop(@Req() req: Request) {
    await requireAdmin(this.auth, req);
    return getTorobShop(this.config);
  }

  @Get("products")
  async products(@Req() req: Request, @Query() query: TorobProductsQueryDto) {
    await requireAdmin(this.auth, req);
    return listTorobProducts(this.config, query);
  }

  @Post("products/activate")
  async activate(@Req() req: Request, @Body() body: TorobProductIdsDto) {
    const admin = await requireAdmin(this.auth, req);
    return setTorobProductsActive(
      this.db,
      this.config,
      { productIds: body.productIds, active: true },
      actorOf(admin.id, req),
    );
  }

  @Post("products/deactivate")
  async deactivate(@Req() req: Request, @Body() body: TorobProductIdsDto) {
    const admin = await requireAdmin(this.auth, req);
    return setTorobProductsActive(
      this.db,
      this.config,
      { productIds: body.productIds, active: false },
      actorOf(admin.id, req),
    );
  }

  @Get("clicks")
  async clicks(@Req() req: Request, @Query() query: TorobClicksQueryDto) {
    await requireAdmin(this.auth, req);
    return getTorobClicks(this.config, query);
  }

  @Get("price-reports")
  async priceReports(@Req() req: Request, @Query() query: TorobPriceReportsQueryDto) {
    await requireAdmin(this.auth, req);
    return getTorobPriceReports(this.config, query);
  }

  @Post("price-reports/answer")
  async answerReports(@Req() req: Request, @Body() body: AnswerTorobReportsDto) {
    const admin = await requireAdmin(this.auth, req);
    return answerTorobPriceReports(this.db, this.config, body, actorOf(admin.id, req));
  }
}

/** The operator and where they came from, the same shape `price-watch.controller.ts` records. */
function actorOf(adminUserId: string, req: Request): TorobActor {
  const first = (value: string | string[] | undefined): string | null =>
    (Array.isArray(value) ? value[0] : value) ?? null;
  return {
    adminUserId,
    ip: first(req.headers["x-forwarded-for"]),
    userAgent: first(req.headers["user-agent"]),
  };
}
