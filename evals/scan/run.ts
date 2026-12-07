import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { extractBottles } from "../../src/features/scan/extract-bottles";
import { matchBottles } from "../../src/features/scan/match-bottles";
import { loadCatalog } from "../../src/supabase/load-catalog";

const labelEntrySchema = z.object({
  photo: z.string().min(1),
  expectedSlugs: z.array(z.string().min(1)),
  outOfCatalogCount: z.number().int().min(0),
});

const labelsFileSchema = z.array(labelEntrySchema).min(1);

type EvalRow = {
  photo: string;
  expected: number;
  hits: number;
  wrong: number;
  misses: number;
  ambiguous: number;
  unmatched: number;
  outOfCatalog: number;
  latencyMs: number;
  notes: string[];
};

function mediaTypeForFile(
  filePath: string,
): "image/jpeg" | "image/png" | "image/webp" {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") {
    return "image/jpeg";
  }
  if (ext === ".png") {
    return "image/png";
  }
  if (ext === ".webp") {
    return "image/webp";
  }
  throw new Error(`Unsupported image extension for ${filePath}`);
}

function formatPercent(numerator: number, denominator: number): string {
  if (denominator === 0) {
    return "n/a";
  }
  return `${((100 * numerator) / denominator).toFixed(1)}%`;
}

function padRight(value: string, width: number): string {
  return value.length >= width ? value : value + " ".repeat(width - value.length);
}

function padLeft(value: string, width: number): string {
  return value.length >= width ? value : " ".repeat(width - value.length) + value;
}

async function main(): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }

  const labelsPath = path.resolve(process.cwd(), "evals/scan/labels.json");
  const rawLabelsText = fs.readFileSync(labelsPath, "utf8");
  const parsedLabels = labelsFileSchema.safeParse(JSON.parse(rawLabelsText));

  if (!parsedLabels.success) {
    throw new Error(
      `Invalid evals/scan/labels.json: ${parsedLabels.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }

  const supabase = createClient(supabaseUrl, supabaseKey);
  const catalog = await loadCatalog(supabase);
  const catalogSlugs = new Set(catalog.map((bottle) => bottle.slug));

  for (const entry of parsedLabels.data) {
    for (const slug of entry.expectedSlugs) {
      if (!catalogSlugs.has(slug)) {
        throw new Error(
          `Label for ${entry.photo} references unknown catalog slug "${slug}".`,
        );
      }
    }
  }

  const rows: EvalRow[] = [];

  for (const entry of parsedLabels.data) {
    const resolvedPhoto = path.resolve(process.cwd(), entry.photo);
    const bytes = new Uint8Array(fs.readFileSync(resolvedPhoto));
    const mediaType = mediaTypeForFile(resolvedPhoto);

    const extracted = await extractBottles(bytes, mediaType);
    if (!extracted.ok) {
      throw new Error(
        `Extraction failed on ${entry.photo}: ${extracted.message}`,
      );
    }

    const matches = matchBottles(extracted.bottles, catalog);
    const expectedSet = new Set(entry.expectedSlugs);
    const matchedExpected = new Set<string>();
    const ambiguousCandidateSlugs = new Set<string>();

    let hits = 0;
    let wrong = 0;
    let ambiguous = 0;
    let unmatched = 0;
    const notes: string[] = [];

    for (const item of matches) {
      switch (item.status) {
        case "matched": {
          if (expectedSet.has(item.fragrance.slug)) {
            hits += 1;
            matchedExpected.add(item.fragrance.slug);
          } else {
            wrong += 1;
            notes.push(`wrong match: ${item.fragrance.slug}`);
          }
          break;
        }
        case "ambiguous": {
          ambiguous += 1;
          for (const candidate of item.candidates) {
            ambiguousCandidateSlugs.add(candidate.slug);
          }
          notes.push(
            `ambiguous: "${item.rawLabel}" -> [${item.candidates
              .map((candidate) => candidate.slug)
              .join(", ")}]`,
          );
          break;
        }
        case "unmatched": {
          unmatched += 1;
          notes.push(`unmatched: "${item.rawLabel}"`);
          break;
        }
        default: {
          const exhaustive: never = item;
          throw new Error(`Unhandled match status: ${String(exhaustive)}`);
        }
      }
    }

    const unhitSlugs = entry.expectedSlugs.filter(
      (slug) => !matchedExpected.has(slug),
    );
    for (const slug of unhitSlugs) {
      if (!ambiguousCandidateSlugs.has(slug)) {
        notes.push(`missed: ${slug}`);
      }
    }

    rows.push({
      photo: entry.photo,
      expected: entry.expectedSlugs.length,
      hits,
      wrong,
      misses: unhitSlugs.length,
      ambiguous,
      unmatched,
      outOfCatalog: entry.outOfCatalogCount,
      latencyMs: extracted.latencyMs,
      notes,
    });
  }

  const totalExpected = rows.reduce((sum, row) => sum + row.expected, 0);
  const totalHits = rows.reduce((sum, row) => sum + row.hits, 0);
  const totalWrong = rows.reduce((sum, row) => sum + row.wrong, 0);
  const totalMisses = rows.reduce((sum, row) => sum + row.misses, 0);
  const totalAmbiguous = rows.reduce((sum, row) => sum + row.ambiguous, 0);
  const totalUnmatched = rows.reduce((sum, row) => sum + row.unmatched, 0);
  const totalOutOfCatalog = rows.reduce(
    (sum, row) => sum + row.outOfCatalog,
    0,
  );

  const lines: string[] = [];
  const header = [
    padRight("photo", 28),
    padLeft("exp", 4),
    padLeft("hits", 5),
    padLeft("wrong", 6),
    padLeft("misses", 7),
    padLeft("ambig", 6),
    padLeft("unmatched", 10),
    padLeft("out_cat", 8),
    padLeft("ms", 6),
  ].join("  ");

  lines.push(header);
  lines.push("-".repeat(header.length));

  for (const row of rows) {
    lines.push(
      [
        padRight(row.photo, 28),
        padLeft(String(row.expected), 4),
        padLeft(String(row.hits), 5),
        padLeft(String(row.wrong), 6),
        padLeft(String(row.misses), 7),
        padLeft(String(row.ambiguous), 6),
        padLeft(String(row.unmatched), 10),
        padLeft(String(row.outOfCatalog), 8),
        padLeft(String(row.latencyMs), 6),
      ].join("  "),
    );
  }

  lines.push("-".repeat(header.length));
  lines.push(
    [
      padRight("TOTAL", 28),
      padLeft(String(totalExpected), 4),
      padLeft(String(totalHits), 5),
      padLeft(String(totalWrong), 6),
      padLeft(String(totalMisses), 7),
      padLeft(String(totalAmbiguous), 6),
      padLeft(String(totalUnmatched), 10),
      padLeft(String(totalOutOfCatalog), 8),
      padLeft("-", 6),
    ].join("  "),
  );
  lines.push("");
  lines.push(
    `Precision: ${formatPercent(totalHits, totalHits + totalWrong)} (${totalHits}/${totalHits + totalWrong})`,
  );
  lines.push(
    `Recall:    ${formatPercent(totalHits, totalExpected)} (${totalHits}/${totalExpected})`,
  );
  lines.push("");
  lines.push("Details:");
  for (const row of rows) {
    if (row.notes.length === 0) {
      lines.push(`  ${row.photo}: all expected bottles matched cleanly`);
    } else {
      lines.push(`  ${row.photo}:`);
      for (const note of row.notes) {
        lines.push(`    - ${note}`);
      }
    }
  }

  process.stdout.write(`${lines.join("\n")}\n`);
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Unknown eval error.";
  process.stderr.write(`eval:scan failed: ${message}\n`);
  process.exit(1);
});
