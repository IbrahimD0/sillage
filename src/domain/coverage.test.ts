import { describe, expect, it } from "vitest";
import { computeCoverage } from "./coverage";
import type { Fragrance } from "./fragrance";

function makeFragrance(overrides: Partial<Fragrance> = {}): Fragrance {
  return {
    id: "frag-1",
    slug: "bottle-1",
    name: "Bottle One",
    house: "House One",
    concentration: "edp",
    family: "amber",
    tempLowF: 30,
    tempHighF: 55,
    dayFit: 3,
    nightFit: 10,
    notes: [],
    occasionFit: {
      office: 2,
      casual: 3,
      gym: 0,
      date: 10,
      formal: 9,
    },
    ...overrides,
  };
}

describe("computeCoverage", () => {
  it("marks all 20 moments as gaps for an empty shelf", () => {
    const coverage = computeCoverage([]);

    expect(coverage.totalMoments).toBe(20);
    expect(coverage.filledCount).toBe(0);
    expect(coverage.moments.every((entry) => entry.status === "gap")).toBe(
      true,
    );
  });

  it("marks a moment as thin when one bottle qualifies at 75 or above", () => {
    const winterDate = makeFragrance();
    const coverage = computeCoverage([winterDate]);

    const coldDate = coverage.moments.find(
      (entry) => entry.moment.id === "40-date-night",
    );
    const hotGym = coverage.moments.find(
      (entry) => entry.moment.id === "88-gym-day",
    );

    expect(coldDate?.count).toBe(1);
    expect(coldDate?.status).toBe("thin");
    expect(hotGym?.count).toBe(0);
    expect(hotGym?.status).toBe("gap");
  });

  it("marks a moment as covered when two or more bottles qualify", () => {
    const first = makeFragrance({ id: "frag-1", slug: "first" });
    const second = makeFragrance({ id: "frag-2", slug: "second" });
    const coverage = computeCoverage([first, second]);

    const coldDate = coverage.moments.find(
      (entry) => entry.moment.id === "40-date-night",
    );

    expect(coldDate?.count).toBe(2);
    expect(coldDate?.status).toBe("covered");
  });
});
