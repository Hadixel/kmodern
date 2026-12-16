// Which photo belongs to which colour variant.
//
// Variant images used to be assigned by sharing every image a product had with every variant, and
// falling back to the product's primary shot when a colour had none. Both are guesses that put a
// black appliance behind a steel colour swatch. This module is the one rule both the importer and
// the catalogue repair script use: an image belongs to a colour only when the image's own path says
// so — either the `variant-<token>` segment the image pipeline writes, or a colour word in the
// source filename (Persian or Latin). When nothing says so, the answer is no image, not a shared one.
//
// Where nothing names a colour and the product has no colour-tagged photo anywhere, the untagged
// shots are generic product photos: a single-variant product keeps them, and so does every variant
// of an entirely untagged product (clearing those would leave the product with no image at all).
// What is never trusted is an untagged image copied across colours on a product that does have
// colour-tagged photos of its own — that copy was a fallback. An image naming several colours is
// ambiguous and belongs to none.

export type ColorToken =
  | "black"
  | "white"
  | "gray"
  | "beige"
  | "steel"
  | "blue"
  | "red"
  | "green"
  | "brown"
  | "gold"
  | "pink";

interface ColorVocabulary {
  token: ColorToken;
  /** Persian words match as substrings; Latin words match on word boundaries. */
  persian: string[];
  latin: string[];
}

const COLOR_VOCABULARY: ColorVocabulary[] = [
  {
    token: "black",
    persian: ["مشکی", "سیاه"],
    latin: ["black", "meshki", "meski"],
  },
  {
    token: "white",
    persian: ["سفید", "الترا"],
    latin: ["white", "sefid", "sfid", "ultra"],
  },
  {
    token: "gray",
    persian: ["طوسی", "خاکستری"],
    latin: ["gray", "grey", "tousi", "tusi"],
  },
  {
    token: "beige",
    persian: ["کرم", "بژ"],
    latin: ["beige", "cream", "kerem"],
  },
  {
    token: "steel",
    persian: ["استیل", "نقره", "زنگ"],
    latin: ["steel", "stainless", "silver", "metal", "estil"],
  },
  { token: "blue", persian: ["آبی", "سرمه"], latin: ["blue", "navy"] },
  { token: "red", persian: ["قرمز"], latin: ["red"] },
  { token: "green", persian: ["سبز"], latin: ["green"] },
  { token: "brown", persian: ["قهوه"], latin: ["brown"] },
  { token: "gold", persian: ["طلایی"], latin: ["gold"] },
  { token: "pink", persian: ["صورتی"], latin: ["pink"] },
];

const LATIN_MATCHERS = new Map<ColorToken, RegExp[]>();
for (const entry of COLOR_VOCABULARY) {
  LATIN_MATCHERS.set(
    entry.token,
    entry.latin.map((word) => new RegExp(`(?:^|[^a-z])${escapeRegExp(word)}(?![a-z])`, "i")),
  );
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function tokensInText(value: string): Set<ColorToken> {
  const lower = value.toLocaleLowerCase("fa");
  const found = new Set<ColorToken>();
  for (const entry of COLOR_VOCABULARY) {
    if (entry.persian.some((word) => lower.includes(word))) {
      found.add(entry.token);
      continue;
    }
    const matchers = LATIN_MATCHERS.get(entry.token) ?? [];
    if (matchers.some((matcher) => matcher.test(lower))) found.add(entry.token);
  }
  return found;
}

/**
 * The canonical colour token for a variant's colour name (`مشکی`, `استیل`, `black`, …), or null
 * when the name does not name a colour this shop knows. Both `silver` and `steel` fold to `steel`:
 * the storefront has one steel finish, and the Datees shop writes some of its steel shots `silver`.
 */
export function canonicalColorToken(colorName: string): ColorToken | null {
  const tokens = tokensInText(safeDecode(colorName).trim());
  if (tokens.size !== 1) return null;
  return [...tokens][0] ?? null;
}

/**
 * Every colour an image path identifies. The `variant-<token>` directory is authoritative when
 * present (it is written by our own materialiser); otherwise the source filename's colour words
 * decide. An empty set means the file carries no colour information.
 */
export function imageColorTokens(image: string): Set<ColorToken> {
  const decoded = safeDecode(image);
  const variantSegment = decoded.match(/(?:^|\/)variant-([a-z0-9-]+)(?:\/|$)/i);
  if (variantSegment) {
    const token = canonicalColorToken(variantSegment[1] ?? "");
    if (token) return new Set([token]);
  }
  const withoutQuery = decoded.split(/[?#]/, 1)[0] ?? decoded;
  const filename = withoutQuery.split(/[\\/]/).pop() ?? withoutQuery;
  return tokensInText(filename);
}

/** True only when the image unambiguously carries this variant's colour. */
export function imageMatchesColor(image: string, colorName: string): boolean {
  const wanted = canonicalColorToken(colorName);
  if (!wanted) return false;
  const tokens = imageColorTokens(image);
  return tokens.size === 1 && tokens.has(wanted);
}

/**
 * Assign a product's source images to its colour variants.
 *
 * A multi-colour product only receives images that name that colour. A single-colour product also
 * keeps its untagged shots, since there is no other colour they could be mistaken for; an image
 * that names a different colour is still thrown out.
 */
export function assignImagesToColorVariants(
  images: string[],
  colors: string[],
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  const single = colors.length === 1;
  // A product whose source images carry no colour at all has only generic product shots; give
  // them to every colour (otherwise the product would have no image anywhere).
  const generic = images.every((image) => imageColorTokens(image).size === 0);
  for (const color of colors) {
    const wanted = canonicalColorToken(color);
    const unique: string[] = [];
    for (const image of images) {
      const tokens = imageColorTokens(image);
      const keep = generic
        ? true
        : single
          ? tokens.size === 0 || (tokens.size === 1 && wanted !== null && tokens.has(wanted))
          : tokens.size === 1 && wanted !== null && tokens.has(wanted);
      if (keep && !unique.includes(image)) unique.push(image);
    }
    result[color] = unique;
  }
  return result;
}

export interface VariantImageInput {
  id: string;
  colorName: string;
  images: string[];
}

export interface VariantImageRepair {
  id: string;
  colorName: string;
  before: string[];
  images: string[];
  removed: string[];
}

/**
 * The idempotent repair for an existing catalogue product's variants.
 *
 * 1. An image that names a colour belongs only to variants of that colour.
 * 2. An untagged image may stay only where it is assigned to exactly one variant (or where the
 *    product has one variant); a copy shared across colours was a fallback, not a mapping.
 * 3. An image naming several colours is ambiguous and belongs to none.
 */
export function repairVariantImages(variants: VariantImageInput[]): VariantImageRepair[] {
  // A product whose catalogue has no colour-tagged image at all only has generic manufacturer
  // shots. There is no colour mapping to correct there; clearing them leaves the product with no
  // image anywhere (card and gallery alike), so its existing assignments are left untouched.
  const genericProduct = variants.every((variant) =>
    variant.images.every((image) => imageColorTokens(image).size === 0),
  );
  const presence = new Map<string, number>();
  for (const variant of variants) {
    for (const image of new Set(variant.images)) {
      presence.set(image, (presence.get(image) ?? 0) + 1);
    }
  }

  return variants.map((variant) => {
    const wanted = canonicalColorToken(variant.colorName);
    const seen = new Set<string>();
    const images: string[] = [];
    for (const image of variant.images) {
      if (seen.has(image)) continue;
      seen.add(image);
      const tokens = imageColorTokens(image);
      let keep = false;
      if (genericProduct) {
        keep = true;
      } else if (variants.length === 1) {
        keep = tokens.size === 0 || (tokens.size === 1 && wanted !== null && tokens.has(wanted));
      } else if (tokens.size === 1) {
        keep = wanted !== null && tokens.has(wanted);
      } else if (tokens.size === 0) {
        keep = (presence.get(image) ?? 0) === 1;
      }
      if (keep) images.push(image);
    }
    const kept = new Set(images);
    return {
      id: variant.id,
      colorName: variant.colorName,
      before: variant.images,
      images,
      removed: variant.images.filter((image) => !kept.has(image)),
    };
  });
}
