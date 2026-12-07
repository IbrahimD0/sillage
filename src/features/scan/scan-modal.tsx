"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { z } from "zod";
import {
  CONCENTRATIONS,
  FAMILIES,
  NOTE_LAYERS,
  type Fragrance,
} from "@/domain/fragrance";
import type { BottleMatch } from "./match-bottles";

type ScanModalProps = {
  open: boolean;
  ownedIds: ReadonlySet<string>;
  onClose: () => void;
  onConfirmBottles: (fragranceIds: readonly string[]) => Promise<string | null>;
  onFallbackToSearch: () => void;
};

type SampleOption = {
  id: string;
  title: string;
  caption: string;
  src: string;
};

const SAMPLES: readonly SampleOption[] = [
  {
    id: "clean",
    title: "Two clear labels",
    caption: "Both bottles match the catalog directly.",
    src: "/samples/clean.jpg",
  },
  {
    id: "shelf",
    title: "Five-bottle row",
    caption: "Includes a house-only Prada label to confirm.",
    src: "/samples/shelf.jpg",
  },
  {
    id: "mixed",
    title: "Crowded shelf crop",
    caption: "Includes a bottle not in the catalog yet.",
    src: "/samples/mixed.jpg",
  },
];

const MAX_DIMENSION_PX = 1280;
const JPEG_QUALITY = 0.85;

const fragrancePayloadSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  house: z.string(),
  concentration: z.enum(CONCENTRATIONS),
  family: z.enum(FAMILIES),
  tempLowF: z.number(),
  tempHighF: z.number(),
  dayFit: z.number(),
  nightFit: z.number(),
  notes: z.array(z.object({ name: z.string(), layer: z.enum(NOTE_LAYERS) })),
  occasionFit: z.object({
    office: z.number(),
    casual: z.number(),
    gym: z.number(),
    date: z.number(),
    formal: z.number(),
  }),
});

const proposalPayloadSchema = z.object({
  house: z.string(),
  name: z.string().optional(),
  concentration: z.string().optional(),
});

const bottleMatchSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("matched"),
    proposal: proposalPayloadSchema,
    fragrance: fragrancePayloadSchema,
  }),
  z.object({
    status: z.literal("ambiguous"),
    proposal: proposalPayloadSchema,
    candidates: z.array(fragrancePayloadSchema),
    rawLabel: z.string(),
  }),
  z.object({
    status: z.literal("unmatched"),
    proposal: proposalPayloadSchema,
    rawLabel: z.string(),
  }),
]);

const scanSuccessSchema = z.object({
  matches: z.array(bottleMatchSchema),
  summary: z.string(),
});

const scanErrorSchema = z.object({
  error: z.string(),
  resetAt: z.string().optional(),
});

async function resizeBlobToJpegBase64(blob: Blob): Promise<string> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not decode image."));
      img.src = objectUrl;
    });

    const scale = Math.min(
      1,
      MAX_DIMENSION_PX / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not prepare image canvas.");
    }

    ctx.drawImage(image, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    const commaIndex = dataUrl.indexOf(",");
    if (commaIndex === -1) {
      throw new Error("Could not encode JPEG.");
    }
    return dataUrl.slice(commaIndex + 1);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function formatResetTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "in 24 hours";
  }
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function ScanModal({
  open,
  ownedIds,
  onClose,
  onConfirmBottles,
  onFallbackToSearch,
}: ScanModalProps) {
  const [scanning, setScanning] = useState(false);
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [matches, setMatches] = useState<BottleMatch[] | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [checkedMatchedIds, setCheckedMatchedIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [ambiguousChoices, setAmbiguousChoices] = useState<
    Record<number, string>
  >({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !scanning && !saving) {
        setMatches(null);
        setSummary(null);
        setErrorMessage(null);
        setSaveError(null);
        setCheckedMatchedIds(new Set());
        setAmbiguousChoices({});
        setActiveLabel(null);
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, scanning, saving, onClose]);

  if (!open) {
    return null;
  }

  function resetScanState() {
    setMatches(null);
    setSummary(null);
    setErrorMessage(null);
    setSaveError(null);
    setCheckedMatchedIds(new Set());
    setAmbiguousChoices({});
    setActiveLabel(null);
  }

  async function submitImageBlob(blob: Blob, label: string) {
    resetScanState();
    setActiveLabel(label);
    setScanning(true);

    try {
      const imageBase64 = await resizeBlobToJpegBase64(blob);
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64,
          mediaType: "image/jpeg",
        }),
      });

      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const parsedError = scanErrorSchema.safeParse(payload);
        if (parsedError.success) {
          const resetNote = parsedError.data.resetAt
            ? ` Next scan available ${formatResetTime(parsedError.data.resetAt)}.`
            : "";
          setErrorMessage(`${parsedError.data.error}${resetNote}`);
        } else {
          setErrorMessage(
            "Photo scan failed. You can still add bottles by searching the catalog.",
          );
        }
        return;
      }

      const parsedSuccess = scanSuccessSchema.safeParse(payload);
      if (!parsedSuccess.success) {
        setErrorMessage("Received an unexpected scan response.");
        return;
      }

      const scannedMatches = parsedSuccess.data.matches;
      const initialChecked = new Set<string>();
      for (const item of scannedMatches) {
        if (item.status === "matched" && !ownedIds.has(item.fragrance.id)) {
          initialChecked.add(item.fragrance.id);
        }
      }

      setMatches(scannedMatches);
      setSummary(parsedSuccess.data.summary);
      setCheckedMatchedIds(initialChecked);
    } catch {
      setErrorMessage(
        "Could not process that photo. Try another image or add bottles manually.",
      );
    } finally {
      setScanning(false);
    }
  }

  async function handleSampleSelect(sample: SampleOption) {
    try {
      const response = await fetch(sample.src);
      if (!response.ok) {
        setErrorMessage("Could not load that sample photo.");
        return;
      }
      const blob = await response.blob();
      await submitImageBlob(blob, sample.title);
    } catch {
      setErrorMessage("Could not load that sample photo.");
    }
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    await submitImageBlob(file, file.name);
  }

  function toggleMatchedId(fragranceId: string) {
    setCheckedMatchedIds((prev) => {
      const next = new Set(prev);
      if (next.has(fragranceId)) {
        next.delete(fragranceId);
      } else {
        next.add(fragranceId);
      }
      return next;
    });
  }

  function selectAmbiguousCandidate(index: number, fragranceId: string) {
    setAmbiguousChoices((prev) => {
      if (!fragranceId) {
        const copy = { ...prev };
        delete copy[index];
        return copy;
      }
      return { ...prev, [index]: fragranceId };
    });
  }

  function collectSelectedIds(): string[] {
    const selected = new Set<string>();
    for (const id of checkedMatchedIds) {
      if (!ownedIds.has(id)) {
        selected.add(id);
      }
    }
    for (const id of Object.values(ambiguousChoices)) {
      if (id && !ownedIds.has(id)) {
        selected.add(id);
      }
    }
    return [...selected];
  }

  async function handleConfirmAdd() {
    const ids = collectSelectedIds();
    if (ids.length === 0) {
      return;
    }

    setSaveError(null);
    setSaving(true);
    try {
      const error = await onConfirmBottles(ids);
      if (error) {
        setSaveError(error);
        return;
      }
      resetScanState();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const selectedCount = collectSelectedIds().length;

  function renderMatchItem(item: BottleMatch, index: number) {
    switch (item.status) {
      case "matched": {
        const alreadyOwned = ownedIds.has(item.fragrance.id);
        const checked = checkedMatchedIds.has(item.fragrance.id);

        return (
          <li
            key={`matched-${item.fragrance.id}`}
            className="flex items-start justify-between gap-4 py-4"
          >
            <div className="min-w-0">
              <p className="font-serif text-lg text-ink">
                {item.fragrance.name}{" "}
                <span className="font-sans text-xs text-ink-muted">
                  {item.fragrance.concentration}
                </span>
              </p>
              <p className="text-xs text-ink-secondary">
                {item.fragrance.house} · {item.fragrance.family}
              </p>
            </div>
            {alreadyOwned ? (
              <span className="shrink-0 text-xs text-ink-muted">
                Already on your shelf
              </span>
            ) : (
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleMatchedId(item.fragrance.id)}
                  className="h-4 w-4 accent-ink"
                />
                <span>Add</span>
              </label>
            )}
          </li>
        );
      }

      case "ambiguous": {
        const chosenId = ambiguousChoices[index];
        const selectedValue = chosenId ? chosenId : "";

        return (
          <li key={`ambiguous-${index}`} className="py-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm text-ink">
                  Read as <span className="font-medium">{item.rawLabel}</span>
                </p>
                <p className="text-xs text-caution">
                  Choose the matching bottle, or leave skipped.
                </p>
              </div>
              <select
                aria-label={`Select bottle for ${item.rawLabel}`}
                value={selectedValue}
                onChange={(event) =>
                  selectAmbiguousCandidate(index, event.target.value)
                }
                className="border border-hairline-strong bg-surface px-3 py-1.5 text-sm text-ink focus:border-ink"
              >
                <option value="">Skip</option>
                {item.candidates.map((candidate: Fragrance) => {
                  const isOwned = ownedIds.has(candidate.id);
                  return (
                    <option
                      key={candidate.id}
                      value={candidate.id}
                      disabled={isOwned}
                    >
                      {candidate.house} {candidate.name} (
                      {candidate.concentration})
                      {isOwned ? " — already on shelf" : ""}
                    </option>
                  );
                })}
              </select>
            </div>
          </li>
        );
      }

      case "unmatched":
        return (
          <li key={`unmatched-${index}`} className="py-4">
            <p className="text-sm text-ink-secondary">
              Read as <span className="text-ink">{item.rawLabel}</span>. Not in
              the catalog yet.
            </p>
          </li>
        );

      default: {
        const exhaustive: never = item;
        throw new Error(`Unhandled match status: ${String(exhaustive)}`);
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !scanning && !saving) {
          resetScanState();
          onClose();
        }
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col border border-hairline bg-surface">
        <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
          <div>
            <h2
              id="scan-modal-title"
              className="font-serif text-2xl font-normal text-ink"
            >
              Scan a shelf photo
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Nothing is saved until you confirm each bottle.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetScanState();
              onClose();
            }}
            disabled={scanning || saving}
            className="cursor-pointer px-2 py-1 text-sm text-ink-secondary hover:text-ink disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-6">
          {!matches && !scanning ? (
            <div>
              <p className="text-sm text-ink-secondary">
                Try one of three sample shelf photos:
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSampleSelect(sample)}
                    className="group flex cursor-pointer flex-col border border-hairline bg-bg text-left transition-colors hover:border-ink"
                  >
                    <div className="h-32 w-full shrink-0 overflow-hidden border-b border-hairline bg-surface-subtle">
                      <img
                        src={sample.src}
                        alt={sample.title}
                        className="block h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </div>
                    <div className="p-3">
                      <p className="font-serif text-base text-ink">
                        {sample.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                        {sample.caption}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="mt-8 border-t border-hairline pt-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-ink">
                      Upload your own photo
                    </p>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      The catalog holds 24 bottles, so other bottles will be
                      read as text but cannot be added yet.
                    </p>
                  </div>
                  <label className="shrink-0 cursor-pointer border border-hairline-strong bg-surface px-4 py-2 text-center text-sm text-ink transition-colors hover:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
                    Choose photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            </div>
          ) : null}

          {scanning ? (
            <div className="py-12 text-center">
              <p className="font-serif text-xl text-ink">
                Reading labels{activeLabel ? ` from ${activeLabel}` : ""}...
              </p>
              <p className="mt-2 text-sm text-ink-secondary">
                Photos are resized in your browser and never stored.
              </p>
            </div>
          ) : null}

          {errorMessage ? (
            <div className="mt-6 border border-negative/30 bg-negative-bg px-4 py-4">
              <p role="alert" className="text-sm text-negative">
                {errorMessage}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={resetScanState}
                  className="cursor-pointer text-sm text-ink underline underline-offset-4"
                >
                  Try another photo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetScanState();
                    onClose();
                    onFallbackToSearch();
                  }}
                  className="cursor-pointer text-sm text-ink underline underline-offset-4"
                >
                  Search catalog manually
                </button>
              </div>
            </div>
          ) : null}

          {matches && !scanning ? (
            <div>
              <div className="flex items-center justify-between gap-4 border-b border-hairline pb-4">
                <div>
                  <p className="font-serif text-xl text-ink">
                    Confirm bottles to add
                  </p>
                  {summary ? (
                    <p className="mt-0.5 text-sm text-ink-secondary">
                      {summary}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={resetScanState}
                  className="shrink-0 cursor-pointer text-sm text-ink-secondary underline underline-offset-4 hover:text-ink"
                >
                  Pick another photo
                </button>
              </div>

              {matches.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="font-serif text-lg text-ink">
                    No bottles recognized
                  </p>
                  <p className="mt-2 text-sm text-ink-secondary">
                    Try a clearer front-facing shot, or add bottles by searching
                    the catalog.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      resetScanState();
                      onClose();
                      onFallbackToSearch();
                    }}
                    className="mt-4 cursor-pointer border border-hairline-strong px-4 py-2 text-sm text-ink hover:border-ink"
                  >
                    Search catalog
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-hairline">
                  {matches.map((item, index) => renderMatchItem(item, index))}
                </ul>
              )}

              {saveError ? (
                <p role="alert" className="mt-4 text-sm text-negative">
                  {saveError}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {matches && matches.length > 0 && !scanning ? (
          <div className="flex items-center justify-between gap-4 border-t border-hairline px-6 py-4">
            <p className="text-xs text-ink-muted">
              {selectedCount === 0
                ? "Select at least one bottle to add."
                : `${selectedCount} ${selectedCount === 1 ? "bottle" : "bottles"} ready to add.`}
            </p>
            <button
              type="button"
              onClick={handleConfirmAdd}
              disabled={selectedCount === 0 || saving}
              className="cursor-pointer bg-accent px-5 py-2 text-sm text-surface transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? "Adding..."
                : selectedCount === 0
                  ? "Add selected"
                  : `Add ${selectedCount} to shelf`}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
