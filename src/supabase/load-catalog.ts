import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  CONCENTRATIONS,
  FAMILIES,
  NOTE_LAYERS,
  OCCASIONS,
  type Fragrance,
  type Occasion,
} from "@/domain/fragrance";

const catalogRowSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  house: z.string().min(1),
  concentration: z.enum(CONCENTRATIONS),
  family: z.enum(FAMILIES),
  temp_low_f: z.number().int(),
  temp_high_f: z.number().int(),
  day_fit: z.number().int().min(0).max(10),
  night_fit: z.number().int().min(0).max(10),
  fragrance_notes: z.array(
    z.object({
      layer: z.enum(NOTE_LAYERS),
      notes: z
        .object({
          name: z.string().min(1),
        })
        .nullable(),
    }),
  ),
  fragrance_occasion_fit: z.array(
    z.object({
      occasion: z.enum(OCCASIONS),
      fit: z.number().int().min(0).max(10),
    }),
  ),
});

const catalogResponseSchema = z.array(catalogRowSchema);

function buildOccasionFit(
  slug: string,
  rows: ReadonlyArray<{ occasion: Occasion; fit: number }>,
): Record<Occasion, number> {
  const byOccasion = new Map<Occasion, number>();
  for (const row of rows) {
    byOccasion.set(row.occasion, row.fit);
  }

  const office = byOccasion.get("office");
  const casual = byOccasion.get("casual");
  const gym = byOccasion.get("gym");
  const date = byOccasion.get("date");
  const formal = byOccasion.get("formal");

  if (
    office === undefined ||
    casual === undefined ||
    gym === undefined ||
    date === undefined ||
    formal === undefined
  ) {
    throw new Error(`Missing occasion fit scores for catalog item ${slug}.`);
  }

  return { office, casual, gym, date, formal };
}

export async function loadCatalog(
  supabase: SupabaseClient,
): Promise<Fragrance[]> {
  const { data, error } = await supabase
    .from("fragrances")
    .select(
      "id, slug, name, house, concentration, family, temp_low_f, temp_high_f, day_fit, night_fit, fragrance_notes(layer, notes(name)), fragrance_occasion_fit(occasion, fit)",
    )
    .order("house", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Failed to load catalog: ${error.message}`);
  }

  const parsed = catalogResponseSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error("Catalog rows failed schema validation.");
  }

  return parsed.data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    house: row.house,
    concentration: row.concentration,
    family: row.family,
    tempLowF: row.temp_low_f,
    tempHighF: row.temp_high_f,
    dayFit: row.day_fit,
    nightFit: row.night_fit,
    notes: row.fragrance_notes.flatMap((entry) =>
      entry.notes ? [{ name: entry.notes.name, layer: entry.layer }] : [],
    ),
    occasionFit: buildOccasionFit(row.slug, row.fragrance_occasion_fit),
  }));
}
