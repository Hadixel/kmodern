import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { BLOG_PAGE_SIZE } from "@kmodern/contracts";

/**
 * What the storefront's public reads accept and hand back.
 *
 * Only the two inbound shapes are classes, for the reason `content/dto/home.dto.ts` gives: the global
 * pipe validates the instance, and an interface erases at runtime. Everything below the classes is an
 * outbound type, which is only ever serialised.
 */

/**
 * How many posts the blog index asks for.
 *
 * The default is the shared page size (`BLOG_PAGE_SIZE` in `@kmodern/contracts`); the `@Max` below is
 * an outer memory guard on the inbound value, not a page size — the service clamps whatever arrives
 * to one page. A caller asking for a wider read still gets one page, not a wider one.
 */
export class PostListQueryDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  @Type(() => Number)
  limit: number = BLOG_PAGE_SIZE;

  /** Which page of the published posts, counting from one. */
  @IsOptional()
  @IsInt({ message: "شماره صفحه باید عدد صحیح باشد." })
  @Min(1, { message: "شماره صفحه باید بزرگ‌تر از صفر باشد." })
  @Max(100_000, { message: "شماره صفحه بیش از حد بزرگ است." })
  @Type(() => Number)
  page: number = 1;
}

/** Default and maximum page sizes for the Torob product feed. */
export const TOROB_DEFAULT_PAGE_SIZE = 100;
export const TOROB_MAX_PAGE_SIZE = 200;

/** Pagination parameters for the Torob products feed. */
export class TorobProductsQueryDto {
  @IsOptional()
  @IsInt({ message: "شماره صفحه باید عدد صحیح باشد." })
  @Min(1, { message: "شماره صفحه باید بزرگ‌تر از صفر باشد." })
  @Type(() => Number)
  page: number = 1;

  @IsOptional()
  @IsInt({ message: "تعداد محصولات در هر صفحه باید عدد صحیح باشد." })
  @Min(1, { message: "تعداد محصولات باید بزرگ‌تر از صفر باشد." })
  @Max(TOROB_MAX_PAGE_SIZE, { message: "تعداد محصولات در هر صفحه بیش از حد مجاز است." })
  @Type(() => Number)
  limit: number = TOROB_DEFAULT_PAGE_SIZE;
}

/** The slug identifying one post. A slug is a slug, and nothing else is a post read. */
export class PostSlugParamDto {
  @Matches(/^[a-z0-9][a-z0-9-]{0,79}$/i, { message: "شناسه مطلب معتبر نیست." })
  slug!: string;
}

/* ---------- navigation ---------- */

/**
 * The two menu locations and the two display modes, as the storefront's chrome names them.
 *
 * Restated rather than imported from the data tier's generated enums, because a client that imported
 * an enum out of the data tier would be importing the data tier — the thing this whole move exists to
 * stop. The values are the same three words the menu table stores.
 */
export type NavLocation = "HEADER" | "FOOTER" | "MOBILE";
export type NavDisplay = "DROPDOWN" | "MEGA";

export interface NavPromo {
  imageUrl: string;
  alt: string;
  href: string;
  newTab: boolean;
  heading?: string;
  subtext?: string;
}

export interface NavNode {
  id: string;
  label: string;
  href: string;
  newTab: boolean;
  display: NavDisplay;
  children: NavNode[];
  promos: NavPromo[];
}

export interface NavMenu {
  location: NavLocation;
  name: string;
  tree: NavNode[];
}

export interface StorefrontNav {
  menus: NavMenu[];
}

/* ---------- the footer's link groups ---------- */

/**
 * One footer link, already a finished href.
 *
 * A category entry is one of these too, with the category's name as its label: the footer draws both
 * the same way, and a second shape for the same list is a translation the chrome would have to undo.
 */
export interface FooterLink {
  href: string;
  label: string;
}

export interface StorefrontFooter {
  /**
   * The configured footer menu's own name. The Storefront now gives its quick-links group a fixed
   * concise heading instead of printing this as one, but the field stays in the wire shape for any
   * other reader of the same menu.
   */
  name: string | null;
  links: FooterLink[];
  categories: FooterLink[];
}

/* ---------- the blog ---------- */

export interface PostSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  coverImage: string | null;
  /** ISO 8601. A `Date` crosses JSON as a string, and the client formats it for the reader. */
  publishAt: string | null;
}

export interface PostDetail extends PostSummary {
  byline: string | null;
  /** The document with every product mention already resolved into a `productLink` node. */
  body: unknown;
}

export interface PostListRead {
  posts: PostSummary[];
  hasNextPage: boolean;
}

/* ---------- the sitemap ---------- */

export type SitemapFrequency = "daily" | "weekly" | "monthly";

/**
 * One sitemap row, with the base left off.
 *
 * The public address is a build-time setting of the storefront's own deployment, so the gateway cannot
 * know it and must not guess one. What the gateway does know is which kind of page this is, and the
 * change frequency and priority follow from that — so they travel with the entry and the client is
 * left with the one thing only it can do, which is to prefix its own host.
 */
export interface SitemapEntry {
  path: string;
  lastModified: string | null;
  changeFrequency: SitemapFrequency;
  priority: number;
}

export interface SitemapRead {
  entries: SitemapEntry[];
  /**
   * False when a section could not be read, in which case `missing` names which ones.
   *
   * This field is the whole reason the read degrades instead of failing. A sitemap missing entries
   * is indistinguishable from a shop that stopped selling things, and it is read by machines that
   * never complain — so a short sitemap has to be able to say so out loud.
   */
  complete: boolean;
  missing: string[];
}

/* ---------- the Torob product feed ---------- */

export interface TorobProductItem {
  title: string;
  product_id: string;
  page_url: string;
  price: number;
  old_price: number | null;
  availability: "instock" | "outofstock";
  image_url: string | null;
  category_name: string;
}

export interface TorobProductsResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: TorobProductItem[];
}

/* ---------- the Torob Product API v3 ---------- */

/** Torob fixes the page size of v3 at 100, in both page and cursor pagination. */
export const TOROB_V3_PAGE_SIZE = 100;

/** The sorting methods Torob v3 documents, and the only three the gateway accepts. */
export const TOROB_V3_SORTS = ["date_added_desc", "date_updated_desc", "product_id_desc"] as const;
export type TorobV3Sort = (typeof TOROB_V3_SORTS)[number];

/**
 * The storefront origin the gateway should emit URLs for.
 *
 * A query parameter rather than a field on the Torob body: the body is Torob's protocol and
 * `forbidNonWhitelisted` refuses anything else on it, while this is the storefront telling the
 * gateway which public host it was reached on.
 */
export class TorobV3QueryDto {
  @IsOptional()
  @IsString({ message: "baseUrl must be a string" })
  @MaxLength(300, { message: "baseUrl is too long" })
  @Matches(/^https?:\/\/[^\s]+$/i, { message: "baseUrl must be an http or https URL" })
  baseUrl?: string;
}

/**
 * One request body of Torob's Product API v3.
 *
 * Torob sends exactly one of four shapes: `page_urls`, `page_uniques`, `page` + `sort`, or `cursor` +
 * `sort`. The class pins the types and bounds of each field; the service decides which combination
 * is a valid request, because "exactly one mode" is a sentence about several fields at once. The
 * messages are English because they are returned verbatim in Torob's `{ "error": "..." }` envelope.
 */
export class TorobV3ProductsDto {
  @IsOptional()
  @IsArray({ message: "page_urls must be an array of URLs" })
  @ArrayMinSize(1, { message: "page_urls must contain at least one URL" })
  @ArrayMaxSize(1000, { message: "page_urls contains too many URLs" })
  @IsString({ each: true, message: "page_urls must contain only strings" })
  @MaxLength(1500, { each: true, message: "each page_url must be at most 1500 characters" })
  page_urls?: string[];

  @IsOptional()
  @IsArray({ message: "page_uniques must be an array of identifiers" })
  @ArrayMinSize(1, { message: "page_uniques must contain at least one identifier" })
  @ArrayMaxSize(1000, { message: "page_uniques contains too many identifiers" })
  @IsString({ each: true, message: "page_uniques must contain only strings" })
  @MaxLength(200, { each: true, message: "each page_unique must be at most 200 characters" })
  page_uniques?: string[];

  @IsOptional()
  @IsInt({ message: "page must be an integer" })
  @Min(1, { message: "page must be at least 1" })
  page?: number;

  @IsOptional()
  @IsIn(TOROB_V3_SORTS, {
    message: "sort must be one of date_added_desc, date_updated_desc or product_id_desc",
  })
  sort?: TorobV3Sort;

  @IsOptional()
  @IsString({ message: "cursor must be a string" })
  @MinLength(1, { message: "cursor must not be empty" })
  @MaxLength(200, { message: "cursor must be at most 200 characters" })
  cursor?: string;
}

export interface TorobV3Product {
  page_unique: string;
  page_url: string;
  product_group_id: string;
  title: string;
  subtitle: string | null;
  current_price: number;
  old_price: number | null;
  availability: boolean;
  category_name: string;
  image_links: string[];
  spec: Record<string, string>;
  short_desc: string | null;
  date_added: string;
  date_updated: string;
}

export interface TorobV3ProductsResponse {
  api_version: "torob_api_v3";
  current_page: number | null;
  total: number;
  max_pages: number | null;
  next_cursor: string | null;
  products: TorobV3Product[];
}
