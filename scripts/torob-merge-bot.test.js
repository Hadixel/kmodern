const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const botPromise = import(pathToFileURL(path.join(__dirname, "torob-merge-bot.mjs")).href);

function detail(overrides = {}) {
  return {
    random_key: "our-rk",
    persian_name: "اجاق گاز استیل داتیس مدل DS-515 - رنگ استیل",
    english_name: "Datees DS-515",
    category_name: "اجاق گاز",
    brand_name: "داتیس (Datees)",
    seller_count: 0,
    structural_specs: JSON.stringify({
      headers: [
        {
          specs: [
            { key: "مدل", value: "DS-515" },
            { key: "رنگ", value: "استیل" },
            { key: "ابعاد", value: "50*86 سانتیمتر" },
          ],
        },
      ],
    }),
    members: [
      {
        shop: { id: 175159, domain: "kmodern.ir" },
        spec: JSON.stringify({ برند: "Datees", مدل: "DS-515", رنگ: "استیل" }),
      },
    ],
    ...overrides,
  };
}

test("normalise Persian digits and ZWNJ", async () => {
  const { normalizeText, toAsciiDigits } = await botPromise;
  assert.equal(toAsciiDigits("۵۱۵"), "515");
  assert.equal(toAsciiDigits("٥١٥"), "515");
  assert.equal(normalizeText("شیشه‌ای  مدل ۵۱۵"), "شیشه ای مدل 515");
});

test("numeric shop model matches prefixed Torob model and rejects color conflict", async () => {
  const { buildProductProfile, evaluateCandidate } = await botPromise;
  const opts = { instanceId: 175159, shopDomain: "kmodern.ir" };
  const ours = buildProductProfile(
    detail({
      persian_name: "اجاق گاز شیشه‌ای داتیس مدل 203 - رنگ مشکی",
      english_name: "Datees 203",
      structural_specs: JSON.stringify({
        headers: [
          {
            specs: [
              { key: "مدل", value: "203" },
              { key: "رنگ", value: "مشکی" },
            ],
          },
        ],
      }),
      members: [
        {
          shop: { id: 175159, domain: "kmodern.ir" },
          spec: JSON.stringify({ مدل: "203", رنگ: "مشکی" }),
        },
      ],
    }),
    { ...opts, own: true },
  );
  const good = detail({
    random_key: "parent-good",
    persian_name: "اجاق گاز شیشه ای داتیس مدل DG-203 مشکی",
    english_name: "Datees DG-203 Glass Gas Stove Black",
    seller_count: 143,
    structural_specs: JSON.stringify({
      headers: [
        {
          specs: [
            { key: "مدل", value: "DG-203" },
            { key: "رنگ", value: "مشکی" },
          ],
        },
      ],
    }),
  });
  const okEval = evaluateCandidate(ours, good, opts);
  assert.equal(okEval.hardReject, false);
  assert.equal(okEval.modelStrength, "digit");
  assert.equal(okEval.colorMatch, true);

  const badColor = detail({
    random_key: "parent-black",
    persian_name: "اجاق گاز استیل داتیس مدل DG-203 سفید",
    english_name: "Datees DG-203",
    seller_count: 50,
    structural_specs: JSON.stringify({
      headers: [
        {
          specs: [
            { key: "مدل", value: "DG-203" },
            { key: "رنگ", value: "سفید" },
          ],
        },
      ],
    }),
  });
  const badEval = evaluateCandidate(ours, badColor, opts);
  assert.equal(badEval.hardReject, true);
  assert.ok(badEval.reasons.some((r) => r.includes("رنگ متفاوت")));
});

test("reject different brand and model suffix variant", async () => {
  const { buildProductProfile, evaluateCandidate } = await botPromise;
  const opts = { instanceId: 175159, shopDomain: "kmodern.ir" };
  const ours = buildProductProfile(detail(), { ...opts, own: true });

  const steelCopy = detail({
    random_key: "parent-steel",
    persian_name: "اجاق گاز استیل داتیس مدل DS-515s سیلور",
    english_name: "Datees DS-515s Steel Gas Stove Silver",
    seller_count: 150,
  });
  const okEval = evaluateCandidate(ours, steelCopy, opts);
  assert.equal(okEval.hardReject, false);
  assert.equal(okEval.modelStrength, "exact");

  const otherBrand = detail({
    random_key: "parent-simer",
    persian_name: "اجاق گاز استیل سیمر مدل DS-515 سیلور",
    english_name: "Simer DS-515",
    brand_name: "سیمر",
    seller_count: 20,
  });
  assert.equal(evaluateCandidate(ours, otherBrand, opts).hardReject, true);

  const suffixVariant = detail({
    random_key: "parent-suffix",
    persian_name: "اجاق گاز استیل داتیس مدل DS-515U سیلور",
    english_name: "Datees DS-515U",
    seller_count: 20,
    structural_specs: JSON.stringify({
      headers: [
        {
          specs: [
            { key: "مدل", value: "DS-515U" },
            { key: "رنگ", value: "استیل" },
          ],
        },
      ],
    }),
  });
  const suffixEval = evaluateCandidate(ours, suffixVariant, opts);
  assert.equal(suffixEval.hardReject, true);
  assert.ok(suffixEval.reasons.some((r) => r.includes("پسوند")));
});

test("does not auto-pick near model names or equal duplicate candidates", async () => {
  const { buildProductProfile, evaluateCandidate, selectWinner } = await botPromise;
  const opts = { instanceId: 175159, shopDomain: "kmodern.ir" };
  const ours = buildProductProfile(
    detail({
      persian_name: "هود امیلو Emilo",
      english_name: "Datees EMILO",
      category_name: "هود آشپزخانه",
      structural_specs: JSON.stringify({
        headers: [
          {
            specs: [
              { key: "مدل", value: "EMILO" },
              { key: "رنگ", value: "استیل" },
            ],
          },
        ],
      }),
    }),
    { ...opts, own: true },
  );
  const cand = detail({
    random_key: "parent-emilo",
    persian_name: "هود مدل امیلو داتیس DATEES",
    english_name: "",
    category_name: "هود آشپزخانه",
    seller_count: 16,
    structural_specs: JSON.stringify({ headers: [{ specs: [{ key: "مدل", value: "EMILO" }] }] }),
  });
  const evaluation = evaluateCandidate(ours, cand, opts);
  assert.equal(evaluation.modelStrength, "name");
  assert.equal(selectWinner([evaluation]).status, "REVIEW");

  const exactEval = {
    ...evaluation,
    modelStrength: "exact",
    colorMatch: true,
    colors: ["steel"],
  };
  const dupA = { ...exactEval, randomKey: "a", sellers: 2, score: 90 };
  const dupB = { ...exactEval, randomKey: "b", sellers: 2, score: 88 };
  assert.equal(selectWinner([dupA, dupB]).status, "REVIEW");
  const dominant = selectWinner([{ ...dupA, sellers: 120, score: 110 }, dupB]);
  assert.equal(dominant.status, "SAFE");
});

test("ignores color-option descriptions in specs and uses the title variant", async () => {
  const { extractColors, normalizeText } = await botPromise;
  const specs = {
    رنگ: "طراحی کلاسیک در دو رنگ مشکی و سفید",
  };
  const colors = extractColors(
    { persian_name: "فر توکار داتیس مدل DF-694 مشکی ولوم طلایی", english_name: "" },
    specs,
  );
  assert.deepEqual(colors.colors, ["black"]);
  const fallback = extractColors(
    { persian_name: "فر توکار داتیس مدل DF-694", english_name: "" },
    { رنگ: "سفید" },
  );
  assert.deepEqual(fallback.colors, ["white"]);
  assert.equal(normalizeText("در دو رنگ مشکی و سفید").includes("دو رنگ"), true);
});

test("parses the daily quota message", async () => {
  const { parseDailyLimit } = await botPromise;
  assert.equal(
    parseDailyLimit({
      messages: [
        { text: "سقف درخواست‌های فروشگاه شما در این هفته، <b>هر روز 10 درخواست</b> است." },
      ],
    }),
    10,
  );
  assert.equal(parseDailyLimit({ messages: [{ text: "هر روز ۷ درخواست" }] }), 7);
  assert.equal(parseDailyLimit({ messages: [] }, 5), 5);
});
