import { describe, expect, it } from "vitest";
import type { Fragrance } from "./fragrance";
import { computeWeatherFit, rankShelf, scoreForContext } from "./wear-score";

function makeFragrance(overrides: Partial<Fragrance> = {}): Fragrance {
  return {
    id: "frag-1",
    slug: "test-bottle",
    name: "Test Bottle",
    house: "Test House",
    concentration: "edp",
    family: "amber",
    tempLowF: 40,
    tempHighF: 70,
    dayFit: 8,
    nightFit: 9,
    notes: [],
    occasionFit: {
      office: 8,
      casual: 8,
      gym: 2,
      date: 9,
      formal: 8,
    },
    ...overrides,
  };
}

describe("computeWeatherFit", () => {
  it("returns 10 when temperature is inside the inclusive range", () => {
    expect(computeWeatherFit(40, 40, 70)).toBe(10);
    expect(computeWeatherFit(55, 40, 70)).toBe(10);
    expect(computeWeatherFit(70, 40, 70)).toBe(10);
  });

  it("drops by 1 point for every 2.5 degrees outside the range", () => {
    expect(computeWeatherFit(37.5, 40, 70)).toBe(9);
    expect(computeWeatherFit(75, 40, 70)).toBe(8);
  });

  it("floors at 0 when temperature is far outside the range", () => {
    expect(computeWeatherFit(15, 40, 70)).toBe(0);
    expect(computeWeatherFit(105, 40, 70)).toBe(0);
  });
});

describe("scoreForContext", () => {
  it("weights occasion by 4, time by 3, and weather by 3 and flags the weakest under 80%", () => {
    const freshBottle = makeFragrance({
      tempLowF: 65,
      tempHighF: 95,
      dayFit: 10,
      nightFit: 5,
      occasionFit: { office: 9, casual: 9, gym: 9, date: 6, formal: 5 },
    });

    const coldDay = scoreForContext(freshBottle, {
      occasion: "office",
      timeOfDay: "day",
      tempF: 41,
    });

    expect(coldDay.occasion).toBe(36);
    expect(coldDay.time).toBe(30);
    expect(coldDay.weather).toBe(1);
    expect(coldDay.total).toBe(67);
    expect(coldDay.weakest).toBe("weather");
    expect(coldDay.weakestNote).toBe("Too light for 41°F");
  });

  it("leaves weakest null when all three components meet 80% of maximum", () => {
    const balanced = makeFragrance({
      tempLowF: 45,
      tempHighF: 75,
      dayFit: 9,
      nightFit: 9,
      occasionFit: { office: 9, casual: 9, gym: 9, date: 9, formal: 9 },
    });

    const result = scoreForContext(balanced, {
      occasion: "office",
      timeOfDay: "day",
      tempF: 60,
    });

    expect(result.total).toBe(93);
    expect(result.weakest).toBeNull();
    expect(result.weakestNote).toBeNull();
  });
});

describe("rankShelf", () => {
  it("breaks ties by occasion fit descending and then bottle name ascending", () => {
    const betaHigherOccasion = makeFragrance({
      id: "1",
      slug: "beta",
      name: "Beta",
      dayFit: 6,
      occasionFit: { office: 9, casual: 5, gym: 0, date: 5, formal: 5 },
    });
    const alphaLowerOccasion = makeFragrance({
      id: "2",
      slug: "alpha",
      name: "Alpha",
      dayFit: 10,
      occasionFit: { office: 6, casual: 5, gym: 0, date: 5, formal: 5 },
    });
    const zetaSameAll = makeFragrance({
      id: "3",
      slug: "zeta",
      name: "Zeta",
      dayFit: 6,
      occasionFit: { office: 9, casual: 5, gym: 0, date: 5, formal: 5 },
    });

    // beta & zeta: 9*4 + 6*3 + 10*3 = 84; alpha: 6*4 + 10*3 + 10*3 = 84
    const ranked = rankShelf(
      [zetaSameAll, alphaLowerOccasion, betaHigherOccasion],
      { occasion: "office", timeOfDay: "day", tempF: 55 },
    );

    expect(ranked.map((entry) => entry.fragrance.name)).toEqual([
      "Beta",
      "Zeta",
      "Alpha",
    ]);
  });
});
