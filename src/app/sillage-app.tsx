"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { ADDED_VIA_SOURCES, type Fragrance } from "@/domain/fragrance";
import type { ShelfEntry } from "@/features/shelf/load-shelf";
import { ShelfView } from "@/features/shelf/shelf-view";
import { createSupabaseBrowserClient } from "@/supabase/client";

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

export function SillageApp({
  userEmail,
  catalog,
  initialShelf,
}: SillageAppProps) {
  const router = useRouter();
  const [entries, setEntries] = useState<ShelfEntry[]>([...initialShelf]);
  const [undoState, setUndoState] = useState<UndoState | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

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

  async function handleAddBottle(fragranceId: string): Promise<string | null> {
    setToastError(null);
    const response = await fetch("/api/shelf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add",
        fragranceId,
        addedVia: "search",
      }),
    });

    if (response.status === 401) {
      router.push("/login");
      return "Session expired. Please sign in again.";
    }

    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const parsedError = errorResponseSchema.safeParse(payload);
      return parsedError.success
        ? parsedError.data.error
        : "Could not add bottle.";
    }

    const parsed = shelfEntryResponseSchema.safeParse(payload);
    if (!parsed.success) {
      return "Unexpected server response.";
    }

    setEntries((prev) => [parsed.data.entry, ...prev]);
    return null;
  }

  async function handleRemoveEntry(
    entry: ShelfEntry,
    bottleName: string,
  ): Promise<void> {
    setToastError(null);
    const response = await fetch("/api/shelf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "remove",
        shelfItemId: entry.id,
      }),
    });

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
      const response = await fetch("/api/shelf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "undo",
          shelfItemId: undoState.shelfItemId,
        }),
      });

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
      if (parsed.success) {
        setEntries((prev) => [parsed.data.entry, ...prev]);
      }
      setUndoState(null);
    } finally {
      setUndoing(false);
    }
  }

  async function handleLoadStarter(): Promise<string | null> {
    setToastError(null);
    const response = await fetch("/api/shelf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "load_starter" }),
    });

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

        <ShelfView
          catalog={catalog}
          entries={entries}
          onAddBottle={handleAddBottle}
          onRemoveEntry={handleRemoveEntry}
          onLoadStarter={handleLoadStarter}
        />
      </main>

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
