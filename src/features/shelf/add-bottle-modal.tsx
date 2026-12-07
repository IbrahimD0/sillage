"use client";

import { useEffect, useMemo, useState } from "react";
import type { Fragrance } from "@/domain/fragrance";

type AddBottleModalProps = {
  open: boolean;
  catalog: readonly Fragrance[];
  ownedIds: ReadonlySet<string>;
  onClose: () => void;
  onAddBottle: (fragranceId: string) => Promise<string | null>;
};

export function AddBottleModal({
  open,
  catalog,
  ownedIds,
  onClose,
  onAddBottle,
}: AddBottleModalProps) {
  const [query, setQuery] = useState("");
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setErrorMessage(null);
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const filtered = useMemo(() => {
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

  if (!open) {
    return null;
  }

  async function handleAdd(fragranceId: string) {
    setErrorMessage(null);
    setBusyIds((prev) => new Set(prev).add(fragranceId));
    try {
      const error = await onAddBottle(fragranceId);
      if (error) {
        setErrorMessage(error);
      }
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(fragranceId);
        return next;
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-bottle-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col border border-hairline bg-surface">
        <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
          <div>
            <h2
              id="add-bottle-title"
              className="font-serif text-2xl font-normal text-ink"
            >
              Add from catalog
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {catalog.length} curated fragrances available
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer px-2 py-1 text-sm text-ink-secondary hover:text-ink"
          >
            Close
          </button>
        </div>

        <div className="border-b border-hairline px-6 py-3">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, house, family, or note..."
            autoFocus
            className="w-full border border-hairline bg-bg px-3.5 py-2 text-sm text-ink outline-none transition-colors focus:border-ink"
          />
          {errorMessage ? (
            <p role="alert" className="mt-2 text-sm text-negative">
              {errorMessage}
            </p>
          ) : null}
        </div>

        <div className="overflow-y-auto px-6">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-muted">
              No catalog bottles match &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <ul className="divide-y divide-hairline">
              {filtered.map((bottle) => {
                const isOwned = ownedIds.has(bottle.id);
                const isBusy = busyIds.has(bottle.id);

                return (
                  <li
                    key={bottle.id}
                    className="flex items-center justify-between gap-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="font-serif text-lg leading-snug text-ink">
                        {bottle.name}{" "}
                        <span className="font-sans text-xs text-ink-muted">
                          {bottle.concentration}
                        </span>
                      </p>
                      <p className="text-sm text-ink-secondary">
                        {bottle.house} · {bottle.family}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isOwned || isBusy}
                      onClick={() => handleAdd(bottle.id)}
                      className="shrink-0 cursor-pointer border border-hairline-strong px-3.5 py-1.5 text-sm text-ink transition-colors hover:border-ink disabled:cursor-default disabled:border-hairline disabled:text-ink-muted"
                    >
                      {isOwned
                        ? "On shelf"
                        : isBusy
                          ? "Adding..."
                          : "Add"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
