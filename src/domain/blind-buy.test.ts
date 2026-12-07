import { describe, expect, it } from "vitest";
import { evaluateBlindBuy } from "./blind-buy";
import type { Fragrance } from "./fragrance";

function makeFragrance(overrides: Partial<Fragrance> = {}): Fragrance {
  return {
    id: "frag-base",
    slug: "base-bottle",
    name: "Base Bottle",
    house: "House",
    concentration: "edp",
    family: "gourmand",
    tempLowF: 25,
    tempHighF: 60,
    dayFit: 4,
    nightFit: 10,
    notes: [
      { name: "Cinnamon", layer: "top" },
      { name: "Vanilla", layer: "heart" },
      { name: "Praline", layer: "base" },
      { name: "Ambroxan", layer: "base" },
    ],
    occasionFit: {
      office: 3,
      casual: 6,
      gym: 0,
      date: 10,
      formal: 8,
    },
    ...overrides,
  };
}

describe("evaluateBlindBuy", () => {
  it("returns already_owned when the candidate is on the shelf", () => {
    const owned = makeFragrance({ id: "owned-1" });
    const result = evaluateBlindBuy(owned, [owned]);

    expect(result.verdict).toBe("already_owned");
  });

  it("returns starter when the shelf is empty", () => {
    const candidate = makeFragrance({ id: "cand-1" });
    const result = evaluateBlindBuy(candidate, []);

    expect(result.verdict).toBe("starter");
    expect(result.addsNewFamily).toBe(true);
    expect(result.newlyCoveredMoments.length).toBeGreaterThan(0);
  });

  it("returns skip when overlap is 70 or higher and it fills no gap", () => {
    const owned = makeFragrance({ id: "owned-1", name: "Liquid Brun" });
    const nearClone = makeFragrance({
      id: "cand-1",
      slug: "althair",
      name: "Althair",
    });

    const result = evaluateBlindBuy(nearClone, [owned]);

    expect(result.verdict).toBe("skip");
    expect(result.highestOverlap).toBeGreaterThanOrEqual(70);
    expect(result.newlyCoveredMoments).toEqual([]);
  });

  it("returns worth_it when overlap is under 50 and it fills a gap or adds a family", () => {
    const winterGourmand = makeFragrance({ id: "owned-1" });
    const summerCitrus = makeFragrance({
      id: "cand-2",
      slug: "pour-homme",
      name: "Pour Homme",
      family: "citrus",
      tempLowF: 68,
      tempHighF: 100,
      dayFit: 10,
      nightFit: 4,
      notes: [
        { name: "Lemon", layer: "top" },
        { name: "Neroli", layer: "top" },
        { name: "Musk", layer: "base" },
      ],
      occasionFit: {
        office: 9,
        casual: 9,
        gym: 10,
        date: 5,
        formal: 4,
      },
    });

    const result = evaluateBlindBuy(summerCitrus, [winterGourmand]);

    expect(result.verdict).toBe("worth_it");
    expect(result.highestOverlap).toBeLessThan(50);
    expect(result.addsNewFamily).toBe(true);
    expect(result.newlyCoveredMoments.length).toBeGreaterThan(0);
  });

  it("returns sample_first when overlap is moderate without hitting skip or worth_it", () => {
    const owned = makeFragrance({
      id: "owned-1",
      notes: [
        { name: "Cinnamon", layer: "top" },
        { name: "Lavender", layer: "heart" },
        { name: "Vanilla", layer: "base" },
        { name: "Amber", layer: "base" },
      ],
    });
    const moderateMatch = makeFragrance({
      id: "cand-3",
      slug: "moderate",
      name: "Moderate",
      notes: [
        { name: "Bergamot", layer: "top" },
        { name: "Lavender", layer: "heart" },
        { name: "Vanilla", layer: "base" },
        { name: "Tonka Bean", layer: "base" },
      ],
    });

    const result = evaluateBlindBuy(moderateMatch, [owned]);

    expect(result.verdict).toBe("sample_first");
    expect(result.highestOverlap).toBeGreaterThanOrEqual(50);
    expect(result.highestOverlap).toBeLessThan(70);
  });

  it("returns sample_first instead of skip when overlap is high but the bottle fills a gap", () => {
    const nightOnly = makeFragrance({
      id: "owned-1",
      tempLowF: 25,
      tempHighF: 55,
      dayFit: 2,
      nightFit: 10,
      occasionFit: { office: 1, casual: 3, gym: 0, date: 10, formal: 8 },
    });
    const sameNotesDaytime = makeFragrance({
      id: "cand-4",
      slug: "daytime-twin",
      name: "Daytime Twin",
      tempLowF: 25,
      tempHighF: 55,
      dayFit: 10,
      nightFit: 10,
      occasionFit: { office: 10, casual: 9, gym: 0, date: 10, formal: 8 },
    });

    const result = evaluateBlindBuy(sameNotesDaytime, [nightOnly]);

    expect(result.highestOverlap).toBe(100);
    expect(result.newlyCoveredMoments.length).toBeGreaterThan(0);
    expect(result.verdict).toBe("sample_first");
  });
});
