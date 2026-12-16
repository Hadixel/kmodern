import { describe, expect, it } from "vitest";
import {
  assignImagesToColorVariants,
  canonicalColorToken,
  imageMatchesColor,
  repairVariantImages,
} from "../src/color-images";

const upload = (filename: string) => `/uploads/${encodeURIComponent(filename)}`;

describe("color-to-image mapping", () => {
  it("recognises Persian and Latin colour names, with silver folded into steel", () => {
    expect(canonicalColorToken("مشکی")).toBe("black");
    expect(canonicalColorToken("استیل")).toBe("steel");
    expect(canonicalColorToken("silver")).toBe("steel");
    expect(canonicalColorToken("سفید")).toBe("white");
    expect(canonicalColorToken("طوسی")).toBe("gray");
    expect(canonicalColorToken("کرم")).toBe("beige");
    expect(canonicalColorToken("نامعلوم")).toBeNull();
  });

  it("reads the colour from a source filename or a variant directory", () => {
    expect(imageMatchesColor(upload("928_کلاسیک_مشکیی.jpg"), "مشکی")).toBe(true);
    expect(imageMatchesColor(upload("مایکروویو_توکار_DTM_930_silver.webp"), "استیل")).toBe(true);
    expect(imageMatchesColor("/products/datees-5-burner-gas-cooktop-551/variant-white/img-2.jpg", "سفید")).toBe(true);
    expect(imageMatchesColor(upload("928_کلاسیک_سفید.jpg"), "مشکی")).toBe(false);
    expect(imageMatchesColor(upload("ahow_928.jpg"), "استیل")).toBe(false);
    expect(imageMatchesColor(upload("684_سفید_مشکی.jpg"), "مشکی")).toBe(false);
  });

  it("assigns only matching images to a multi-colour product", () => {
    const images = [
      upload("551_مشکی_گاز.jpg"),
      upload("551_سفید_رو_میزی.jpg"),
      upload("551_گاز_رو_میزی_داتیس.jpg"),
    ];
    expect(assignImagesToColorVariants(images, ["black", "white"])).toEqual({
      black: [images[0]],
      white: [images[1]],
    });
  });

  it("keeps untagged shots on a single-colour product but drops another colour's shot", () => {
    const images = [upload("598.jpg"), upload("598_داتیس_مشکی.jpg")];
    expect(assignImagesToColorVariants(images, ["steel"])).toEqual({ steel: [images[0]] });
  });

  it("repairs DTM-928: clears steel and gray, keeps black and white", () => {
    const black = [upload("928_کلاسیک_مشکیی.jpg"), upload("930_کلاسیک_1.jpg")];
    const white = [
      upload("928_کلاسیک_سفید.jpg"),
      upload("928_کلاسیک_سفید_داتیس.jpg"),
      upload("سفید_928_کلاسیک.jpg"),
    ];
    const shared = [upload("ahow_928.jpg")];
    const result = repairVariantImages([
      { id: "black", colorName: "مشکی", images: black },
      { id: "white", colorName: "سفید", images: white },
      { id: "gray", colorName: "طوسی", images: shared },
      { id: "steel", colorName: "استیل", images: shared },
    ]);
    const byId = Object.fromEntries(result.map((entry) => [entry.id, entry.images]));
    expect(byId.black).toEqual(black);
    expect(byId.white).toEqual(white);
    expect(byId.gray).toEqual([]);
    expect(byId.steel).toEqual([]);
    expect(result.find((entry) => entry.id === "steel")?.removed).toEqual(shared);
  });

  it("is idempotent and clears shared untagged fallbacks", () => {
    const shared = [upload("592_داتیس.jpg"), upload("592_گاز.jpg")];
    const first = repairVariantImages([
      { id: "black", colorName: "مشکی", images: shared },
      { id: "steel", colorName: "استیل", images: shared },
    ]);
    expect(first.map((entry) => entry.images)).toEqual([[], []]);
    const second = repairVariantImages(
      first.map((entry) => ({ id: entry.id, colorName: entry.colorName, images: entry.images })),
    );
    expect(second.map((entry) => entry.images)).toEqual([[], []]);
  });

  it("drops an image copied across colours even when it names one of them", () => {
    const wrong = upload("561_مشکی_داتیس.jpg");
    const result = repairVariantImages([
      { id: "black", colorName: "مشکی", images: [wrong] },
      { id: "steel", colorName: "استیل", images: [wrong] },
    ]);
    expect(result.find((entry) => entry.id === "black")?.images).toEqual([wrong]);
    expect(result.find((entry) => entry.id === "steel")?.images).toEqual([]);
  });
});
