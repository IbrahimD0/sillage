"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  Family,
  Fragrance,
  Occasion,
  TimeOfDay,
} from "@/domain/fragrance";
import { rankShelf } from "@/domain/wear-score";
import { fetchLocalTemperatureF } from "./fetch-weather";

type TodayViewProps = {
  shelf: readonly Fragrance[];
  onGoToShelf: () => void;
};

const OCCASION_OPTIONS: ReadonlyArray<{ id: Occasion; label: string }> = [
  { id: "casual", label: "Casual" },
  { id: "office", label: "Office" },
  { id: "date", label: "Date" },
  { id: "formal", label: "Formal" },
  { id: "gym", label: "Gym" },
];

function parseTemperature(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < -60 || value > 140) {
    return null;
  }
  return value;
}

function labelTimeOfDay(timeOfDay: TimeOfDay): string {
  switch (timeOfDay) {
    case "day":
      return "Daytime";
    case "night":
      return "Night";
    default: {
      const exhaustive: never = timeOfDay;
      throw new Error(`Unhandled time of day: ${String(exhaustive)}`);
    }
  }
}

function familyDotClass(family: Family): string {
  switch (family) {
    case "citrus":
      return "bg-family-citrus";
    case "aquatic":
      return "bg-family-aquatic";
    case "aromatic":
      return "bg-family-aromatic";
    case "woody":
      return "bg-family-woody";
    case "amber":
      return "bg-family-amber";
    case "gourmand":
      return "bg-family-gourmand";
    case "leather":
      return "bg-family-leather";
    case "floral":
      return "bg-family-floral";
    default: {
      const exhaustive: never = family;
      throw new Error(`Unhandled fragrance family: ${String(exhaustive)}`);
    }
  }
}

function scoreBarPercent(value: number, max: number): string {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return `${pct}%`;
}

export function TodayView({ shelf, onGoToShelf }: TodayViewProps) {
  const [occasion, setOccasion] = useState<Occasion>("casual");
  const [tempInput, setTempInput] = useState("");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay | null>(null);
  const [locating, setLocating] = useState(false);
  const [weatherNote, setWeatherNote] = useState<string | null>(null);

  useEffect(() => {
    const hour = new Date().getHours();
    setTimeOfDay(hour >= 6 && hour < 18 ? "day" : "night");
  }, []);

  const parsedTempF = useMemo(() => parseTemperature(tempInput), [tempInput]);

  const ranked = useMemo(() => {
    if (shelf.length === 0 || parsedTempF === null || timeOfDay === null) {
      return [];
    }
    return rankShelf(shelf, {
      occasion,
      timeOfDay,
      tempF: parsedTempF,
    });
  }, [shelf, occasion, timeOfDay, parsedTempF]);

  async function handleUseLocation() {
    setWeatherNote(null);
    setLocating(true);
    try {
      const result = await fetchLocalTemperatureF();
      if (result.ok) {
        setTempInput(String(result.tempF));
        setWeatherNote(`Loaded ${result.tempF}°F from your current location.`);
      } else {
        setWeatherNote(result.message);
      }
    } finally {
      setLocating(false);
    }
  }

  const topPick = ranked[0];
  const restOfShelf = ranked.slice(1);

  return (
    <section aria-labelledby="today-heading">
      <div className="border-b border-hairline pb-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1
            id="today-heading"
            className="font-serif text-3xl font-normal tracking-tight text-ink"
          >
            What to wear today
          </h1>
          {timeOfDay ? (
            <p className="text-sm text-ink-muted">
              {labelTimeOfDay(timeOfDay)} · from local clock
            </p>
          ) : null}
        </div>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Rank your shelf by occasion, time of day, and outside temperature.
        </p>
      </div>

      {shelf.length === 0 ? (
        <div className="mt-8 border border-hairline bg-surface px-6 py-12 text-center">
          <p className="font-serif text-xl text-ink">
            Your shelf has no bottles to rank yet.
          </p>
          <p className="mt-2 text-sm text-ink-secondary">
            Add bottles or load the starter shelf first.
          </p>
          <button
            type="button"
            onClick={onGoToShelf}
            className="mt-5 cursor-pointer bg-accent px-4 py-2 text-sm text-surface transition-colors hover:bg-accent-hover"
          >
            Go to Shelf
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          <div className="space-y-5 border-b border-hairline pb-7">
            <div>
              <p className="text-xs text-ink-muted">Occasion</p>
              <div
                role="radiogroup"
                aria-label="Occasion"
                className="mt-2.5 flex flex-wrap gap-2"
              >
                {OCCASION_OPTIONS.map((option) => {
                  const selected = occasion === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setOccasion(option.id)}
                      className={`cursor-pointer border px-4 py-1.5 text-sm transition-colors ${
                        selected
                          ? "border-ink bg-accent text-surface"
                          : "border-hairline-strong bg-surface text-ink-secondary hover:border-ink hover:text-ink"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="today-temp-input"
                className="block text-xs text-ink-muted"
              >
                Temperature (°F)
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <div className="relative w-36">
                  <input
                    id="today-temp-input"
                    type="number"
                    min={-60}
                    max={140}
                    value={tempInput}
                    onChange={(event) => {
                      setTempInput(event.target.value);
                      if (weatherNote) {
                        setWeatherNote(null);
                      }
                    }}
                    placeholder="e.g. 68"
                    className="w-full border border-hairline-strong bg-surface py-2 pl-3.5 pr-9 tabular-nums text-sm text-ink transition-colors focus:border-ink"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-muted">
                    °F
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleUseLocation}
                  disabled={locating}
                  className="cursor-pointer border border-hairline-strong bg-surface px-4 py-2 text-sm text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {locating ? "Checking location..." : "Use my location"}
                </button>
              </div>

              {weatherNote ? (
                <p role="status" className="mt-2.5 text-sm text-ink-secondary">
                  {weatherNote}
                </p>
              ) : null}

              {tempInput.trim().length > 0 && parsedTempF === null ? (
                <p role="alert" className="mt-2 text-sm text-negative">
                  Enter a temperature between -60°F and 140°F.
                </p>
              ) : null}
            </div>
          </div>

          {parsedTempF === null || !topPick ? (
            <div className="border border-hairline bg-surface px-6 py-10 text-center">
              <p className="font-serif text-xl text-ink">
                Enter a temperature to rank your shelf
              </p>
              <p className="mt-2 text-sm text-ink-secondary">
                Type the outside temperature in °F above, or click Use my
                location.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              <article
                key={topPick.fragrance.id}
                className="animate-top-pick border border-hairline-strong bg-surface p-6 sm:p-8"
              >
                <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs text-ink-muted">Top pick</p>
                    <h2 className="mt-2 font-serif text-3xl font-normal tracking-tight text-ink">
                      {topPick.fragrance.name}{" "}
                      <span className="font-sans text-sm text-ink-muted">
                        {topPick.fragrance.concentration}
                      </span>
                    </h2>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 tabular-nums text-sm text-ink-secondary">
                      <span>{topPick.fragrance.house}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`inline-block h-2 w-2 rounded-full ${familyDotClass(topPick.fragrance.family)}`}
                        />
                        <span>{topPick.fragrance.family}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Ideal {topPick.fragrance.tempLowF}–
                        {topPick.fragrance.tempHighF}°F
                      </span>
                    </p>
                    <p className="mt-4 text-sm text-ink">
                      {topPick.score.weakestNote
                        ? topPick.score.weakestNote
                        : "Balanced fit across occasion, time of day, and weather."}
                    </p>
                  </div>

                  <div className="shrink-0 sm:text-right">
                    <p className="font-serif tabular-nums text-5xl font-normal leading-none text-ink">
                      {topPick.score.total}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">out of 100</p>
                  </div>
                </div>

                <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-hairline pt-5 text-sm">
                  <div>
                    <dt className="text-xs text-ink-muted">Occasion</dt>
                    <dd className="mt-1 font-serif tabular-nums text-xl text-ink">
                      {topPick.score.occasion}
                      <span className="font-sans text-xs text-ink-muted">
                        {" "}
                        / 40
                      </span>
                    </dd>
                    <div
                      aria-hidden="true"
                      className="mt-2 h-0.5 w-full bg-hairline"
                    >
                      <div
                        className="h-full bg-ink transition-[width] duration-150"
                        style={{
                          width: scoreBarPercent(topPick.score.occasion, 40),
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Time</dt>
                    <dd className="mt-1 font-serif tabular-nums text-xl text-ink">
                      {topPick.score.time}
                      <span className="font-sans text-xs text-ink-muted">
                        {" "}
                        / 30
                      </span>
                    </dd>
                    <div
                      aria-hidden="true"
                      className="mt-2 h-0.5 w-full bg-hairline"
                    >
                      <div
                        className="h-full bg-ink transition-[width] duration-150"
                        style={{
                          width: scoreBarPercent(topPick.score.time, 30),
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Weather</dt>
                    <dd className="mt-1 font-serif tabular-nums text-xl text-ink">
                      {topPick.score.weather}
                      <span className="font-sans text-xs text-ink-muted">
                        {" "}
                        / 30
                      </span>
                    </dd>
                    <div
                      aria-hidden="true"
                      className="mt-2 h-0.5 w-full bg-hairline"
                    >
                      <div
                        className="h-full bg-ink transition-[width] duration-150"
                        style={{
                          width: scoreBarPercent(topPick.score.weather, 30),
                        }}
                      />
                    </div>
                  </div>
                </dl>
              </article>

              {restOfShelf.length > 0 ? (
                <div>
                  <h3 className="font-serif text-xl font-normal text-ink">
                    Rest of your shelf
                  </h3>
                  <ol className="mt-3 divide-y divide-hairline border-t border-hairline">
                    {restOfShelf.map((item, idx) => (
                      <li
                        key={item.fragrance.id}
                        className="flex items-start justify-between gap-4 py-4"
                      >
                        <div className="flex min-w-0 gap-4">
                          <span className="w-5 shrink-0 pt-1 tabular-nums text-sm text-ink-muted">
                            {idx + 2}
                          </span>
                          <div className="min-w-0">
                            <p className="font-serif text-lg text-ink">
                              {item.fragrance.name}{" "}
                              <span className="font-sans text-xs text-ink-muted">
                                {item.fragrance.concentration}
                              </span>
                            </p>
                            <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-ink-secondary">
                              <span>{item.fragrance.house}</span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  aria-hidden="true"
                                  className={`inline-block h-1.5 w-1.5 rounded-full ${familyDotClass(item.fragrance.family)}`}
                                />
                                <span>{item.fragrance.family}</span>
                              </span>
                              {item.score.weakestNote ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.score.weakestNote}</span>
                                </>
                              ) : null}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-serif tabular-nums text-2xl text-ink">
                            {item.score.total}
                          </p>
                          <p className="tabular-nums text-xs text-ink-muted">
                            {item.score.occasion}/{item.score.time}/
                            {item.score.weather}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
