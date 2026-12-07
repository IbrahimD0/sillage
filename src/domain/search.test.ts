import { describe, expect, it } from "vitest";
import type { Fragrance } from "./fragrance";
import { filterCatalog } from "./search";

function makeBottle(overrides: Partial<Fragrance>): Fragrance {
  return {
    id: "id-1",
    slug: "bottle-1",
    name: "Bottle One",
    house: "House One",
    concentration: "edp",
    family: "amber",
    tempLowF: 40,
    tempHighF: 70,
    dayFit: 7,
    nightFit: 8,
    notes: [],
    occasionFit: { office: 7, casual: 7, gym: 2, date: 8, formal: 7 },
    ...overrides,
  };
}

const SAMPLE_CATALOG: readonly Fragrance[] = [
  makeBottle({
    id: "1",
    slug: "versace-pour-homme",
    house: "Versace",
    name: "Pour Homme",
    concentration: "edt",
    family: "citrus",
    notes: [
      { name: "Lemon", layer: "top" },
      { name: "Neroli", layer: "top" },
      { name: "Tonka Bean", layer: "base" },
    ],
  }),
  makeBottle({
    id: "2",
    slug: "dior-sauvage-edp",
    house: "Dior",
    name: "Sauvage",
    concentration: "edp",
    family: "aromatic",
    notes: [
      { name: "Bergamot", layer: "top" },
      { name: "Ambroxan", layer: "base" },
    ],
  }),
  makeBottle({
    id: "3",
    slug: "prada-lhomme",
    house: "Prada",
    name: "L'Homme",
    concentration: "edt",
    family: "floral",
    notes: [
      { name: "Neroli", layer: "top" },
      { name: "Iris", layer: "heart" },
      { name: "Cedar", layer: "base" },
    ],
  }),
  makeBottle({
    id: "4",
    slug: "pdm-althair",
    house: "Parfums de Marly",
    name: "Althair",
    concentration: "edp",
    family: "gourmand",
    notes: [
      { name: "Cardamom", layer: "heart" },
      { name: "Praline", layer: "base" },
    ],
  }),
];

describe("filterCatalog", () => {
  it("matches queries written as house then name", () => {
    expect(
      filterCatalog(SAMPLE_CATALOG, "versace pour homme").map((b) => b.slug),
    ).toEqual(["versace-pour-homme"]);
    expect(
      filterCatalog(SAMPLE_CATALOG, "dior sauvage").map((b) => b.slug),
    ).toEqual(["dior-sauvage-edp"]);
  });

  it("matches queries written as name then house", () => {
    expect(
      filterCatalog(SAMPLE_CATALOG, "pour homme versace").map((b) => b.slug),
    ).toEqual(["versace-pour-homme"]);
    expect(
      filterCatalog(SAMPLE_CATALOG, "sauvage dior").map((b) => b.slug),
    ).toEqual(["dior-sauvage-edp"]);
  });

  it("matches partial words in any order", () => {
    expect(
      filterCatalog(SAMPLE_CATALOG, "pour vers").map((b) => b.slug),
    ).toEqual(["versace-pour-homme"]);
    expect(
      filterCatalog(SAMPLE_CATALOG, "marly alth").map((b) => b.slug),
    ).toEqual(["pdm-althair"]);
  });

  it("normalizes accents and apostrophes on both query and catalog", () => {
    expect(
      filterCatalog(SAMPLE_CATALOG, "prada l'homme").map((b) => b.slug),
    ).toEqual(["prada-lhomme"]);
    expect(
      filterCatalog(SAMPLE_CATALOG, "prada l’homme").map((b) => b.slug),
    ).toEqual(["prada-lhomme"]);
    expect(
      filterCatalog(SAMPLE_CATALOG, "lhomme").map((b) => b.slug),
    ).toEqual(["prada-lhomme"]);
    expect(
      filterCatalog(SAMPLE_CATALOG, "Althaïr").map((b) => b.slug),
    ).toEqual(["pdm-althair"]);
  });

  it("matches bottles by note name", () => {
    expect(
      filterCatalog(SAMPLE_CATALOG, "praline").map((b) => b.slug),
    ).toEqual(["pdm-althair"]);
    expect(
      filterCatalog(SAMPLE_CATALOG, "neroli iris").map((b) => b.slug),
    ).toEqual(["prada-lhomme"]);
  });

  it("returns an empty array when any query word does not match", () => {
    expect(filterCatalog(SAMPLE_CATALOG, "creed aventus")).toEqual([]);
    expect(filterCatalog(SAMPLE_CATALOG, "dior citrus")).toEqual([]);
  });
});
