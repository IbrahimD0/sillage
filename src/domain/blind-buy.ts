import {
  COVERAGE_THRESHOLD,
  computeCoverage,
  type CoverageMoment,
} from "./coverage";
import type { BlindBuyVerdict, Fragrance } from "./fragrance";
import { computeOverlap, type OverlapResult } from "./overlap";
import { scoreForContext } from "./wear-score";

export type ClosestOwnedBottle = {
  fragrance: Fragrance;
  overlap: OverlapResult;
};

export type BlindBuyEvaluation = {
  verdict: BlindBuyVerdict;
  closestOwned: ClosestOwnedBottle[];
  highestOverlap: number;
  newlyCoveredMoments: CoverageMoment[];
  addsNewFamily: boolean;
};

const SKIP_OVERLAP_THRESHOLD = 70;
const WORTH_IT_OVERLAP_LIMIT = 50;

export function evaluateBlindBuy(
  candidate: Fragrance,
  shelf: readonly Fragrance[],
): BlindBuyEvaluation {
  if (shelf.some((bottle) => bottle.id === candidate.id)) {
    return {
      verdict: "already_owned",
      closestOwned: [],
      highestOverlap: 100,
      newlyCoveredMoments: [],
      addsNewFamily: false,
    };
  }

  const coverage = computeCoverage(shelf);
  const newlyCoveredMoments = coverage.moments
    .filter((entry) => entry.status === "gap")
    .map((entry) => entry.moment)
    .filter((moment) => {
      const score = scoreForContext(candidate, {
        occasion: moment.occasion,
        timeOfDay: moment.timeOfDay,
        tempF: moment.tempF,
      });
      return score.total >= COVERAGE_THRESHOLD;
    });

  if (shelf.length === 0) {
    return {
      verdict: "starter",
      closestOwned: [],
      highestOverlap: 0,
      newlyCoveredMoments,
      addsNewFamily: true,
    };
  }

  const closestOwned: ClosestOwnedBottle[] = shelf
    .map((fragrance) => ({
      fragrance,
      overlap: computeOverlap(candidate, fragrance),
    }))
    .sort((left, right) => {
      if (right.overlap.percent !== left.overlap.percent) {
        return right.overlap.percent - left.overlap.percent;
      }
      return left.fragrance.name.localeCompare(right.fragrance.name);
    });

  const topMatch = closestOwned[0];
  const highestOverlap = topMatch ? topMatch.overlap.percent : 0;
  const addsNewFamily = !shelf.some(
    (bottle) => bottle.family === candidate.family,
  );

  let verdict: BlindBuyVerdict;
  if (
    highestOverlap >= SKIP_OVERLAP_THRESHOLD &&
    newlyCoveredMoments.length === 0
  ) {
    verdict = "skip";
  } else if (
    highestOverlap < WORTH_IT_OVERLAP_LIMIT &&
    (newlyCoveredMoments.length > 0 || addsNewFamily)
  ) {
    verdict = "worth_it";
  } else {
    verdict = "sample_first";
  }

  return {
    verdict,
    closestOwned,
    highestOverlap,
    newlyCoveredMoments,
    addsNewFamily,
  };
}
