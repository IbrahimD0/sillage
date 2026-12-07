import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { ADDED_VIA_SOURCES, type AddedVia } from "@/domain/fragrance";

const STARTER_SHELF_SLUGS = [
  "dolce-gabbana-the-one",
  "armani-stronger-with-you-intensely",
  "french-avenue-liquid-brun",
  "rasasi-hawas-ice",
  "prada-lhomme",
  "ysl-y-edp-intense",
] as const;

export type ShelfEntry = {
  id: string;
  fragranceId: string;
  addedVia: AddedVia;
  createdAt: string;
};

export const shelfActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add"),
    fragranceId: z.uuid("Select a valid bottle."),
    addedVia: z.enum(["search", "photo"]),
  }),
  z.object({
    action: z.literal("remove"),
    shelfItemId: z.uuid("Missing shelf item id."),
  }),
  z.object({
    action: z.literal("undo"),
    shelfItemId: z.uuid("Missing shelf item id."),
  }),
  z.object({
    action: z.literal("load_starter"),
  }),
]);

type ShelfAction = z.infer<typeof shelfActionSchema>;

type ShelfActionResult =
  | { status: "ok"; entry: ShelfEntry }
  | { status: "removed" }
  | { status: "starter_loaded"; entries: ShelfEntry[] }
  | { status: "conflict"; message: string }
  | { status: "not_found"; message: string }
  | { status: "error"; message: string };

const shelfRowSchema = z.object({
  id: z.uuid(),
  fragrance_id: z.uuid(),
  added_via: z.enum(ADDED_VIA_SOURCES),
  created_at: z.string(),
});

const shelfRowsSchema = z.array(shelfRowSchema);

function mapShelfRow(row: z.infer<typeof shelfRowSchema>): ShelfEntry {
  return {
    id: row.id,
    fragranceId: row.fragrance_id,
    addedVia: row.added_via,
    createdAt: row.created_at,
  };
}

export async function loadShelf(
  supabase: SupabaseClient,
): Promise<ShelfEntry[]> {
  const { data, error } = await supabase
    .from("shelf_items")
    .select("id, fragrance_id, added_via, created_at")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true });

  if (error) {
    throw new Error(`Failed to load shelf: ${error.message}`);
  }

  const parsed = shelfRowsSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error("Shelf rows failed schema validation.");
  }

  return parsed.data.map(mapShelfRow);
}

export async function applyShelfAction(
  supabase: SupabaseClient,
  userId: string,
  action: ShelfAction,
): Promise<ShelfActionResult> {
  switch (action.action) {
    case "add": {
      const { data, error } = await supabase
        .from("shelf_items")
        .insert({
          user_id: userId,
          fragrance_id: action.fragranceId,
          added_via: action.addedVia,
        })
        .select("id, fragrance_id, added_via, created_at")
        .single();

      if (error) {
        if (error.code === "23505") {
          return { status: "conflict", message: "Already on your shelf." };
        }
        if (error.code === "23503") {
          return {
            status: "not_found",
            message: "Bottle not found in catalog.",
          };
        }
        return { status: "error", message: "Could not add bottle to shelf." };
      }

      const parsed = shelfRowSchema.safeParse(data);
      if (!parsed.success) {
        return { status: "error", message: "Unexpected shelf item shape." };
      }

      return { status: "ok", entry: mapShelfRow(parsed.data) };
    }

    case "remove": {
      const { data, error } = await supabase
        .from("shelf_items")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", action.shelfItemId)
        .eq("user_id", userId)
        .is("deleted_at", null)
        .select("id");

      if (error) {
        return { status: "error", message: "Could not remove bottle." };
      }

      if (!data || data.length === 0) {
        return { status: "not_found", message: "Bottle not found on shelf." };
      }

      return { status: "removed" };
    }

    case "undo": {
      const { data, error } = await supabase
        .from("shelf_items")
        .update({ deleted_at: null })
        .eq("id", action.shelfItemId)
        .eq("user_id", userId)
        .not("deleted_at", "is", null)
        .select("id, fragrance_id, added_via, created_at")
        .maybeSingle();

      if (error) {
        if (error.code === "23505") {
          return {
            status: "conflict",
            message: "That bottle is already back on your shelf.",
          };
        }
        return { status: "error", message: "Could not restore bottle." };
      }

      if (!data) {
        return {
          status: "not_found",
          message: "Removed bottle could not be restored.",
        };
      }

      const parsed = shelfRowSchema.safeParse(data);
      if (!parsed.success) {
        return { status: "error", message: "Unexpected shelf item shape." };
      }

      return { status: "ok", entry: mapShelfRow(parsed.data) };
    }

    case "load_starter": {
      const { data: starterFragrances, error: lookupError } = await supabase
        .from("fragrances")
        .select("id, slug")
        .in("slug", [...STARTER_SHELF_SLUGS]);

      if (lookupError || !starterFragrances) {
        return {
          status: "error",
          message: "Could not look up starter bottles.",
        };
      }

      const starterRowsSchema = z.array(
        z.object({ id: z.uuid(), slug: z.string() }),
      );
      const parsedStarter = starterRowsSchema.safeParse(starterFragrances);
      if (!parsedStarter.success) {
        return { status: "error", message: "Invalid starter catalog rows." };
      }

      let currentShelf: ShelfEntry[];
      try {
        currentShelf = await loadShelf(supabase);
      } catch {
        return { status: "error", message: "Could not load your shelf." };
      }

      const ownedIds = new Set(currentShelf.map((item) => item.fragranceId));

      for (const bottle of parsedStarter.data) {
        if (ownedIds.has(bottle.id)) {
          continue;
        }
        const { error: insertError } = await supabase
          .from("shelf_items")
          .insert({
            user_id: userId,
            fragrance_id: bottle.id,
            added_via: "starter",
          });

        if (insertError && insertError.code !== "23505") {
          return { status: "error", message: "Could not load starter shelf." };
        }
      }

      try {
        const updatedShelf = await loadShelf(supabase);
        return {
          status: "starter_loaded",
          entries: updatedShelf,
        };
      } catch {
        return { status: "error", message: "Could not reload your shelf." };
      }
    }

    default: {
      const exhaustive: never = action;
      throw new Error(`Unhandled shelf action: ${String(exhaustive)}`);
    }
  }
}
