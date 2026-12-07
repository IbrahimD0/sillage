import type { Fragrance, Occasion, TimeOfDay } from "./fragrance";
import { scoreForContext } from "./wear-score";

export type CoverageStatus = "gap" | "thin" | "covered";

export type CoverageMoment = {
  id: string;
  label: string;
  tempF: number;
  occasion: Occasion;
  timeOfDay: TimeOfDay;
};

export type MomentCoverage = {
  moment: CoverageMoment;
  count: number;
  status: CoverageStatus;
};

export type ShelfCoverage = {
  moments: MomentCoverage[];
  filledCount: number;
  totalMoments: number;
};

export const COVERAGE_THRESHOLD = 75;

const TEMPERATURE_BANDS: ReadonlyArray<{ tempF: number; label: string }> = [
  { tempF: 40, label: "Cold" },
  { tempF: 55, label: "Cool" },
  { tempF: 70, label: "Warm" },
  { tempF: 88, label: "Hot" },
];

const OCCASION_SLOTS: ReadonlyArray<{
  occasion: Occasion;
  timeOfDay: TimeOfDay;
  label: string;
}> = [
  { occasion: "office", timeOfDay: "day", label: "Office" },
  { occasion: "casual", timeOfDay: "day", label: "Casual" },
  { occasion: "gym", timeOfDay: "day", label: "Gym" },
  { occasion: "date", timeOfDay: "night", label: "Date" },
  { occasion: "formal", timeOfDay: "night", label: "Formal" },
];

export const COVERAGE_MOMENTS: readonly CoverageMoment[] =
  TEMPERATURE_BANDS.flatMap((band) =>
    OCCASION_SLOTS.map((slot) => ({
      id: `${band.tempF}-${slot.occasion}-${slot.timeOfDay}`,
      label: `${band.label} ${slot.label}`,
      tempF: band.tempF,
      occasion: slot.occasion,
      timeOfDay: slot.timeOfDay,
    })),
  );

function statusForCount(count: number): CoverageStatus {
  if (count === 0) {
    return "gap";
  }
  if (count === 1) {
    return "thin";
  }
  return "covered";
}

export function computeCoverage(shelf: readonly Fragrance[]): ShelfCoverage {
  const moments: MomentCoverage[] = COVERAGE_MOMENTS.map((moment) => {
    let count = 0;
    for (const bottle of shelf) {
      const score = scoreForContext(bottle, {
        occasion: moment.occasion,
        timeOfDay: moment.timeOfDay,
        tempF: moment.tempF,
      });
      if (score.total >= COVERAGE_THRESHOLD) {
        count += 1;
      }
    }

    return {
      moment,
      count,
      status: statusForCount(count),
    };
  });

  const filledCount = moments.filter((entry) => entry.status !== "gap").length;

  return {
    moments,
    filledCount,
    totalMoments: COVERAGE_MOMENTS.length,
  };
}
