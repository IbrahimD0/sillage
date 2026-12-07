"use client";

import { useMemo, useState } from "react";
import {
  evaluateBlindBuy,
  type BlindBuyEvaluation,
} from "@/domain/blind-buy";
import { COVERAGE_MOMENTS } from "@/domain/coverage";
import {
  NOTE_LAYERS,
  type BlindBuyVerdict,
  type Family,
  type Fragrance,
  type NoteLayer,
} from "@/domain/fragrance";

type BlindBuyViewProps = {
  catalog: readonly Fragrance[];
  shelf: readonly Fragrance[];
  onAddBottle: (fragranceId: string) => Promise<string | null>;
};

type VerdictPresentation = {
  label: string;
  toneClass: string;
  summary: string;
};

function describeVerdict(
  candidate: Fragrance,
  evaluation: BlindBuyEvaluation,
): VerdictPresentation {
  const verdict: BlindBuyVerdict = evaluation.verdict;
  const closest = evaluation.closestOwned[0];

  switch (verdict) {
    case "already_owned":
      return {
        label: "Already on your shelf",
        toneClass: "border-hairline-strong bg-surface-subtle text-ink",
        summary: "You already own this bottle.",
      };
    case "starter":
      return {
        label: "Strong first bottle",
        toneClass: "border-positive/30 bg-positive-bg text-positive",
        summary:
          evaluation.newlyCoveredMoments.length > 0
            ? `Your shelf is empty. This would cover ${evaluation.newlyCoveredMoments.length} of ${COVERAGE_MOMENTS.length} moments right away.`
            : "Your shelf is empty. Any bottle you love makes a clean starting point.",
      };
    case "skip":
      return {
        label: "Skip it",
        toneClass: "border-negative/30 bg-negative-bg text-negative",
        summary: closest
          ? `${evaluation.highestOverlap}% overlap with ${closest.fragrance.name} and it adds no new moments.`
          : `${evaluation.highestOverlap}% overlap with your shelf and no new moments covered.`,
      };
    case "worth_it": {
      const reasons: string[] = [];
      if (evaluation.newlyCoveredMoments.length > 0) {
        const count = evaluation.newlyCoveredMoments.length;
        reasons.push(
          `covers ${count} new ${count === 1 ? "moment" : "moments"}`,
        );
      }
      if (evaluation.addsNewFamily) {
        reasons.push(`adds the ${candidate.family} family`);
      }
      return {
        label: "Worth the blind buy",
        toneClass: "border-positive/30 bg-positive-bg text-positive",
        summary: `Low overlap (${evaluation.highestOverlap}% max) and ${reasons.join(" and ")}.`,
      };
    }
    case "sample_first":
      return {
        label: "Sample first",
        toneClass: "border-caution/30 bg-caution-bg text-caution",
        summary: closest
          ? `${evaluation.highestOverlap}% overlap with ${closest.fragrance.name}. Worth trying on skin before buying a full bottle.`
          : "Worth sampling on skin before committing to a full bottle.",
      };
    default: {
      const exhaustive: never = verdict;
      throw new Error(`Unhandled blind-buy verdict: ${String(exhaustive)}`);
    }
  }
}

function notesForLayer(fragrance: Fragrance, layer: NoteLayer): string[] {
  return fragrance.notes
    .filter((note) => note.layer === layer)
    .map((note) => note.name);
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

export function BlindBuyView({
  catalog,
  shelf,
  onAddBottle,
}: BlindBuyViewProps) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const ownedIds = useMemo(
    () => new Set(shelf.map((bottle) => bottle.id)),
    [shelf],
  );

  const filteredCatalog = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) {
      return catalog;
    }

    return catalog.filter((bottle) => {
      const haystack = [
        bottle.name,
        bottle.house,
        bottle.family,
        bottle.concentration,
        ...bottle.notes.map((note) => note.name),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [catalog, query]);

  const selectedBottle = useMemo(() => {
    if (!selectedId) {
      return null;
    }
    const found = catalog.find((bottle) => bottle.id === selectedId);
    return found ? found : null;
  }, [catalog, selectedId]);

  const evaluation = useMemo(() => {
    if (!selectedBottle) {
      return null;
    }
    return evaluateBlindBuy(selectedBottle, shelf);
  }, [selectedBottle, shelf]);

  async function handleAddSelected() {
    if (!selectedBottle) {
      return;
    }
    const targetId = selectedBottle.id;
    setAddError(null);
    setAdding(true);
    try {
      const error = await onAddBottle(targetId);
      if (error && targetId === selectedId) {
        setAddError(error);
      }
    } finally {
      setAdding(false);
    }
  }

  const verdictDisplay =
    selectedBottle && evaluation
      ? describeVerdict(selectedBottle, evaluation)
      : null;

  return (
    <section aria-labelledby="blind-buy-heading">
      <div className="border-b border-hairline pb-6">
        <h1
          id="blind-buy-heading"
          className="font-serif text-3xl font-normal tracking-tight text-ink"
        >
          Blind buy check
        </h1>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Pick any bottle in the catalog to see how much it overlaps with your
          shelf and what new moments it unlocks.
        </p>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <label htmlFor="blind-buy-search" className="sr-only">
            Search catalog bottles
          </label>
          <input
            id="blind-buy-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search catalog by name, house, or note..."
            className="w-full border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-ink"
          />

          <div className="mt-4 max-h-[30rem] overflow-y-auto border-t border-hairline">
            {filteredCatalog.length === 0 ? (
              <p className="py-8 text-sm text-ink-muted">
                No bottles match &ldquo;{query.trim()}&rdquo;.
              </p>
            ) : (
              <ul className="divide-y divide-hairline">
                {filteredCatalog.map((bottle) => {
                  const isSelected = bottle.id === selectedId;
                  const isOwned = ownedIds.has(bottle.id);

                  return (
                    <li key={bottle.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(bottle.id);
                          setAddError(null);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-3 text-left transition-colors ${
                          isSelected
                            ? "bg-surface-subtle"
                            : "hover:bg-surface-subtle/60"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-serif text-base text-ink">
                            {bottle.name}{" "}
                            <span className="font-sans text-xs text-ink-muted">
                              {bottle.concentration}
                            </span>
                          </p>
                          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-ink-secondary">
                            <span>{bottle.house}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className={`inline-block h-1.5 w-1.5 rounded-full ${familyDotClass(bottle.family)}`}
                              />
                              <span>{bottle.family}</span>
                            </span>
                          </p>
                        </div>
                        {isOwned ? (
                          <span className="shrink-0 text-xs text-ink-muted">
                            On shelf
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          {!selectedBottle || !evaluation || !verdictDisplay ? (
            <div className="border border-hairline bg-surface px-6 py-12 text-center">
              <p className="font-serif text-xl text-ink">
                Select a bottle to evaluate
              </p>
              <p className="mt-2 text-sm text-ink-secondary">
                Compare note overlap, family variety, and gap coverage against
                the {shelf.length}{" "}
                {shelf.length === 1 ? "bottle" : "bottles"} on your shelf.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              <div className={`border px-6 py-6 ${verdictDisplay.toneClass}`}>
                <p className="font-serif text-3xl font-normal tracking-tight">
                  {verdictDisplay.label}
                </p>
                <p className="mt-2 tabular-nums text-sm leading-relaxed opacity-90">
                  {verdictDisplay.summary}
                </p>
              </div>

              <div className="border-b border-hairline pb-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-serif text-2xl font-normal text-ink">
                      {selectedBottle.name}{" "}
                      <span className="font-sans text-xs text-ink-muted">
                        {selectedBottle.concentration}
                      </span>
                    </h2>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 tabular-nums text-sm text-ink-secondary">
                      <span>{selectedBottle.house}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`inline-block h-2 w-2 rounded-full ${familyDotClass(selectedBottle.family)}`}
                        />
                        <span>{selectedBottle.family}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Ideal {selectedBottle.tempLowF}–
                        {selectedBottle.tempHighF}°F
                      </span>
                    </p>
                  </div>
                  {evaluation.verdict !== "already_owned" ? (
                    <button
                      type="button"
                      onClick={handleAddSelected}
                      disabled={adding}
                      className="shrink-0 cursor-pointer border border-hairline-strong bg-surface px-3.5 py-1.5 text-sm text-ink transition-colors hover:border-ink disabled:opacity-50"
                    >
                      {adding ? "Adding..." : "Add to shelf"}
                    </button>
                  ) : null}
                </div>

                {addError ? (
                  <p role="alert" className="mt-3 text-sm text-negative">
                    {addError}
                  </p>
                ) : null}

                <dl className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
                  {NOTE_LAYERS.map((layer) => {
                    const layerNotes = notesForLayer(selectedBottle, layer);
                    return (
                      <div key={layer}>
                        <dt className="text-xs capitalize text-ink-muted">
                          {layer} notes
                        </dt>
                        <dd className="mt-0.5 text-ink-secondary">
                          {layerNotes.length > 0
                            ? layerNotes.join(", ")
                            : "None listed"}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>

              {evaluation.closestOwned.length > 0 ? (
                <div className="border-b border-hairline pb-6">
                  <h3 className="font-serif text-xl font-normal text-ink">
                    Closest on your shelf
                  </h3>
                  <ul className="mt-4 divide-y divide-hairline">
                    {evaluation.closestOwned.slice(0, 3).map((match) => (
                      <li
                        key={match.fragrance.id}
                        className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="font-serif text-lg text-ink">
                            {match.fragrance.name}
                          </p>
                          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-ink-secondary">
                            <span>{match.fragrance.house}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className={`inline-block h-1.5 w-1.5 rounded-full ${familyDotClass(match.fragrance.family)}`}
                              />
                              <span>{match.fragrance.family}</span>
                            </span>
                          </p>
                          <p className="mt-1 text-xs text-ink-muted">
                            {match.overlap.sharedNotes.length > 0
                              ? `Shared notes: ${match.overlap.sharedNotes.join(", ")}`
                              : "No shared notes"}
                          </p>
                        </div>
                        <p className="shrink-0 font-serif tabular-nums text-2xl text-ink">
                          {match.overlap.percent}%
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {evaluation.verdict !== "already_owned" ? (
                <div>
                  <h3 className="font-serif text-xl font-normal text-ink">
                    Newly covered moments
                  </h3>
                  {evaluation.newlyCoveredMoments.length === 0 ? (
                    <p className="mt-2 text-sm text-ink-secondary">
                      Adds no new moments beyond what your shelf already covers.
                    </p>
                  ) : (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {evaluation.newlyCoveredMoments.map((moment) => (
                        <li
                          key={moment.id}
                          className="border border-hairline bg-surface px-3 py-1 tabular-nums text-sm text-ink-secondary"
                        >
                          {moment.label} ({moment.tempF}°F)
                        </li>
                      ))}
                    </ul>
                  )}

                  {evaluation.addsNewFamily &&
                  evaluation.verdict !== "starter" ? (
                    <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-secondary">
                      <span>Opens a new family on your shelf:</span>
                      <span className="inline-flex items-center gap-1.5 text-ink">
                        <span
                          aria-hidden="true"
                          className={`inline-block h-2 w-2 rounded-full ${familyDotClass(selectedBottle.family)}`}
                        />
                        <span>{selectedBottle.family}</span>
                      </span>
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
