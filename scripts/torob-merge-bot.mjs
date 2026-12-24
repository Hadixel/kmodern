#!/usr/bin/env node
// Torob crowdsource merge bot for the kmodern.ir shop.
//
// Finds shop base products that are not merged yet (seller_count 0), proposes a Torob base
// product for each from Torob's suggestions and public search, and submits ONLY exact matches.
// Ambiguous, color-conflicting, variant-conflicting or weak matches are left for a human.
//
// Usage:
//   pnpm torob:merge                 # scan and submit high-confidence matches (respects daily quota)
//   pnpm torob:merge --dry-run       # scan only, no writes
//   pnpm torob:merge --review        # show also review/no-match details for every product
//   pnpm torob:merge --product DG-850  # only the matching shop product (name/english/model/rk substring)
//   pnpm torob:merge --watch         # keep scanning every 10 minutes
//
// Auth:
//   Uses the logged-in Torob panel cookies from Firefox automatically, or set:
//   TOROB_COOKIE (raw cookie header), TOROB_CSRF (csrftoken), or TOROB_COOKIE_SQLITE / TOROB_FIREFOX_PROFILE.
//
// The bot never stores cookies in the repository and never retries a POST that may have succeeded.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const CS_BASE = "https://api.torob.com/matching/v2/cs";
const PUBLIC_SEARCH = "https://api.torob.com/v4/base-product/search/";
const DEFAULT_INSTANCE_ID = 175159;
const DEFAULT_SHOP_DOMAIN = "kmodern.ir";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";

const MODEL_KEYS = new Set([
  "مدل",
  "نام مدل",
  "مدل محصول",
  "مدل محصول اصلی",
  "مدل دستگاه",
  "مدل سری",
  "model",
]);

const GENERIC_TOKENS = new Set([
  // Persian product/category/color/format words that are not model names.
  "هود",
  "فر",
  "اجاق",
  "گاز",
  "برقی",
  "گازی",
  "توکار",
  "روکار",
  "رومیزی",
  "رو",
  "میزی",
  "دیواری",
  "مورب",
  "مخفی",
  "آسانسوری",
  "شومینه",
  "شومینه‌ای",
  "صفحه",
  "صفحه‌ای",
  "شیشه",
  "شیشه‌ای",
  "استیل",
  "مشکی",
  "سفید",
  "طوسی",
  "خاکستری",
  "نقره",
  "نقره‌ای",
  "سیلور",
  "بژ",
  "کرم",
  "شامپاینی",
  "طلایی",
  "قرمز",
  "آبی",
  "سبز",
  "مدل",
  "سری",
  "نوع",
  "رنگ",
  "سایز",
  "سانتی‌متر",
  "سانتیمتر",
  "سانتی",
  "لیتر",
  "لیتری",
  "ظرفیت",
  "شعله",
  "یک",
  "دو",
  "سه",
  "چهار",
  "پنج",
  "شش",
  "دوسبد",
  "سبد",
  "سرخ",
  "کن",
  "هواپز",
  "مایکروویو",
  "ماکروویو",
  "سینک",
  "ظرفشویی",
  "دولگن",
  "توستر",
  "اون",
  "بخارپز",
  "فرمان",
  "صوتی",
  "هوشمند",
  "الکتریکی",
  "المنتی",
  "سرامیکی",
  "القایی",
  "صفحه",
  "لمسی",
  "دیجیتال",
  "داتیس",
  // English stop words.
  "datees",
  "datis",
  "black",
  "white",
  "silver",
  "steel",
  "gray",
  "grey",
  "glass",
  "gas",
  "stove",
  "oven",
  "electric",
  "built",
  "in",
  "tabletop",
  "desktop",
  "wall",
  "hidden",
  "hood",
  "dishwasher",
  "sink",
  "microwave",
  "toaster",
  "fryer",
  "air",
  "model",
  "series",
  "color",
  "size",
  "liter",
  "cm",
  "ultra",
  "pro",
  "plus",
  "max",
]);

const COLOR_PATTERNS = [
  ["black", ["مشکی", "مشکى", "ذغالی", "زغالی", "black"]],
  ["white", ["سفید", "white"]],
  ["steel", ["استیل", "سیلور", "نقره", "نقره‌ای", "steel", "silver", "stainless"]],
  ["gray", ["طوسی", "خاکستری", "gray", "grey"]],
  ["beige", ["بژ", "شامپاینی", "کرم", "cream", "beige"]],
  ["gold", ["طلایی", "gold"]],
  ["red", ["قرمز", "red"]],
  ["blue", ["آبی", "blue"]],
  ["green", ["سبز", "green"]],
  ["bronze", ["برنز", "مسی", "bronze", "copper"]],
  ["pink", ["صورتی", "pink"]],
  ["orange", ["نارنجی", "orange"]],
  ["brown", ["قهوه‌ای", "قهوه ای", "brown"]],
];

const BRAND_ALIASES = [{ key: "datees", patterns: ["داتیس", "datees", "datis"] }];

export function toAsciiDigits(value) {
  return String(value ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

export function normalizeText(value) {
  return toAsciiDigits(value)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/ة/g, "ه")
    .replace(/[\u200c\u200e\u200f\u202a-\u202e]/g, " ")
    .replace(/[‐‑‒–—−]/g, "-")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function parseSpecs(raw) {
  const flat = {};
  const put = (key, value) => {
    const k = String(key ?? "").trim();
    if (!k) return;
    const v = String(value ?? "").trim();
    if (!(k in flat) || !flat[k]) flat[k] = v;
  };
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw || "{}") : raw;
    if (parsed && typeof parsed === "object") {
      if (Array.isArray(parsed.headers)) {
        for (const header of parsed.headers) {
          for (const item of header.specs || []) {
            if (item && item.key != null) put(item.key, item.value);
          }
        }
      }
      if (parsed.specs && !Array.isArray(parsed.headers)) {
        for (const item of parsed.specs) {
          if (item && item.key != null) put(item.key, item.value);
        }
      }
    }
  } catch {
    // Ignore malformed specs; other signals still apply.
  }
  return flat;
}

function parseMemberSpec(raw) {
  if (!raw) return {};
  try {
    const value = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [String(k).trim(), String(v ?? "").trim()]),
      );
    }
  } catch {
    // Ignore.
  }
  return {};
}

export function getOwnMember(detail, instanceId, shopDomain) {
  const members = detail?.members || [];
  return (
    members.find(
      (m) =>
        m?.shop &&
        ((instanceId != null && Number(m.shop.id) === Number(instanceId)) ||
          (shopDomain && m.shop.domain === shopDomain)),
    ) || null
  );
}

export function extractSpecs(detail, { instanceId, shopDomain, own = false } = {}) {
  const flat = parseSpecs(detail?.structural_specs);
  const ownMember = own ? getOwnMember(detail, instanceId, shopDomain) : null;
  if (ownMember) {
    for (const [k, v] of Object.entries(parseMemberSpec(ownMember.spec))) {
      // The shop's own feed spec is authoritative for our product.
      if (k && v) flat[k] = v;
    }
  } else if (!Object.keys(flat).length) {
    for (const member of detail?.members || []) {
      const entries = Object.entries(parseMemberSpec(member?.spec));
      if (entries.length) {
        for (const [k, v] of entries) if (k && v && !(k in flat)) flat[k] = v;
        break;
      }
    }
  }
  return flat;
}

function extractCodesFromText(text, add) {
  const t = normalizeText(text);
  let match;
  const forward = /(?:^|[^a-z0-9])([a-z]{1,6})[ -_]?(\d{2,4})([a-z]{1,2})?(?=$|[^a-z0-9])/gi;
  while ((match = forward.exec(t))) {
    const prefix = match[1].toLowerCase();
    if (
      [
        "datees",
        "datis",
        "size",
        "liter",
        "model",
        "series",
        "in",
        "to",
        "of",
        "for",
        "with",
        "and",
        "led",
        "tft",
      ].includes(prefix)
    )
      continue;
    add(prefix + match[2] + (match[3] || "").toLowerCase());
  }
  const reversed = /(?:^|[^a-z0-9])(\d{2,4})[-_]([a-z]{1,6})(?=$|[^a-z0-9])/gi;
  while ((match = reversed.exec(t))) {
    const prefix = match[2].toLowerCase();
    if (prefix === "datees" || prefix === "datis") continue;
    add(prefix + match[1]);
  }
}

function extractNumericModel(text, add) {
  const t = normalizeText(text);
  for (const token of t.split(/[^a-z0-9]+/)) {
    if (/^\d{3,4}$/.test(token)) add(token);
  }
}

export function extractModelInfo(detail, specs) {
  const codes = new Set();
  const modelNames = new Set();
  const addCode = (code) => {
    if (code) codes.add(code);
  };

  const scanField = (value) => {
    const before = new Set(codes);
    extractCodesFromText(value, addCode);
    // Only add a pure number when the field did not contain an alphanumeric model code.
    if (codes.size === before.size) extractNumericModel(value, addCode);
  };

  for (const [key, value] of Object.entries(specs || {})) {
    if (!value) continue;
    const k = normalizeText(key);
    if (!MODEL_KEYS.has(k)) continue;
    scanField(value);
    // Add model-name words from the model field.
    for (const token of normalizeText(value).split(/[^a-z0-9\u0600-\u06FF]+/)) {
      if (token.length >= 3 && !/^\d+$/.test(token) && !GENERIC_TOKENS.has(token)) {
        modelNames.add(token);
      }
    }
  }

  for (const field of [detail?.persian_name, detail?.english_name]) {
    if (!field) continue;
    extractCodesFromText(field, addCode);
  }

  // Pure numeric model in the title, e.g. "مدل 203" or English "Datees 203".
  const titleText = normalizeText(`${detail?.persian_name || ""} ${detail?.english_name || ""}`);
  const titleModel = titleText.match(/(?:مدل|model)\s*[-:]?\s*(\d{3,4})(?=$|[^0-9])/);
  if (titleModel) addCode(titleModel[1]);
  const englishModel = normalizeText(detail?.english_name || "").match(
    /\b(?:datees|datis)\s+(\d{3,4})(?=$|[^0-9])/,
  );
  if (englishModel) addCode(englishModel[1]);

  // Model names: English name and title words that are not generic category/color words.
  const nameSources = [detail?.english_name, detail?.persian_name];
  for (const field of nameSources) {
    if (!field) continue;
    for (const token of normalizeText(field).split(/[^a-z0-9\u0600-\u06FF]+/)) {
      if (token.length < 3) continue;
      if (/^\d+$/.test(token)) continue;
      if (GENERIC_TOKENS.has(token)) continue;
      // Skip code-like tokens (dg203 etc.) and common Persian grammar fragments.
      if (/^[a-z]+\d+[a-z]*$/.test(token)) continue;
      modelNames.add(token);
    }
  }

  return {
    codes: [...codes],
    modelNames: [...modelNames],
    ultra: /\bultra\b|اولترا/.test(
      normalizeText(
        `${detail?.persian_name || ""} ${detail?.english_name || ""} ${specs?.["مدل"] || ""}`,
      ),
    ),
    text: titleText,
  };
}

function parseCode(code) {
  const m = String(code).match(/^([a-z]*)(\d+)([a-z]*)$/);
  if (!m) return null;
  return { prefix: m[1], digits: m[2], suffix: m[3], raw: code };
}

export function compareModel(ourModel, candModel) {
  let exact = false;
  let digitMatch = false;
  let weakDigitMatch = false;
  let suffixMismatch = false;

  for (const oc of ourModel.codes) {
    for (const cc of candModel.codes) {
      if (oc === cc) {
        exact = true;
        continue;
      }
      const a = parseCode(oc);
      const b = parseCode(cc);
      if (!a || !b || a.digits !== b.digits) continue;
      if (a.prefix && b.prefix && a.prefix !== b.prefix) continue;
      if (a.suffix !== b.suffix) {
        if (a.prefix === b.prefix || !a.prefix || !b.prefix) suffixMismatch = true;
        continue;
      }
      if (!a.prefix && b.prefix) digitMatch = true;
      else if (a.prefix && !b.prefix) weakDigitMatch = true;
      else if (a.prefix === b.prefix) exact = true;
    }
  }

  const sharedNames = ourModel.modelNames.filter((name) => candModel.modelNames.includes(name));
  const nameMatch = sharedNames.length > 0;

  let strength = null;
  if (exact) strength = "exact";
  else if (digitMatch) strength = "digit";
  else if (nameMatch) strength = "name";
  else if (weakDigitMatch) strength = "weak";

  return {
    matched: strength !== null && strength !== "weak",
    strength,
    exact,
    digitMatch,
    weakDigitMatch,
    nameMatch,
    suffixMismatch: suffixMismatch && !exact && !digitMatch,
    sharedNames,
  };
}

export function extractBrandInfo(detail, specs) {
  const rawParts = [
    detail?.brand_name,
    detail?.brand,
    specs?.["برند"],
    specs?.["برند محصول اصلی"],
  ].filter((v) => v != null && String(v).trim() !== "");
  const explicit = rawParts.some((v) => !/شناسایی نشده|not detected/i.test(String(v)));
  const source = normalizeText(
    [
      ...rawParts.filter((v) => !/شناسایی نشده|not detected/i.test(String(v))),
      detail?.persian_name,
      detail?.english_name,
    ].join(" "),
  );
  const tokens = new Set();
  for (const alias of BRAND_ALIASES) {
    if (alias.patterns.some((p) => source.includes(normalizeText(p)))) tokens.add(alias.key);
  }
  for (const word of source.split(/[^a-z0-9\u0600-\u06FF]+/)) {
    if (word.length >= 3 && /^[a-z]+$/.test(word) && !GENERIC_TOKENS.has(word)) tokens.add(word);
  }
  // Keep Persian brand names from the explicit brand field only.
  if (explicit) {
    for (const part of rawParts) {
      if (/شناسایی نشده|not detected/i.test(String(part))) continue;
      for (const word of normalizeText(part).split(/[^a-z0-9\u0600-\u06FF]+/)) {
        if (word.length >= 3 && !GENERIC_TOKENS.has(word)) tokens.add(word);
      }
    }
  }
  return { explicit, tokens: [...tokens], text: source };
}

export function brandsCompatible(ourBrand, candBrand) {
  if (!ourBrand.tokens.length) return { ok: true, reason: "برند ما نامشخص است" };
  if (!candBrand.explicit) {
    const titleMatch = ourBrand.tokens.some((t) => candBrand.text.includes(t));
    return titleMatch ? { ok: true, reason: "" } : { ok: false, reason: "برند نامزد مشخص نیست" };
  }
  const overlap = ourBrand.tokens.some((t) => candBrand.tokens.includes(t));
  return overlap ? { ok: true, reason: "" } : { ok: false, reason: "برند متفاوت" };
}

function stripAccentColors(text) {
  let t = text;
  t = t.replace(
    /(ولوم|دستگیره|پایه|پنجه|شیر|ترموکوپل|محفظه|رینگ|قاب)\s+(طلایی|نقره‌ای|نقره|استیل|سیلور|مشکی|سفید)/g,
    "$1",
  );
  t = t.replace(/دستگیره\s*\([^)]*\)/g, "دستگیره");
  return t;
}

function colorsInText(text) {
  const t = normalizeText(stripAccentColors(normalizeText(text)));
  const found = [];
  for (const [name, words] of COLOR_PATTERNS) {
    if (words.some((w) => t.includes(normalizeText(w)))) found.push(name);
  }
  return found;
}

export function extractColors(detail, specs) {
  const titleColors = colorsInText(`${detail?.persian_name || ""} ${detail?.english_name || ""}`);
  const specColors = [];
  for (const [key, value] of Object.entries(specs || {})) {
    const k = normalizeText(key);
    if (!["رنگ", "رنگ محصول", "رنگ بدنه", "رنگ ظاهری", "color"].includes(k)) continue;
    const raw = normalizeText(value);
    // "در دو رنگ مشکی و سفید" describes options, not the color of this product.
    if (/دو رنگ|در دو رنگ|رنگ بندی|رنگ های|رنگها|تنوع رنگ/.test(raw)) continue;
    const found = colorsInText(value);
    if (found.length > 1 && /\sو\s/.test(raw)) continue;
    specColors.push(...found);
  }
  // A product title names the actual selling variant; specs often list color options.
  if (titleColors.length) return { colors: [...new Set(titleColors)], source: "title" };
  if (specColors.length) return { colors: [...new Set(specColors)], source: "spec" };
  return { colors: [], source: "none" };
}

function persianWordToNumber(word) {
  const map = {
    یک: 1,
    دو: 2,
    سه: 3,
    چهار: 4,
    پنج: 5,
    شش: 6,
    هفت: 7,
    هشت: 8,
    نه: 9,
    ده: 10,
  };
  if (map[word]) return map[word];
  return /^\d+$/.test(word) ? Number(word) : null;
}

export function extractVariants(detail, specs) {
  const allSpecsText = Object.values(specs || {}).join(" ");
  const text = normalizeText(
    `${detail?.persian_name || ""} ${detail?.english_name || ""} ${specs?.["مدل"] || ""} ${specs?.["نام مدل"] || ""} ${allSpecsText}`,
  );
  const burners = [];
  const burnerRe = /(یک|دو|سه|چهار|پنج|شش|[1-6])\s*شعله/g;
  let m;
  while ((m = burnerRe.exec(text))) {
    const n = persianWordToNumber(m[1]);
    if (n) burners.push(n);
  }
  const liters = [];
  const literRe = /(?:ظرفیت|حجم(?:\s*فر)?|فر)\s*(\d{2,3})\s*لیتر|(\d{2,3})\s*لیتر/g;
  while ((m = literRe.exec(text))) {
    const n = Number(m[1] || m[2]);
    if (n >= 10 && n <= 200) liters.push(n);
  }
  const orientation = [];
  if (/\bراست\b|\bleft\b|\bright\b/.test(text) && /راست|چپ|left|right/.test(text)) {
    if (/راست|right/.test(text)) orientation.push("right");
    if (/چپ|left/.test(text)) orientation.push("left");
  }
  return {
    ultra: /\bultra\b|اولترا/.test(text),
    burners: [...new Set(burners)],
    liters: [...new Set(liters)],
    orientation: [...new Set(orientation)],
  };
}

export function extractDimensions(detail, specs) {
  const sources = [
    detail?.persian_name,
    detail?.english_name,
    ...Object.entries(specs || {})
      .filter(([k]) => /ابعاد|dimension/i.test(String(k)))
      .map(([, v]) => v),
  ];
  for (const source of sources) {
    if (!source) continue;
    const t = normalizeText(source);
    const m = t.match(
      /(\d+(?:\.\d+)?)\s*(?:[*x×]|در)\s*(\d+(?:\.\d+)?)(?:\s*(?:[*x×])\s*(\d+(?:\.\d+)?))?/,
    );
    if (m) {
      const dims = [m[1], m[2], m[3]]
        .filter(Boolean)
        .map(Number)
        .sort((a, b) => a - b);
      if (dims.length >= 2) return dims;
    }
  }
  return [];
}

function dimensionsConflict(a, b) {
  if (!a.length || !b.length || a.length !== b.length) return false;
  let maxDiff = 0;
  for (let i = 0; i < a.length; i++) maxDiff = Math.max(maxDiff, Math.abs(a[i] - b[i]));
  return maxDiff > 5;
}

export function buildProductProfile(detail, { instanceId, shopDomain, own = false } = {}) {
  const specs = extractSpecs(detail, { instanceId, shopDomain, own });
  return {
    detail,
    specs,
    category: normalizeText(detail?.category_name || ""),
    brand: extractBrandInfo(detail, specs),
    colors: extractColors(detail, specs),
    model: extractModelInfo(detail, specs),
    variants: extractVariants(detail, specs),
    dimensions: extractDimensions(detail, specs),
  };
}

export function evaluateCandidate(ourProfile, candidateDetail, { instanceId, shopDomain } = {}) {
  const cand = buildProductProfile(candidateDetail, { instanceId, shopDomain, own: false });
  const reasons = [];
  let hardReject = false;

  if (!cand.category || cand.category !== ourProfile.category) {
    hardReject = true;
    reasons.push("دسته‌بندی متفاوت");
  }

  const brandResult = brandsCompatible(ourProfile.brand, cand.brand);
  if (!brandResult.ok) {
    hardReject = true;
    reasons.push(brandResult.reason);
  }

  const modelCmp = compareModel(ourProfile.model, cand.model);
  if (!modelCmp.matched) {
    hardReject = true;
    const possibleSuffix =
      modelCmp.suffixMismatch || modelCmp.weakDigitMatch ? " (نزدیک ولی ناقص)" : "";
    reasons.push(`مدل یکسان نیست${possibleSuffix}`);
  }

  const ourColors = ourProfile.colors.colors;
  const candColors = cand.colors.colors;
  const colorConflict =
    ourColors.length > 0 && candColors.length > 0 && !ourColors.some((c) => candColors.includes(c));
  if (colorConflict) {
    hardReject = true;
    reasons.push(`رنگ متفاوت (${ourColors.join("/")} در برابر ${candColors.join("/")})`);
  }
  const colorMatch = ourColors.some((c) => candColors.includes(c));

  if (ourProfile.variants.ultra !== cand.variants.ultra) {
    hardReject = true;
    reasons.push("نسخه Ultra متفاوت است");
  }
  if (
    ourProfile.variants.burners.length &&
    cand.variants.burners.length &&
    !ourProfile.variants.burners.some((n) => cand.variants.burners.includes(n))
  ) {
    hardReject = true;
    reasons.push("تعداد شعله متفاوت");
  }
  if (
    ourProfile.variants.liters.length &&
    cand.variants.liters.length &&
    !ourProfile.variants.liters.some((n) => cand.variants.liters.includes(n))
  ) {
    hardReject = true;
    reasons.push("ظرفیت متفاوت");
  }
  if (
    ourProfile.variants.orientation.length &&
    cand.variants.orientation.length &&
    !ourProfile.variants.orientation.some((x) => cand.variants.orientation.includes(x))
  ) {
    hardReject = true;
    reasons.push("جهت چپ/راست متفاوت");
  }
  if (modelCmp.suffixMismatch) {
    hardReject = true;
    reasons.push("پسوند مدل متفاوت است");
  }
  if (dimensionsConflict(ourProfile.dimensions, cand.dimensions)) {
    hardReject = true;
    reasons.push("ابعاد متفاوت است");
  }

  const sellers = Number(candidateDetail.seller_count || 0);
  let score = 0;
  if (modelCmp.strength === "exact") score += 100;
  else if (modelCmp.strength === "digit") score += 85;
  else if (modelCmp.strength === "name") score += 75;
  else if (modelCmp.strength === "weak") score += 35;
  score += 20; // category already matched for eligible candidates
  if (brandResult.ok) score += 10;
  if (colorMatch) score += 15;
  else if (!ourColors.length || !candColors.length) score += 3;
  if (modelCmp.sharedNames.length) score += 5;
  score += Math.min(Math.max(sellers, 0), 200) / 5;

  const dimsMatch =
    ourProfile.dimensions.length &&
    cand.dimensions.length &&
    !dimensionsConflict(ourProfile.dimensions, cand.dimensions);
  if (dimsMatch) score += 8;

  return {
    detail: candidateDetail,
    randomKey: candidateDetail.random_key,
    name: candidateDetail.persian_name || "",
    englishName: candidateDetail.english_name || "",
    sellers,
    category: candidateDetail.category_name || "",
    colors: candColors,
    modelStrength: modelCmp.strength,
    modelMatch: modelCmp,
    colorMatch,
    colorConflict,
    ourHasColor: ourColors.length > 0,
    dimensionsMatch: Boolean(dimsMatch),
    hardReject,
    reasons,
    score: Math.round(score * 10) / 10,
  };
}

export function selectWinner(evaluations) {
  const eligible = evaluations
    .filter((e) => !e.hardReject && e.modelStrength && e.modelStrength !== "weak")
    .sort((a, b) => b.score - a.score || b.sellers - a.sellers);

  if (!eligible.length) {
    const rejected = evaluations
      .filter((e) => e.hardReject)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((e) => ({ name: e.name, randomKey: e.randomKey, reasons: e.reasons, score: e.score }));
    return {
      status: "NO_MATCH",
      chosen: null,
      alternatives: rejected,
      reason: "نامزد مطمئنی پیدا نشد",
    };
  }

  const top = eligible[0];
  const second = eligible[1];
  if (top.ourHasColor && !top.colorMatch && top.colors.length === 0) {
    const popularCanonical = top.sellers >= 50;
    const dimensionConfirmed = top.sellers >= 10 && top.dimensionsMatch;
    if (!popularCanonical && !dimensionConfirmed) {
      return {
        status: "REVIEW",
        chosen: null,
        top,
        alternatives: eligible.slice(1, 4),
        reason: "رنگ نامزد مشخص نیست و فروشنده/ابعاد کافی برای تأیید ندارد",
      };
    }
  }
  if (second) {
    const bothStrong = second.modelStrength === top.modelStrength;
    const close = top.score - second.score < 12;
    const dominant = top.sellers >= Math.max(3, second.sellers * 3);
    if (bothStrong && close && !dominant) {
      return {
        status: "REVIEW",
        chosen: null,
        top,
        alternatives: eligible.slice(1, 4),
        reason: `چند نامزد مشابه: ${top.name} (${top.sellers} فروشنده) در برابر ${second.name} (${second.sellers} فروشنده)`,
      };
    }
  }

  // Missing color is neutral, but a model-name-only match with no color signal is riskier.
  if (top.modelStrength === "name" && !top.colorMatch && top.colors.length === 0) {
    return {
      status: "REVIEW",
      chosen: null,
      top,
      alternatives: eligible.slice(1, 4),
      reason: "تطابق فقط بر اساس نام مدل و بدون رنگ است",
    };
  }

  return {
    status: "SAFE",
    chosen: top,
    alternatives: eligible.slice(1, 4),
    reason: "",
  };
}

// ---------------------------- Torob transport ----------------------------

let cachedAuth = null;

function firefoxProfileDirs() {
  const home = os.homedir();
  const roots = [];
  if (process.env.APPDATA)
    roots.push(path.join(process.env.APPDATA, "Mozilla", "Firefox", "Profiles"));
  if (process.platform === "darwin") {
    roots.push(path.join(home, "Library", "Application Support", "Firefox", "Profiles"));
  } else if (process.platform !== "win32") {
    roots.push(path.join(home, ".mozilla", "firefox"));
  }
  return roots.flatMap((root) => {
    try {
      return fs
        .readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => path.join(root, entry.name));
    } catch {
      return [];
    }
  });
}

function readFirefoxCookies(profileDir) {
  const source = path.join(profileDir, "cookies.sqlite");
  if (!fs.existsSync(source)) return null;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "torob-cookies-"));
  const dest = path.join(tempDir, "cookies.sqlite");
  try {
    fs.copyFileSync(source, dest);
    for (const suffix of ["-wal", "-shm"]) {
      const extra = source + suffix;
      if (fs.existsSync(extra)) {
        try {
          fs.copyFileSync(extra, dest + suffix);
        } catch {
          // A locked WAL is fine; the main DB still holds most rows.
        }
      }
    }
    const db = new DatabaseSync(dest);
    const now = Date.now();
    const rows = db
      .prepare(
        "select host,name,value,expiry,path,isSecure from moz_cookies where host in ('.torob.com','api.torob.com','panel.torob.com','torob.com')",
      )
      .all()
      .filter((row) => !row.expiry || row.expiry > now);
    db.close();
    if (!rows.length) return null;
    const applicable = rows.filter(
      (row) =>
        row.host === "api.torob.com" || row.host === ".torob.com" || row.host === "torob.com",
    );
    if (!applicable.length) return null;
    const cookieHeader = applicable.map((row) => `${row.name}=${row.value}`).join("; ");
    const csrf = rows.find((row) => row.name === "csrftoken")?.value || "";
    if (!cookieHeader || !csrf) return null;
    return { cookieHeader, csrf };
  } finally {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors.
    }
  }
}

export function loadAuth() {
  if (cachedAuth) return cachedAuth;
  if (process.env.TOROB_COOKIE) {
    cachedAuth = {
      cookieHeader: process.env.TOROB_COOKIE,
      csrf: process.env.TOROB_CSRF || "",
    };
    return cachedAuth;
  }
  const sqliteCandidates = [];
  if (process.env.TOROB_COOKIE_SQLITE) {
    sqliteCandidates.push(path.dirname(process.env.TOROB_COOKIE_SQLITE));
  }
  if (process.env.TOROB_FIREFOX_PROFILE)
    sqliteCandidates.unshift(process.env.TOROB_FIREFOX_PROFILE);
  sqliteCandidates.push(...firefoxProfileDirs());
  for (const profile of sqliteCandidates) {
    try {
      const auth = readFirefoxCookies(profile);
      if (auth) {
        cachedAuth = auth;
        return auth;
      }
    } catch {
      // Try next profile.
    }
  }
  throw new Error(
    "کوکی‌های پنل توراب پیدا نشد. در فایرفاکس وارد panel.torob.com شوید یا TOROB_COOKIE و TOROB_CSRF را تنظیم کنید.",
  );
}

async function requestJson(url, { method = "GET", body, auth = true } = {}) {
  const headers = {
    accept: "application/json, text/plain, */*",
    "user-agent": USER_AGENT,
    origin: "https://panel.torob.com",
    referer: "https://panel.torob.com/",
  };
  if (auth) {
    const { cookieHeader, csrf } = loadAuth();
    headers.cookie = cookieHeader;
    if (csrf) headers["x-csrftoken"] = csrf;
    if (method !== "GET" && method !== "HEAD") headers["x-requested-with"] = "XMLHttpRequest";
  }
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // Keep raw text for error messages.
  }
  return { status: response.status, ok: response.ok, json, text };
}

async function csGet(pathname, query = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query))
    if (v !== undefined && v !== null) params.set(k, String(v));
  const url = `${CS_BASE}${pathname}${params.size ? `?${params.toString()}` : ""}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await requestJson(url);
    if (res.ok) {
      if (res.json == null) throw new Error(`پاسخ نامعتبر از توراب: ${pathname}`);
      return res.json;
    }
    if (res.status === 429 || res.status >= 500) {
      await sleep(1500 * (attempt + 1));
      continue;
    }
    const err = new Error(`HTTP ${res.status} ${pathname}: ${res.text.slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  throw new Error(`درخواست GET ناموفق ماند: ${pathname}`);
}

async function csPost(pathname, body) {
  const url = `${CS_BASE}${pathname}`;
  const res = await requestJson(url, { method: "POST", body });
  return res;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchShopInfo(instanceId) {
  return csGet("/shop/info/", { instance_id: instanceId });
}

async function fetchShopProducts(instanceId) {
  const all = [];
  for (let page = 1; page < 50; page++) {
    const data = await csGet("/search/", {
      instance_id: instanceId,
      shop: instanceId,
      page,
      page_size: 100,
    });
    const results = data.results || [];
    all.push(...results);
    const total = Number(data.total ?? all.length);
    if (!results.length || all.length >= total) break;
    await sleep(120);
  }
  return all;
}

async function fetchShopRequests(instanceId) {
  const all = [];
  for (let page = 1; page < 100; page++) {
    const data = await csGet("/pairwise/requests/shop/", { instance_id: instanceId, page });
    const results = data.results || [];
    all.push(...results);
    const total = Number(data.count ?? all.length);
    if (!results.length || all.length >= total || !data.next) break;
    await sleep(120);
  }
  return all;
}

async function fetchSuggestions(instanceId, randomKey) {
  const data = await csGet("/suggestions/", { instance_id: instanceId, random_key: randomKey });
  return data.results || [];
}

async function fetchBaseDetail(instanceId, randomKey) {
  return csGet(`/base-product/${randomKey}/`, { instance_id: instanceId });
}

async function publicSearch(query) {
  const url = `${PUBLIC_SEARCH}?page=0&size=24&q=${encodeURIComponent(query)}`;
  const res = await requestJson(url, { auth: false });
  if (!res.ok) return [];
  return res.json?.results || [];
}

function todayPersianDate() {
  return normalizeText(
    new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date()),
  );
}

function requestDateKey(dateText) {
  const normalized = normalizeText(dateText);
  const hourIndex = normalized.indexOf("ساعت");
  return (hourIndex >= 0 ? normalized.slice(0, hourIndex) : normalized).trim();
}

export function parseDailyLimit(shopInfo, envLimit) {
  if (envLimit && Number.isFinite(Number(envLimit))) return Number(envLimit);
  const message = normalizeText((shopInfo?.messages || []).map((m) => m.text).join(" "));
  const daily = message.match(/هر\s*روز\s*(\d+)\s*درخواست/);
  if (daily) return Number(daily[1]);
  const any = message.match(/(\d+)\s*درخواست/);
  if (any) return Number(any[1]);
  return 10;
}

function countTodayRequests(requests, today) {
  return requests.filter((request) => requestDateKey(request.date || "") === today).length;
}

function handledChildKeys(requests) {
  const handled = new Map();
  for (const request of requests) {
    for (const child of request.children || []) {
      if (!child.random_key) continue;
      const previous = handled.get(child.random_key);
      if (!previous || request.general_status === "CONFIRMED") {
        handled.set(child.random_key, request.general_status || "UNKNOWN");
      }
    }
  }
  return handled;
}

function buildPublicQueries(profile) {
  const detail = profile.detail;
  const queries = [];
  const add = (q) => {
    const clean = String(q || "")
      .replace(/\s+/g, " ")
      .trim();
    if (clean && !queries.includes(clean)) queries.push(clean);
  };
  add(detail.english_name);
  add(detail.persian_name);
  const brand = profile.brand.tokens.includes("datees") ? "داتیس" : "";
  const code = profile.model.codes.find((c) => /[a-z]/.test(c)) || profile.model.codes[0];
  const isAscii = (value) => [...value].every((ch) => ch.charCodeAt(0) < 128);
  const nameToken =
    profile.model.modelNames.find((t) => !/^\d+$/.test(t) && isAscii(t)) ||
    profile.model.modelNames.find((t) => !/^\d+$/.test(t));
  if (brand && code) add(`${brand} ${code}`);
  if (brand && nameToken) add(`${brand} ${nameToken}`);
  return queries.slice(0, 3);
}

function nameLooksRelated(candidateName, profile) {
  const t = normalizeText(candidateName);
  if (!t) return false;
  for (const code of profile.model.codes) {
    const parsed = parseCode(code);
    if (parsed && t.includes(parsed.digits)) return true;
  }
  for (const token of profile.model.modelNames) {
    if (token.length >= 3 && t.includes(token)) return true;
  }
  return false;
}

async function planProduct({
  detail,
  suggestions,
  instanceId,
  shopDomain,
  publicSearchEnabled,
  log,
}) {
  const profile = buildProductProfile(detail, { instanceId, shopDomain, own: true });
  const candidateMap = new Map();

  for (const row of suggestions) {
    if (!row?.random_key || row.random_key === detail.random_key) continue;
    candidateMap.set(row.random_key, row);
  }

  const evaluateBatch = async (rows) => {
    const evaluations = [];
    for (const row of rows) {
      let candidateDetail = row;
      if (candidateDetail.__needsDetail) {
        try {
          candidateDetail = await fetchBaseDetail(instanceId, row.random_key);
        } catch {
          continue;
        }
      }
      const evaluation = evaluateCandidate(profile, candidateDetail, { instanceId, shopDomain });
      evaluations.push(evaluation);
    }
    return evaluations;
  };

  let evaluations = await evaluateBatch([...candidateMap.values()]);
  let winner = selectWinner(evaluations);

  if (publicSearchEnabled && winner.status !== "SAFE") {
    const seen = new Set([detail.random_key, ...candidateMap.keys()]);
    const publicCandidates = [];
    for (const query of buildPublicQueries(profile)) {
      let rows;

      try {
        rows = await publicSearch(query);
      } catch {
        rows = [];
      }
      for (const row of rows) {
        if (!row?.random_key || seen.has(row.random_key)) continue;
        const combinedName = `${row.name1 || ""} ${row.name2 || ""}`;
        if (!nameLooksRelated(combinedName, profile)) continue;
        seen.add(row.random_key);
        publicCandidates.push({
          random_key: row.random_key,
          persian_name: row.name1 || "",
          english_name: row.name2 || "",
          seller_count: 0,
          __needsDetail: true,
        });
        if (publicCandidates.length >= 8) break;
      }
      if (publicCandidates.length >= 8) break;
      await sleep(150);
    }
    if (publicCandidates.length) {
      if (log) log(`  جستجوی عمومی: ${publicCandidates.length} نامزد بررسی می‌شود`);
      const publicEvaluations = await evaluateBatch(publicCandidates);
      const merged = [...evaluations, ...publicEvaluations];
      const publicWinner = selectWinner(merged);
      if (publicWinner.status === "SAFE") winner = publicWinner;
      evaluations = merged;
    }
  }

  // Re-fetch the top candidate details when possible so the final decision uses full specs.
  if (winner.status === "SAFE" && winner.chosen && !winner.chosen.detail.__fetchedDetail) {
    // The suggestion row may be missing specs that only the full base-product endpoint carries.
    try {
      const fullDetail = await fetchBaseDetail(instanceId, winner.chosen.randomKey);
      fullDetail.__fetchedDetail = true;
      const fresh = evaluateCandidate(profile, fullDetail, { instanceId, shopDomain });
      if (!fresh.hardReject && fresh.modelStrength && fresh.modelStrength !== "weak") {
        const replaced = evaluations.map((e) =>
          e.randomKey === winner.chosen.randomKey ? fresh : e,
        );
        const newWinner = selectWinner(replaced);
        winner = newWinner;
        evaluations = replaced;
      } else if (winner.chosen.randomKey === fresh.randomKey) {
        winner = {
          status: "REVIEW",
          chosen: null,
          top: winner.chosen,
          alternatives: winner.alternatives || [],
          reason: fresh.reasons.join("، ") || "جزئیات کامل نامزد تأیید نشد",
        };
      }
    } catch {
      // Keep the suggestion-based decision if detail fetch fails.
    }
  }

  return {
    baseRk: detail.random_key,
    name: detail.persian_name || "",
    englishName: detail.english_name || "",
    category: detail.category_name || "",
    profile,
    status: winner.status,
    chosen: winner.chosen || null,
    top: winner.top || winner.chosen || null,
    alternatives: winner.alternatives || [],
    reason: winner.reason || "",
  };
}

// ---------------------------- CLI ----------------------------

function parseArgs(argv) {
  const args = {
    dryRun: false,
    review: false,
    json: false,
    watch: false,
    publicSearch: true,
    product: null,
    limit: null,
    interval: 600,
    instanceId: Number(process.env.TOROB_INSTANCE_ID || DEFAULT_INSTANCE_ID),
    shopDomain: process.env.TOROB_SHOP_DOMAIN || DEFAULT_SHOP_DOMAIN,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") args.dryRun = true;
    else if (arg === "--review") args.review = true;
    else if (arg === "--json") args.json = true;
    else if (arg === "--watch") args.watch = true;
    else if (arg === "--no-public-search") args.publicSearch = false;
    else if (arg === "--product") args.product = argv[++i] || "";
    else if (arg === "--limit") args.limit = Number(argv[++i] || 0) || null;
    else if (arg === "--interval") args.interval = Number(argv[++i] || 0) || 600;
    else if (arg === "--instance") args.instanceId = Number(argv[++i] || 0) || args.instanceId;
    else if (arg === "--shop-domain") args.shopDomain = argv[++i] || args.shopDomain;
    else if (arg === "--help" || arg === "-h") args.help = true;
  }
  return args;
}

function printHelp() {
  console.log(`Torob merge bot

Usage:
  pnpm torob:merge [options]
  node scripts/torob-merge-bot.mjs [options]

Options:
  --dry-run              Scan and print matches without submitting
  --review               Print all products (SAFE, REVIEW, NO_MATCH)
  --product <text>       Only process matching shop product (name/en/model/random_key substring)
  --limit <n>            Max submissions in this run
  --no-public-search     Do not use public Torob search fallback
  --watch                Repeat every --interval seconds (default 600)
  --json                 Machine-readable output (single run, no watch)
  --instance <id>        Torob shop instance ID (default ${DEFAULT_INSTANCE_ID})
  --shop-domain <domain> Shop domain (default ${DEFAULT_SHOP_DOMAIN})

Environment:
  TOROB_COOKIE / TOROB_CSRF, or TOROB_COOKIE_SQLITE, or TOROB_FIREFOX_PROFILE
  TOROB_INSTANCE_ID, TOROB_SHOP_DOMAIN, TOROB_DAILY_LIMIT`);
}

function formatPlanLine(plan) {
  if (plan.status === "SAFE") {
    const c = plan.chosen;
    return `SAFE    ${plan.name}  =>  ${c.name} | فروشنده‌ها: ${c.sellers} | امتیاز: ${c.score} | parent=${c.randomKey} | child=${plan.baseRk}`;
  }
  if (plan.status === "REVIEW") {
    const top = plan.top;
    const extra = top ? ` | نامزد: ${top.name} | parent=${top.randomKey}` : "";
    return `REVIEW  ${plan.name}  (${plan.reason})${extra} | child=${plan.baseRk}`;
  }
  return `NO_MATCH ${plan.name}  (${plan.reason}) | child=${plan.baseRk}`;
}

async function runOnce(args) {
  const today = todayPersianDate();
  const [shopInfo, requests] = await Promise.all([
    fetchShopInfo(args.instanceId),
    fetchShopRequests(args.instanceId),
  ]);
  const dailyLimit = parseDailyLimit(shopInfo, process.env.TOROB_DAILY_LIMIT);
  const usedToday = countTodayRequests(requests, today);
  const remainingQuota = Math.max(0, dailyLimit - usedToday);
  const handled = handledChildKeys(requests);

  const shopProducts = await fetchShopProducts(args.instanceId);
  const unmerged = shopProducts.filter(
    (row) => Number(row.seller_count || 0) === 0 && !handled.has(row.random_key),
  );
  const filter = normalizeText(args.product || "");
  const targets = filter
    ? unmerged.filter((row) =>
        [row.random_key, row.persian_name, row.english_name, row.name]
          .filter(Boolean)
          .some((v) => normalizeText(v).includes(filter)),
      )
    : unmerged;

  const plans = [];
  const logs = [];
  const log = args.json ? null : (line) => console.log(line);

  if (!args.json) {
    console.log(
      `Torob ${args.shopDomain} (instance ${args.instanceId}) | ${today} | سهمیه: ${usedToday}/${dailyLimit} استفاده‌شده، ${remainingQuota} باقی‌مانده`,
    );
    console.log(
      `محصولات ادغام‌نشده: ${unmerged.length}${filter ? `، فیلترشده: ${targets.length}` : ""}`,
    );
  }

  for (const row of targets) {
    let detail;
    try {
      detail = await fetchBaseDetail(args.instanceId, row.random_key);
    } catch (error) {
      const failure = {
        baseRk: row.random_key,
        name: row.persian_name || "",
        status: "ERROR",
        reason: `دریافت جزئیات ناموفق: ${error.message}`,
      };
      plans.push(failure);
      if (!args.json) console.log(`ERROR   ${failure.name} (${failure.reason})`);
      continue;
    }
    let suggestions = [];
    try {
      suggestions = await fetchSuggestions(args.instanceId, row.random_key);
    } catch (error) {
      if (log) log(`  هشدار: پیشنهادها دریافت نشد (${error.message})`);
    }
    const plan = await planProduct({
      detail,
      suggestions,
      instanceId: args.instanceId,
      shopDomain: args.shopDomain,
      publicSearchEnabled: args.publicSearch,
      log,
    });
    plans.push(plan);
    logs.push(formatPlanLine(plan));
    if (log && (plan.status === "SAFE" || args.review)) log(formatPlanLine(plan));
    await sleep(120);
  }

  const safe = plans
    .filter((p) => p.status === "SAFE")
    .sort((a, b) => b.chosen.score - a.chosen.score);
  const submitted = [];
  const deferred = [];
  if (!args.dryRun) {
    const capacity = Math.min(
      remainingQuota,
      args.limit != null ? args.limit : Number.POSITIVE_INFINITY,
    );
    if (capacity <= 0) {
      if (!args.json) {
        console.log(
          remainingQuota <= 0
            ? "سهمیه امروز تمام است؛ هیچ درخواستی ارسال نشد."
            : "محدودیت --limit؛ درخواستی ارسال نشد.",
        );
      }
      deferred.push(...safe);
    } else {
      const toSubmit = safe.slice(0, capacity);
      deferred.push(...safe.slice(capacity));
      for (const plan of toSubmit) {
        const c = plan.chosen;
        if (log) console.log(`→ ارسال: ${plan.name} -> ${c.name} (${c.randomKey})`);
        const res = await csPost("/merge/request/", {
          parent: c.randomKey,
          products: [plan.baseRk],
          instance_id: args.instanceId,
        });
        const ok = res.ok && res.json && res.json.status === "success";
        const entry = {
          name: plan.name,
          child: plan.baseRk,
          parent: c.randomKey,
          parentName: c.name,
          ok,
          httpStatus: res.status,
          message: res.json?.message || res.text.slice(0, 200),
        };
        submitted.push(entry);
        if (log) {
          console.log(
            ok ? `  ✓ ${entry.message || "ارسال شد"}` : `  ✗ خطا ${res.status}: ${entry.message}`,
          );
        }
        if (!ok) {
          const quotaError = /limit|quota|سقف|محدودیت|درخواست/.test(
            `${res.status} ${entry.message}`,
          );
          if (quotaError || res.status === 429 || res.status === 403 || res.status === 401) break;
        }
        await sleep(180);
      }
    }
  } else {
    deferred.push(...safe);
  }

  // Refresh history after submissions to report confirmed/pending state.
  if (submitted.some((s) => s.ok) && !args.json) {
    try {
      const after = await fetchShopRequests(args.instanceId);
      const childStatus = new Map();
      for (const request of after) {
        for (const child of request.children || []) {
          if (child.random_key)
            childStatus.set(child.random_key, child.request_status || request.general_status);
        }
      }
      console.log("وضعیت درخواست‌های ارسالی:");
      for (const entry of submitted) {
        if (entry.ok) console.log(`  ${childStatus.get(entry.child) || "ثبت شد"} | ${entry.name}`);
      }
    } catch {
      // Reporting only.
    }
  }

  const summary = {
    today,
    dailyLimit,
    usedToday,
    remainingQuota,
    unmergedCount: unmerged.length,
    targetCount: targets.length,
    counts: {
      SAFE: plans.filter((p) => p.status === "SAFE").length,
      REVIEW: plans.filter((p) => p.status === "REVIEW").length,
      NO_MATCH: plans.filter((p) => p.status === "NO_MATCH").length,
      ERROR: plans.filter((p) => p.status === "ERROR").length,
    },
    plans: plans.map((plan) => ({
      baseRk: plan.baseRk,
      name: plan.name,
      englishName: plan.englishName || "",
      category: plan.category || "",
      status: plan.status,
      reason: plan.reason || "",
      chosen: plan.chosen
        ? {
            randomKey: plan.chosen.randomKey,
            name: plan.chosen.name,
            sellers: plan.chosen.sellers,
            score: plan.chosen.score,
            modelStrength: plan.chosen.modelStrength,
          }
        : null,
      top: plan.top
        ? {
            randomKey: plan.top.randomKey,
            name: plan.top.name,
            sellers: plan.top.sellers,
            score: plan.top.score,
          }
        : null,
      alternatives: (plan.alternatives || []).slice(0, 3).map((alt) => ({
        randomKey: alt.randomKey || alt.random_key,
        name: alt.name || alt.detail?.persian_name || "",
        sellers: alt.sellers ?? alt.detail?.seller_count ?? 0,
        score: alt.score,
        reasons: alt.reasons || undefined,
      })),
      codes: plan.profile?.model?.codes || [],
      colors: plan.profile?.colors?.colors || [],
    })),
    submitted,
    deferred: deferred.map((p) => ({
      baseRk: p.baseRk,
      name: p.name,
      parent: p.chosen.randomKey,
      parentName: p.chosen.name,
    })),
  };

  if (args.json) {
    console.log(JSON.stringify(summary, null, 1));
  } else {
    if (args.review) {
      const reviewPlans = plans.filter((p) => p.status !== "SAFE");
      if (reviewPlans.length) {
        console.log("\nموارد نیازمند بررسی دستی:");
        for (const plan of reviewPlans) console.log(`  ${formatPlanLine(plan)}`);
      }
    }
    console.log(
      `\nخلاصه: SAFE=${summary.counts.SAFE} REVIEW=${summary.counts.REVIEW} NO_MATCH=${summary.counts.NO_MATCH} ERROR=${summary.counts.ERROR} | ارسال‌شده=${submitted.filter((s) => s.ok).length} | باقی‌مانده سهمیه=${remainingQuota - submitted.filter((s) => s.ok).length}`,
    );
    if (deferred.length) console.log(`${deferred.length} مورد SAFE برای اجرای بعدی باقی ماند.`);
  }
  return summary;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }
  if (args.watch && !args.dryRun && !args.json) {
    console.log("حالت watch فعال است (Ctrl+C برای خروج).");
  }
  if (args.watch) {
    for (;;) {
      try {
        await runOnce(args);
      } catch (error) {
        console.error(`خطا: ${error.message}`);
      }
      await sleep(Math.max(30, args.interval) * 1000);
    }
  } else {
    await runOnce(args);
  }
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main().catch((error) => {
    console.error(`خطا: ${error.message}`);
    process.exitCode = 1;
  });
}
