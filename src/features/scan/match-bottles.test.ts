import { describe, expect, it } from "vitest";
import type { Concentration, Family, Fragrance } from "@/domain/fragrance";
import type { ProposedBottle } from "./extract-bottles";
import { matchBottles } from "./match-bottles";

function makeCatalogItem(
  slug: string,
  house: string,
  name: string,
  concentration: Concentration,
  family: Family,
): Fragrance {
  return {
    id: `id-${slug}`,
    slug,
    name,
    house,
    concentration,
    family,
    tempLowF: 40,
    tempHighF: 75,
    dayFit: 7,
    nightFit: 8,
    notes: [],
    occasionFit: { office: 7, casual: 7, gym: 3, date: 8, formal: 7 },
  };
}

const CATALOG: readonly Fragrance[] = [
  makeCatalogItem(
    "dolce-gabbana-the-one",
    "Dolce & Gabbana",
    "The One",
    "edp",
    "amber",
  ),
  makeCatalogItem(
    "armani-stronger-with-you-intensely",
    "Emporio Armani",
    "Stronger With You Intensely",
    "edp",
    "gourmand",
  ),
  makeCatalogItem(
    "french-avenue-liquid-brun",
    "French Avenue",
    "Liquid Brun",
    "edp",
    "gourmand",
  ),
  makeCatalogItem("rasasi-hawas-ice", "Rasasi", "Hawas Ice", "edp", "aquatic"),
  makeCatalogItem("prada-lhomme", "Prada", "L'Homme", "edt", "floral"),
  makeCatalogItem(
    "prada-luna-rossa-black",
    "Prada",
    "Luna Rossa Black",
    "edp",
    "floral",
  ),
  makeCatalogItem(
    "ysl-y-edp-intense",
    "Yves Saint Laurent",
    "Y Eau de Parfum Intense",
    "edp",
    "aromatic",
  ),
  makeCatalogItem(
    "al-haramain-leather-oudh",
    "Al Haramain",
    "Leather Oudh",
    "edp",
    "leather",
  ),
  makeCatalogItem(
    "calvin-klein-obsession",
    "Calvin Klein",
    "Obsession",
    "edp",
    "amber",
  ),
  makeCatalogItem(
    "valentino-uomo-born-in-roma-green-stravaganza",
    "Valentino",
    "Uomo Born in Roma Green Stravaganza",
    "edt",
    "woody",
  ),
  makeCatalogItem("dior-sauvage-edp", "Dior", "Sauvage", "edp", "aromatic"),
  makeCatalogItem(
    "burberry-mr-burberry",
    "Burberry",
    "Mr. Burberry",
    "edp",
    "woody",
  ),
  makeCatalogItem(
    "versace-pour-homme",
    "Versace",
    "Pour Homme",
    "edt",
    "citrus",
  ),
];

// Recorded claude-sonnet-4-6 outputs on the three bundled sample photos
const RECORDED_CLEAN_OUTPUT: readonly ProposedBottle[] = [
  { house: "DOLCE & GABBANA", name: "the one" },
  { house: "EMPORIO ARMANI", name: "Stronger With You Intensely" },
];

const RECORDED_SHELF_OUTPUT: readonly ProposedBottle[] = [
  { house: "DOLCE & GABBANA", name: "the one" },
  { house: "EMPORIO ARMANI", name: "STRONGER WITH YOU" },
  { house: "PRADA", concentration: "Eau de Toilette" },
  { house: "Liquid Brun" },
  { house: "HAWAS", name: "For Him ICE" },
];

const RECORDED_MIXED_OUTPUT: readonly ProposedBottle[] = [
  { house: "Montale" },
  { house: "ALMAS" },
  { house: "Valentino", name: "Uomo" },
  { house: "Al Haramain", name: "Leather Oudh", concentration: "Eau de Parfum" },
  { house: "Calvin Klein", name: "Obsession", concentration: "Eau de Parfum" },
  {
    house: "Yves Saint Laurent",
    name: "Y",
    concentration: "Eau de Parfum Intense",
  },
];

describe("matchBottles", () => {
  it("matches exact catalog names", () => {
    const results = matchBottles(
      [{ house: "Calvin Klein", name: "Obsession" }],
      CATALOG,
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.status).toBe("matched");
    if (results[0]?.status === "matched") {
      expect(results[0].fragrance.slug).toBe("calvin-klein-obsession");
    }
  });

  it("normalizes case, punctuation, and apostrophes", () => {
    const results = matchBottles(
      [
        { house: "PRADA", name: "L’Homme" },
        { house: "Burberry", name: "mr burberry" },
      ],
      CATALOG,
    );

    expect(results.map((item) => item.status)).toEqual(["matched", "matched"]);
    if (results[0]?.status === "matched" && results[1]?.status === "matched") {
      expect(results[0].fragrance.slug).toBe("prada-lhomme");
      expect(results[1].fragrance.slug).toBe("burberry-mr-burberry");
    }
  });

  it("strips trailing concentration suffixes on proposed names", () => {
    const results = matchBottles(
      [{ house: "D&G", name: "The One Eau de Parfum" }],
      CATALOG,
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.status).toBe("matched");
    if (results[0]?.status === "matched") {
      expect(results[0].fragrance.slug).toBe("dolce-gabbana-the-one");
    }
  });

  it("marks whole-word flanker prefixes from the same house as ambiguous", () => {
    const results = matchBottles(
      [{ house: "Emporio Armani", name: "Stronger With You" }],
      CATALOG,
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.status).toBe("ambiguous");
    if (results[0]?.status === "ambiguous") {
      expect(results[0].candidates.map((c) => c.slug)).toEqual([
        "armani-stronger-with-you-intensely",
      ]);
    }
  });

  it("marks a house-only proposal as ambiguous with that house's catalog bottles", () => {
    const results = matchBottles([{ house: "Prada" }], CATALOG);

    expect(results).toHaveLength(1);
    expect(results[0]?.status).toBe("ambiguous");
    if (results[0]?.status === "ambiguous") {
      expect(results[0].candidates.map((c) => c.slug)).toEqual([
        "prada-lhomme",
        "prada-luna-rossa-black",
      ]);
    }
  });

  it("marks unknown bottles as unmatched and preserves the raw label", () => {
    const results = matchBottles(
      [{ house: "Creed", name: "Aventus" }],
      CATALOG,
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.status).toBe("unmatched");
    if (results[0]?.status === "unmatched") {
      expect(results[0].rawLabel).toBe("Creed Aventus");
    }
  });

  it("never fuzzy-matches a look-alike name one letter off a catalog bottle", () => {
    const results = matchBottles(
      [{ house: "Dior", name: "Savage" }],
      CATALOG,
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.status).toBe("unmatched");
  });

  it("does not auto-match an identical name from a different house", () => {
    const results = matchBottles(
      [{ house: "Bvlgari", name: "Pour Homme" }],
      CATALOG,
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.status).toBe("ambiguous");
  });

  it("does not alias Giorgio Armani to Emporio Armani", () => {
    const houseOnly = matchBottles([{ house: "Giorgio Armani" }], CATALOG);
    const mismatchedHouse = matchBottles(
      [{ house: "Giorgio Armani", name: "Stronger With You Intensely" }],
      CATALOG,
    );

    expect(houseOnly).toHaveLength(1);
    expect(houseOnly[0]?.status).toBe("unmatched");
    expect(mismatchedHouse).toHaveLength(1);
    expect(mismatchedHouse[0]?.status).toBe("ambiguous");
  });

  it("matches Hawas Ice when For Him appears inside the label name", () => {
    const results = matchBottles(
      [{ house: "RASASI", name: "HAWAS For Him Ice" }],
      CATALOG,
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.status).toBe("matched");
    if (results[0]?.status === "matched") {
      expect(results[0].fragrance.slug).toBe("rasasi-hawas-ice");
    }
  });

  it("collapses a bottle and its box into a single result", () => {
    const results = matchBottles(
      [
        { house: "Dolce & Gabbana", name: "The One" },
        { house: "D&G", name: "The One Eau de Parfum" },
      ],
      CATALOG,
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.status).toBe("matched");
  });

  it("maps the recorded clean.jpg output to all matched", () => {
    const results = matchBottles(RECORDED_CLEAN_OUTPUT, CATALOG);

    expect(results).toHaveLength(2);
    expect(results.every((item) => item.status === "matched")).toBe(true);
    expect(
      results.map((item) =>
        item.status === "matched" ? item.fragrance.slug : "",
      ),
    ).toEqual(["dolce-gabbana-the-one", "armani-stronger-with-you-intensely"]);
  });

  it("maps the recorded shelf.jpg output with matched bottles and ambiguous Prada and Armani flanker", () => {
    const results = matchBottles(RECORDED_SHELF_OUTPUT, CATALOG);

    const matchedSlugs = results
      .filter((item) => item.status === "matched")
      .map((item) => item.fragrance.slug);
    const ambiguousItems = results.filter(
      (item) => item.status === "ambiguous",
    );

    expect(matchedSlugs).toEqual([
      "dolce-gabbana-the-one",
      "french-avenue-liquid-brun",
      "rasasi-hawas-ice",
    ]);
    expect(ambiguousItems.length).toBeGreaterThanOrEqual(1);
    expect(
      ambiguousItems.some(
        (item) =>
          item.candidates.some((c) => c.slug === "prada-lhomme") &&
          item.candidates.some((c) => c.slug === "prada-luna-rossa-black"),
      ),
    ).toBe(true);
  });

  it("maps the recorded mixed.jpg output with matched bottles and unmatched ALMAS", () => {
    const results = matchBottles(RECORDED_MIXED_OUTPUT, CATALOG);

    const matchedSlugs = results
      .filter((item) => item.status === "matched")
      .map((item) => item.fragrance.slug);
    const unmatchedLabels = results
      .filter((item) => item.status === "unmatched")
      .map((item) => item.rawLabel.toLowerCase());

    expect(matchedSlugs).toEqual([
      "al-haramain-leather-oudh",
      "calvin-klein-obsession",
      "ysl-y-edp-intense",
    ]);
    expect(unmatchedLabels).toContain("almas");
  });
});
