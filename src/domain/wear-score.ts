import type { Fragrance, Occasion, TimeOfDay } from "./fragrance";

export type WearContext = {
  occasion: Occasion;
  timeOfDay: TimeOfDay;
  tempF: number;
};

export type ScoreComponent = "occasion" | "time" | "weather";

export type WearScore = {
  total: number;
  occasion: number;
  time: number;
  weather: number;
  weakest: ScoreComponent | null;
  weakestNote: string | null;
};

export type RankedFragrance = {
  fragrance: Fragrance;
  score: WearScore;
};

const WEATHER_STEP_F = 2.5;
const MAX_OCCASION_SCORE = 40;
const MAX_TIME_SCORE = 30;
const MAX_WEATHER_SCORE = 30;
const WEAK_RATIO_THRESHOLD = 0.8;

export function computeWeatherFit(
  tempF: number,
  lowF: number,
  highF: number,
): number {
  if (tempF >= lowF && tempF <= highF) {
    return 10;
  }

  const distance = tempF < lowF ? lowF - tempF : tempF - highF;
  return Math.max(0, 10 - distance / WEATHER_STEP_F);
}

function getTimeFit(fragrance: Fragrance, timeOfDay: TimeOfDay): number {
  switch (timeOfDay) {
    case "day":
      return fragrance.dayFit;
    case "night":
      return fragrance.nightFit;
    default: {
      const exhaustive: never = timeOfDay;
      throw new Error(`Unhandled time of day: ${String(exhaustive)}`);
    }
  }
}

function describeWeakestComponent(
  component: ScoreComponent,
  fragrance: Fragrance,
  ctx: WearContext,
): string {
  switch (component) {
    case "weather": {
      const roundedTemp = Math.round(ctx.tempF);
      if (ctx.tempF < fragrance.tempLowF) {
        return `Too light for ${roundedTemp}°F`;
      }
      return `Heavy for ${roundedTemp}°F`;
    }
    case "time":
      return ctx.timeOfDay === "day"
        ? "Better suited for night"
        : "Better suited for daytime";
    case "occasion":
      return `Not built for ${ctx.occasion}`;
    default: {
      const exhaustive: never = component;
      throw new Error(`Unhandled score component: ${String(exhaustive)}`);
    }
  }
}

export function scoreForContext(
  fragrance: Fragrance,
  ctx: WearContext,
): WearScore {
  const occasion = fragrance.occasionFit[ctx.occasion] * 4;
  const time = getTimeFit(fragrance, ctx.timeOfDay) * 3;
  const weatherFit = computeWeatherFit(
    ctx.tempF,
    fragrance.tempLowF,
    fragrance.tempHighF,
  );
  const weather = Math.round(weatherFit * 3);
  const total = occasion + time + weather;

  const ratios: ReadonlyArray<{ component: ScoreComponent; ratio: number }> = [
    { component: "occasion", ratio: occasion / MAX_OCCASION_SCORE },
    { component: "time", ratio: time / MAX_TIME_SCORE },
    { component: "weather", ratio: weather / MAX_WEATHER_SCORE },
  ];

  let lowest = ratios[0];
  for (const entry of ratios) {
    if (lowest && entry.ratio < lowest.ratio) {
      lowest = entry;
    }
  }

  const weakest =
    lowest && lowest.ratio < WEAK_RATIO_THRESHOLD ? lowest.component : null;
  const weakestNote = weakest
    ? describeWeakestComponent(weakest, fragrance, ctx)
    : null;

  return {
    total,
    occasion,
    time,
    weather,
    weakest,
    weakestNote,
  };
}

export function rankShelf(
  shelf: readonly Fragrance[],
  ctx: WearContext,
): RankedFragrance[] {
  return shelf
    .map((fragrance) => ({
      fragrance,
      score: scoreForContext(fragrance, ctx),
    }))
    .sort((left, right) => {
      if (right.score.total !== left.score.total) {
        return right.score.total - left.score.total;
      }
      if (right.score.occasion !== left.score.occasion) {
        return right.score.occasion - left.score.occasion;
      }
      return left.fragrance.name.localeCompare(right.fragrance.name);
    });
}
