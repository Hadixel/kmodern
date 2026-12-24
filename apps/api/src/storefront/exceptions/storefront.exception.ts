import { HttpStatus } from "@nestjs/common";
import {
  GatewayException,
  NotFoundException,
} from "../../common/exceptions/gateway.exception.js";

/**
 * No such post, or one that was never published.
 *
 * A 404 and not an empty post, and the two are not the same answer. A draft that renders as a blank
 * article reads as a broken site rather than a page that does not exist, and an empty object handed
 * to a route that asks for `title` renders a heading-less page for the same reason. Throwing here is
 * what makes the storefront's own `notFound()` fire instead.
 */
export class PostNotFoundException extends NotFoundException {
  constructor() {
    super("مطلب مورد نظر پیدا نشد.");
  }
}

/**
 * Torob's Product API v3 refused a request body.
 *
 * The message is English because it is the string Torob's own `{ "error": "..." }` envelope carries
 * back to their crawler; this is a machine protocol, not a sentence a shopper reads.
 */
export class TorobV3BadRequestException extends GatewayException {
  constructor(message: string) {
    super(HttpStatus.BAD_REQUEST, message);
  }
}
