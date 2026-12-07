"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { z } from "zod";
import { ADDED_VIA_SOURCES, type Fragrance } from "@/domain/fragrance";
import { BlindBuyView } from "@/features/blind-buy/blind-buy-view";
import { ScanModal } from "@/features/scan/scan-modal";
import type { ShelfEntry } from "@/features/shelf/load-shelf";
import { ShelfView } from "@/features/shelf/shelf-view";
import { TodayView } from "@/features/today/today-view";
import { createSupabaseBrowserClient } from "@/supabase/client";

type AppTab = "shelf" | "blind-buy" | "today";

type SillageAppProps = {
  userEmail: string | null;
  catalog: readonly Fragrance[];
  initialShelf: readonly ShelfEntry[];
};

type UndoState = {
  shelfItemId: string;
  bottleName: string;
};

const shelfEntryResponseSchema = z.object({
  entry: z.object({
    id: z.uuid(),
    fragranceId: z.uuid(),
    addedVia: z.enum(ADDED_VIA_SOURCES),
    createdAt: z.string(),
  }),
});

const starterResponseSchema = z.object({
  entries: z.array(
    z.object({
      id: z.uuid(),
      fragranceId: z.uuid(),
      addedVia: z.enum(ADDED_VIA_SOURCES),
      createdAt: z.string(),
    }),
  ),
});

const errorResponseSchema = z.object({
  error: z.string(),
});

const TABS: ReadonlyArray<{ id: AppTab; label: string }> = [
  { id: "shelf", label: "Shelf" },
  { id: "blind-buy", label: "Blind Buy" },
  { id: "today", label: "Today" },
];

function sortEntriesByCreatedDesc(entries: readonly ShelfEntry[]): ShelfEntry[] {
  return [...entries].sort((left, right) => {
    const timeDiff = Date.parse(right.createdAt) - Date.parse(left.createdAt);
    if (Number.isFinite(timeDiff) && timeDiff !== 0) {
      return timeDiff;
    }
    return left.id.localeCompare(right.id);
  });
}

export function SillageApp({
  userEmail,
  catalog,
  initialShelf,
}: SillageAppProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AppTab>("shelf");
  const [entries, setEntries] = useState<ShelfEntry[]>([...initialShelf]);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [undoState, setUndoState] = useState<UndoState | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const ownedIds = useMemo(
    () => new Set(entries.map((entry) => entry.fragranceId)),
    [entries],
  );

  const shelfFragrances = useMemo(() => {
    const byId = new Map<string, Fragrance>();
    for (const bottle of catalog) {
      byId.set(bottle.id, bottle);
    }

    const result: Fragrance[] = [];
    for (const entry of entries) {
      const bottle = byId.get(entry.fragranceId);
      if (bottle) {
        result.push(bottle);
      }
    }
    return result;
  }, [catalog, entries]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  async function addSingleBottle(
    fragranceId: string,
    addedVia: "search" | "photo",
  ): Promise<{ entry: ShelfEntry | null; error: string | null }> {
    let response: Response;
    try {
      response = await fetch("/api/shelf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add",
          fragranceId,
          addedVia,
        }),
      });
    } catch {
      return {
        entry: null,
        error: "Network error. Check your connection and try again.",
      };
    }

    if (response.status === 401) {
      router.push("/login");
      return { entry: null, error: "Session expired. Please sign in again." };
    }

    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const parsedError = errorResponseSchema.safeParse(payload);
      return {
        entry: null,
        error: parsedError.success
          ? parsedError.data.error
          : "Could not add bottle.",
      };
    }

    const parsed = shelfEntryResponseSchema.safeParse(payload);
    if (!parsed.success) {
      return { entry: null, error: "Unexpected server response." };
    }

    return { entry: parsed.data.entry, error: null };
  }

  async function handleAddBottle(fragranceId: string): Promise<string | null> {
    setToastError(null);
    const { entry, error } = await addSingleBottle(fragranceId, "search");
    if (error || !entry) {
      return error ? error : "Could not add bottle.";
    }
    setEntries((prev) => sortEntriesByCreatedDesc([entry, ...prev]));
    return null;
  }

  async function handleConfirmScannedBottles(
    fragranceIds: readonly string[],
  ): Promise<string | null> {
    setToastError(null);
    const addedEntries: ShelfEntry[] = [];
    const failedErrors: string[] = [];

    for (const fragranceId of fragranceIds) {
      const { entry, error } = await addSingleBottle(fragranceId, "photo");
      if (entry) {
        addedEntries.push(entry);
      } else if (error) {
        failedErrors.push(error);
      }
    }

    if (addedEntries.length > 0) {
      setEntries((prev) => sortEntriesByCreatedDesc([...addedEntries, ...prev]));
      setActiveTab("shelf");
    }

    if (failedErrors.length > 0) {
      const message =
        addedEntries.length > 0
          ? `Added ${addedEntries.length} ${addedEntries.length === 1 ? "bottle" : "bottles"}, but ${failedErrors.length} could not be saved.`
          : (failedErrors[0] ? failedErrors[0] : "Could not add selected bottles.");

      if (addedEntries.length > 0) {
        setToastError(message);
        return null;
      }
      return message;
    }

    return null;
  }

  async function handleRemoveEntry(
    entry: ShelfEntry,
    bottleName: string,
  ): Promise<void> {
    setToastError(null);
    let response: Response;
    try {
      response = await fetch("/api/shelf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove",
          shelfItemId: entry.id,
        }),
      });
    } catch {
      setToastError("Network error. Could not remove bottle.");
      return;
    }

    if (response.status === 401) {
      router.push("/login");
      return;
    }

    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      const parsedError = errorResponseSchema.safeParse(payload);
      setToastError(
        parsedError.success
          ? parsedError.data.error
          : "Could not remove bottle.",
      );
      return;
    }

    setEntries((prev) => prev.filter((item) => item.id !== entry.id));
    setUndoState({ shelfItemId: entry.id, bottleName });
  }

  async function handleUndoRemove() {
    if (!undoState) {
      return;
    }

    setUndoing(true);
    setToastError(null);
    try {
      let response: Response;
      try {
        response = await fetch("/api/shelf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "undo",
            shelfItemId: undoState.shelfItemId,
          }),
        });
      } catch {
        setToastError("Network error. Could not restore bottle.");
        return;
      }

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const parsedError = errorResponseSchema.safeParse(payload);
        setToastError(
          parsedError.success
            ? parsedError.data.error
            : "Could not restore bottle.",
        );
        setUndoState(null);
        return;
      }

      const parsed = shelfEntryResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setToastError("Unexpected response while restoring bottle.");
        setUndoState(null);
        return;
      }

      setEntries((prev) =>
        sortEntriesByCreatedDesc([parsed.data.entry, ...prev]),
      );
      setUndoState(null);
    } finally {
      setUndoing(false);
    }
  }

  async function handleLoadStarter(): Promise<string | null> {
    setToastError(null);
    let response: Response;
    try {
      response = await fetch("/api/shelf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "load_starter" }),
      });
    } catch {
      return "Network error. Check your connection and try again.";
    }

    if (response.status === 401) {
      router.push("/login");
      return "Session expired. Please sign in again.";
    }

    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const parsedError = errorResponseSchema.safeParse(payload);
      return parsedError.success
        ? parsedError.data.error
        : "Could not load starter shelf.";
    }

    const parsed = starterResponseSchema.safeParse(payload);
    if (!parsed.success) {
      return "Unexpected server response.";
    }

    setEntries(parsed.data.entries);
    return null;
  }

  function renderActiveTab() {
    switch (activeTab) {
      case "shelf":
        return (
          <ShelfView
            catalog={catalog}
            entries={entries}
            addModalOpen={addModalOpen}
            onAddModalOpenChange={setAddModalOpen}
            onAddBottle={handleAddBottle}
            onRemoveEntry={handleRemoveEntry}
            onLoadStarter={handleLoadStarter}
            onOpenScan={() => setScanModalOpen(true)}
          />
        );
      case "blind-buy":
        return (
          <BlindBuyView
            catalog={catalog}
            shelf={shelfFragrances}
            onAddBottle={handleAddBottle}
          />
        );
      case "today":
        return (
          <TodayView
            shelf={shelfFragrances}
            onGoToShelf={() => setActiveTab("shelf")}
          />
        );
      default: {
        const exhaustive: never = activeTab;
        throw new Error(`Unhandled tab: ${String(exhaustive)}`);
      }
    }
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="border-b border-hairline">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-5">
          <span className="font-serif text-2xl tracking-tight text-ink">
            Sillage
          </span>
          <div className="flex items-center gap-5 text-sm">
            {userEmail ? (
              <span className="hidden text-ink-muted sm:inline">
                {userEmail}
              </span>
            ) : null}
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="cursor-pointer text-ink-secondary underline-offset-4 transition-colors hover:text-ink hover:underline disabled:opacity-50"
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>

        <nav
          aria-label="Primary"
          className="mx-auto flex max-w-4xl gap-8 px-6"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={isActive ? "page" : undefined}
                className={`cursor-pointer border-b-2 pb-3 text-sm transition-colors ${
                  isActive
                    ? "border-ink text-ink"
                    : "border-transparent text-ink-muted hover:text-ink-secondary"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        {toastError ? (
          <div
            role="alert"
            className="mb-6 flex items-center justify-between border border-negative/30 bg-negative-bg px-4 py-3 text-sm text-negative"
          >
            <span>{toastError}</span>
            <button
              type="button"
              onClick={() => setToastError(null)}
              className="cursor-pointer underline underline-offset-4"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {renderActiveTab()}
      </main>

      <ScanModal
        open={scanModalOpen}
        ownedIds={ownedIds}
        onClose={() => setScanModalOpen(false)}
        onConfirmBottles={handleConfirmScannedBottles}
        onFallbackToSearch={() => {
          setActiveTab("shelf");
          setAddModalOpen(true);
        }}
      />

      {undoState ? (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-4 border border-hairline-strong bg-ink px-5 py-3 text-sm text-surface shadow-sm"
        >
          <span>Removed {undoState.bottleName}.</span>
          <button
            type="button"
            onClick={handleUndoRemove}
            disabled={undoing}
            className="cursor-pointer font-medium underline underline-offset-4 hover:opacity-80 disabled:opacity-50"
          >
            {undoing ? "Restoring..." : "Undo"}
          </button>
          <button
            type="button"
            onClick={() => setUndoState(null)}
            className="cursor-pointer text-surface/70 hover:text-surface"
            aria-label="Dismiss notice"
          >
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}
