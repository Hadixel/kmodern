import { HttpStatus } from "@nestjs/common";
import { GatewayException } from "../../common/exceptions/gateway.exception.js";

/**
 * The gateway has no Torob Shop API token, so it cannot call Torob.
 *
 * 503 and not a 500: the panel page works as soon as the deployment sets `TOROB_API_TOKEN`, and the
 * sentence names the variable so whoever looks knows what to fix.
 */
export class TorobNotConfiguredException extends GatewayException {
  constructor() {
    super(
      HttpStatus.SERVICE_UNAVAILABLE,
      "توکن API ترب تنظیم نشده است. مقدار TOROB_API_TOKEN را در پیکربندی درگاه قرار دهید.",
    );
  }
}

/** Torob refused the token (401/403): revoked, wrong shop, or the user who created it left. */
export class TorobAuthException extends GatewayException {
  constructor() {
    super(
      HttpStatus.BAD_GATEWAY,
      "توکن API ترب پذیرفته نشد. توکن را در پنل ترب بررسی و دوباره تنظیم کنید.",
    );
  }
}

/** Torob's rate limit (5 requests per second per shop) was exceeded. */
export class TorobRateLimitException extends GatewayException {
  constructor() {
    super(
      HttpStatus.TOO_MANY_REQUESTS,
      "تعداد درخواست‌ها به ترب بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",
    );
  }
}

/** Torob could not be reached or answered with an unexpected failure. */
export class TorobUnavailableException extends GatewayException {
  constructor() {
    super(
      HttpStatus.BAD_GATEWAY,
      "ارتباط با API ترب برقرار نشد. کمی بعد دوباره تلاش کنید.",
    );
  }
}
