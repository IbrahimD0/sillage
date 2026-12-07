"use client";

import { useMemo, useState } from "react";
import { computeCoverage } from "@/domain/coverage";
import type { AddedVia, Family, Fragrance } from "@/domain/fragrance";
import { AddBottleModal } from "./add-bottle-modal";
import type { ShelfEntry } from "./load-shelf";

type ShelfViewProps = {
  catalog: readonly Fragrance[];
  entries: readonly ShelfEntry[];
  addModalOpen: boolean;
  onAddModalOpenChange: (open: boolean) => void;
  onAddBottle: (fragranceId: string) => Promise<string | null>;
  onRemoveEntry: (entry: ShelfEntry, bottleName: string) => Promise<void>;
  onLoadStarter: () => Promise<string | null>;
  onOpenScan: () => void;
};

function labelAddedVia(source: AddedVia): string {
  switch (source) {
    case "search":
      return "Added via search";
    case "photo":
      return "Added from photo";
    case "starter":
      return "Starter shelf";
    default: {
      const exhaustive: never = source;
      throw new Error(`Unhandled shelf source: ${String(exhaustive)}`);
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

export function ShelfView({
  catalog,
  entries,
  addModalOpen,
  onAddModalOpenChange,
  onAddBottle,
  onRemoveEntry,
  onLoadStarter,
  onOpenScan,
}: ShelfViewProps) {
  const [loadingStarter, setLoadingStarter] = useState(false);
  const [removingIds, setRemovingIds] = useState<Set<string>>(() => new Set());
  const [actionError, setActionError] = useState<string | null>(null);

  const catalogById = useMemo(() => {
    const map = new Map<string, Fragrance>();
    for (const bottle of catalog) {
      map.set(bottle.id, bottle);
    }
    return map;
  }, [catalog]);

  const resolvedShelf = useMemo(() => {
    const items: Array<{ entry: ShelfEntry; fragrance: Fragrance }> = [];
    for (const entry of entries) {
      const fragrance = catalogById.get(entry.fragranceId);
      if (fragrance) {
        items.push({ entry, fragrance });
      }
    }
    return items;
  }, [entries, catalogById]);

  const ownedIds = useMemo(
    () => new Set(entries.map((entry) => entry.fragranceId)),
    [entries],
  );

  const coverage = useMemo(
    () => computeCoverage(resolvedShelf.map((item) => item.fragrance)),
    [resolvedShelf],
  );

  async function handleStarterClick() {
    setActionError(null);
    setLoadingStarter(true);
    try {
      const error = await onLoadStarter();
      if (error) {
        setActionError(error);
      }
    } finally {
      setLoadingStarter(false);
    }
  }

  async function handleRemove(entry: ShelfEntry, name: string) {
    setActionError(null);
    setRemovingIds((prev) => new Set(prev).add(entry.id));
    try {
      await onRemoveEntry(entry, name);
    } finally {
      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.delete(entry.id);
        return next;
      });
    }
  }

  return (
    <section aria-labelledby="shelf-heading">
      {resolvedShelf.length === 0 ? (
        <div className="py-12">
          <h1
            id="shelf-heading"
            className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl"
          >
            Your shelf is empty.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-secondary">
            I blind-bought two bottles that smell the same. This stops that.
          </p>

          {actionError ? (
            <p role="alert" className="mt-4 text-sm text-negative">
              {actionError}
            </p>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleStarterClick}
              disabled={loadingStarter}
              className="cursor-pointer bg-accent px-5 py-2.5 text-sm text-surface transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loadingStarter ? "Loading shelf..." : "Load Ibrahim's shelf"}
            </button>
            <button
              type="button"
              onClick={() => onAddModalOpenChange(true)}
              className="cursor-pointer border border-hairline-strong bg-surface px-5 py-2.5 text-sm text-ink transition-colors hover:border-ink"
            >
              Search the catalog
            </button>
            <button
              type="button"
              onClick={onOpenScan}
              className="cursor-pointer border border-hairline-strong bg-surface px-5 py-2.5 text-sm text-ink transition-colors hover:border-ink"
            >
              Scan a sample photo
            </button>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex flex-col gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1
                id="shelf-heading"
                className="font-serif text-3xl font-normal tracking-tight text-ink"
              >
                Shelf
              </h1>
              <p className="mt-1.5 tabular-nums text-sm text-ink-secondary">
                {resolvedShelf.length}{" "}
                {resolvedShelf.length === 1 ? "bottle" : "bottles"} · Covers{" "}
                {coverage.filledCount} of {coverage.totalMoments} moments
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onAddModalOpenChange(true)}
                className="cursor-pointer bg-accent px-4 py-2 text-sm text-surface transition-colors hover:bg-accent-hover"
              >
                Add bottle
              </button>
              <button
                type="button"
                onClick={onOpenScan}
                className="cursor-pointer border border-hairline-strong bg-surface px-4 py-2 text-sm text-ink transition-colors hover:border-ink"
              >
                Scan shelf
              </button>
            </div>
          </div>

          {actionError ? (
            <p role="alert" className="mt-4 text-sm text-negative">
              {actionError}
            </p>
          ) : null}

          <ul className="divide-y divide-hairline">
            {resolvedShelf.map(({ entry, fragrance }) => {
              const isRemoving = removingIds.has(entry.id);
              return (
                <li
                  key={entry.id}
                  className="flex items-start justify-between gap-4 py-5"
                >
                  <div className="min-w-0">
                    <p className="font-serif text-xl font-normal text-ink">
                      {fragrance.name}{" "}
                      <span className="font-sans text-xs text-ink-muted">
                        {fragrance.concentration}
                      </span>
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-ink-secondary">
                      <span>{fragrance.house}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`inline-block h-2 w-2 rounded-full ${familyDotClass(fragrance.family)}`}
                        />
                        <span>{fragrance.family}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-ink-muted">
                        {labelAddedVia(entry.addedVia)}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(entry, fragrance.name)}
                    disabled={isRemoving}
                    className="shrink-0 cursor-pointer pt-1 text-sm text-ink-muted underline-offset-4 transition-colors hover:text-negative hover:underline disabled:opacity-50"
                  >
                    {isRemoving ? "Removing..." : "Remove"}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <AddBottleModal
        open={addModalOpen}
        catalog={catalog}
        ownedIds={ownedIds}
        onClose={() => onAddModalOpenChange(false)}
        onAddBottle={onAddBottle}
      />
    </section>
  );
}
