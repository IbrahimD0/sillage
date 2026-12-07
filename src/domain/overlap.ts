import type { Fragrance, NoteLayer } from "./fragrance";

export type OverlapResult = {
  percent: number;
  sharedNotes: string[];
};

const NOTE_SCORE_WEIGHT = 80;
const SAME_FAMILY_BONUS = 20;

function layerWeight(layer: NoteLayer): number {
  switch (layer) {
    case "base":
      return 3;
    case "heart":
      return 2;
    case "top":
      return 1;
    default: {
      const exhaustive: never = layer;
      throw new Error(`Unhandled note layer: ${String(exhaustive)}`);
    }
  }
}

type WeightedNote = {
  displayName: string;
  weight: number;
};

function buildNoteWeights(fragrance: Fragrance): Map<string, WeightedNote> {
  const weights = new Map<string, WeightedNote>();

  for (const note of fragrance.notes) {
    const key = note.name.trim().toLowerCase();
    const weight = layerWeight(note.layer);
    const existing = weights.get(key);

    if (!existing || weight > existing.weight) {
      weights.set(key, { displayName: note.name, weight });
    }
  }

  return weights;
}

export function computeOverlap(a: Fragrance, b: Fragrance): OverlapResult {
  const weightsA = buildNoteWeights(a);
  const weightsB = buildNoteWeights(b);

  const allKeys = new Set<string>([...weightsA.keys(), ...weightsB.keys()]);

  let intersection = 0;
  let union = 0;
  const sharedEntries: Array<{ name: string; weight: number }> = [];

  for (const key of allKeys) {
    const entryA = weightsA.get(key);
    const entryB = weightsB.get(key);
    const weightA = entryA ? entryA.weight : 0;
    const weightB = entryB ? entryB.weight : 0;

    intersection += Math.min(weightA, weightB);
    union += Math.max(weightA, weightB);

    if (entryA && entryB) {
      sharedEntries.push({
        name: entryA.displayName,
        weight: Math.min(weightA, weightB),
      });
    }
  }

  sharedEntries.sort((left, right) => {
    if (right.weight !== left.weight) {
      return right.weight - left.weight;
    }
    return left.name.localeCompare(right.name);
  });

  const noteSimilarity = union === 0 ? 0 : intersection / union;
  const familyBonus = a.family === b.family ? SAME_FAMILY_BONUS : 0;
  const percent = Math.round(
    noteSimilarity * NOTE_SCORE_WEIGHT + familyBonus,
  );

  return {
    percent,
    sharedNotes: sharedEntries.map((entry) => entry.name),
  };
}
