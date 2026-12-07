export const CONCENTRATIONS = [
  "edc",
  "edt",
  "edp",
  "parfum",
  "extrait",
] as const;
export type Concentration = (typeof CONCENTRATIONS)[number];

export const FAMILIES = [
  "citrus",
  "aquatic",
  "aromatic",
  "woody",
  "amber",
  "gourmand",
  "leather",
  "floral",
] as const;
export type Family = (typeof FAMILIES)[number];

export const NOTE_LAYERS = ["top", "heart", "base"] as const;
export type NoteLayer = (typeof NOTE_LAYERS)[number];

export const OCCASIONS = [
  "office",
  "casual",
  "gym",
  "date",
  "formal",
] as const;
export type Occasion = (typeof OCCASIONS)[number];

const TIME_OF_DAY = ["day", "night"] as const;
export type TimeOfDay = (typeof TIME_OF_DAY)[number];

export const ADDED_VIA_SOURCES = ["search", "photo", "starter"] as const;
export type AddedVia = (typeof ADDED_VIA_SOURCES)[number];

const STOP_REASONS = [
  "completed",
  "timeout",
  "schema_error",
  "error",
] as const;
export type StopReason = (typeof STOP_REASONS)[number];

const BLIND_BUY_VERDICTS = [
  "already_owned",
  "starter",
  "skip",
  "worth_it",
  "sample_first",
] as const;
export type BlindBuyVerdict = (typeof BLIND_BUY_VERDICTS)[number];

type FragranceNote = {
  name: string;
  layer: NoteLayer;
};

export type Fragrance = {
  id: string;
  slug: string;
  name: string;
  house: string;
  concentration: Concentration;
  family: Family;
  tempLowF: number;
  tempHighF: number;
  dayFit: number;
  nightFit: number;
  notes: readonly FragranceNote[];
  occasionFit: Readonly<Record<Occasion, number>>;
};
