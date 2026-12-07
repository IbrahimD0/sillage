import { describe, expect, it } from "vitest";
import type { Fragrance } from "./fragrance";
import { computeOverlap } from "./overlap";

function makeFragrance(overrides: Partial<Fragrance> = {}): Fragrance {
  return {
    id: "frag-1",
    slug: "bottle-a",
    name: "Bottle A",
    house: "House A",
    concentration: "edp",
    family: "gourmand",
    tempLowF: 30,
    tempHighF: 60,
    dayFit: 5,
    nightFit: 9,
    notes: [
      { name: "Bergamot", layer: "top" },
      { name: "Lavender", layer: "heart" },
      { name: "Vanilla", layer: "base" },
    ],
    occasionFit: {
      office: 5,
      casual: 7,
      gym: 0,
      date: 9,
      formal: 7,
    },
    ...overrides,
  };
}

describe("computeOverlap", () => {
  it("returns 100 percent and all notes for identical bottles", () => {
    const bottle = makeFragrance();
    const result = computeOverlap(bottle, bottle);

    expect(result.percent).toBe(100);
    expect(result.sharedNotes).toEqual(["Vanilla", "Lavender", "Bergamot"]);
  });

  it("returns 0 percent and no shared notes for disjoint bottles in different families", () => {
    const amberBottle = makeFragrance({
      family: "amber",
      notes: [
        { name: "Tobacco", layer: "base" },
        { name: "Cardamom", layer: "heart" },
      ],
    });
    const citrusBottle = makeFragrance({
      family: "citrus",
      notes: [
        { name: "Lemon", layer: "top" },
        { name: "Neroli", layer: "top" },
      ],
    });

    const result = computeOverlap(amberBottle, citrusBottle);
    expect(result.percent).toBe(0);
    expect(result.sharedNotes).toEqual([]);
  });

  it("weights shared base notes higher than shared top notes", () => {
    const sharedBaseA = makeFragrance({
      family: "woody",
      notes: [
        { name: "Bergamot", layer: "top" },
        { name: "Cedar", layer: "base" },
      ],
    });
    const sharedBaseB = makeFragrance({
      family: "amber",
      notes: [
        { name: "Lemon", layer: "top" },
        { name: "Cedar", layer: "base" },
      ],
    });

    const sharedTopA = makeFragrance({
      family: "woody",
      notes: [
        { name: "Bergamot", layer: "top" },
        { name: "Cedar", layer: "base" },
      ],
    });
    const sharedTopB = makeFragrance({
      family: "amber",
      notes: [
        { name: "Bergamot", layer: "top" },
        { name: "Vanilla", layer: "base" },
      ],
    });

    const baseResult = computeOverlap(sharedBaseA, sharedBaseB);
    const topResult = computeOverlap(sharedTopA, sharedTopB);

    expect(baseResult.percent).toBeGreaterThan(topResult.percent);
    expect(baseResult.sharedNotes).toEqual(["Cedar"]);
    expect(topResult.sharedNotes).toEqual(["Bergamot"]);
  });

  it("is symmetric regardless of argument order and uses highest weight for multi-layer notes", () => {
    const bottleA = makeFragrance({
      family: "amber",
      notes: [
        { name: "Amber", layer: "top" },
        { name: "Amber", layer: "base" },
        { name: "Ginger", layer: "heart" },
      ],
    });
    const bottleB = makeFragrance({
      family: "gourmand",
      notes: [
        { name: "Amber", layer: "base" },
        { name: "Vanilla", layer: "base" },
      ],
    });

    const forward = computeOverlap(bottleA, bottleB);
    const reverse = computeOverlap(bottleB, bottleA);

    expect(forward.percent).toBe(reverse.percent);
    expect(forward.sharedNotes).toEqual(reverse.sharedNotes);
    // Amber (3) shared out of union Amber(3) + Ginger(2) + Vanilla(3) = 8 -> 3/8 * 80 = 30
    expect(forward.percent).toBe(30);
  });
});
