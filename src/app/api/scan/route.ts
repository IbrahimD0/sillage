import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { extractBottles } from "@/features/scan/extract-bottles";
import { matchBottles, type BottleMatch } from "@/features/scan/match-bottles";
import { loadCatalog } from "@/supabase/load-catalog";
import { createSupabaseServerClient } from "@/supabase/server";

const DAILY_SCAN_LIMIT = 5;
const QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_BASE64_LENGTH = 5_500_000;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

const scanRequestSchema = z.object({
  imageBase64: z
    .string()
    .min(1, "Select or upload a photo first.")
    .max(MAX_BASE64_LENGTH, "Photo is too large. Resize and try again.")
    .refine(
      (value) =>
        BASE64_PATTERN.test(value) &&
        Buffer.from(value, "base64").byteLength > 0,
      "Photo payload must be valid non-empty base64 image data.",
    ),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

const quotaRowSchema = z.array(
  z.object({
    created_at: z.string(),
  }),
);

type ScanWorkflowResult =
  | {
      status: "ok";
      matches: BottleMatch[];
      summary: string;
    }
  | {
      status: "quota_exceeded";
      resetAt: string;
      message: string;
    }
  | {
      status: "failed";
      httpStatus: number;
      message: string;
    };

function buildSummary(matches: readonly BottleMatch[]): string {
  if (matches.length === 0) {
    return "No bottles recognized in this photo.";
  }

  let matched = 0;
  let ambiguous = 0;
  let unmatched = 0;

  for (const item of matches) {
    switch (item.status) {
      case "matched":
        matched += 1;
        break;
      case "ambiguous":
        ambiguous += 1;
        break;
      case "unmatched":
        unmatched += 1;
        break;
      default: {
        const exhaustive: never = item;
        throw new Error(`Unhandled match status: ${String(exhaustive)}`);
      }
    }
  }

  const parts: string[] = [];
  if (matched > 0) {
    parts.push(`${matched} matched`);
  }
  if (ambiguous > 0) {
    parts.push(`${ambiguous} need confirmation`);
  }
  if (unmatched > 0) {
    parts.push(`${unmatched} not in catalog`);
  }
  return `Read ${matches.length} ${matches.length === 1 ? "bottle" : "bottles"}: ${parts.join(", ")}.`;
}

function httpStatusForStopReason(
  stopReason: "timeout" | "schema_error" | "error",
): number {
  switch (stopReason) {
    case "timeout":
      return 504;
    case "schema_error":
      return 502;
    case "error":
      return 502;
    default: {
      const exhaustive: never = stopReason;
      throw new Error(`Unhandled stop reason: ${String(exhaustive)}`);
    }
  }
}

async function runScanWorkflow(
  supabase: SupabaseClient,
  userId: string,
  input: z.infer<typeof scanRequestSchema>,
): Promise<ScanWorkflowResult> {
  const windowStart = new Date(Date.now() - QUOTA_WINDOW_MS).toISOString();
  const { data: recentRuns, error: quotaError } = await supabase
    .from("scan_runs")
    .select("created_at")
    .eq("user_id", userId)
    .gte("created_at", windowStart)
    .order("created_at", { ascending: false })
    .limit(DAILY_SCAN_LIMIT);

  if (quotaError) {
    return {
      status: "failed",
      httpStatus: 500,
      message: "Could not verify your scan quota right now.",
    };
  }

  const parsedQuota = quotaRowSchema.safeParse(recentRuns);
  if (!parsedQuota.success) {
    return {
      status: "failed",
      httpStatus: 500,
      message: "Could not read your scan quota right now.",
    };
  }

  if (parsedQuota.data.length >= DAILY_SCAN_LIMIT) {
    const boundaryRun = parsedQuota.data[DAILY_SCAN_LIMIT - 1];
    const parsedTime = boundaryRun ? Date.parse(boundaryRun.created_at) : NaN;
    const baseMs = Number.isFinite(parsedTime) ? parsedTime : Date.now();
    const resetAt = new Date(baseMs + QUOTA_WINDOW_MS).toISOString();
    return {
      status: "quota_exceeded",
      resetAt,
      message: "Daily scan limit reached (5 scans per 24 hours).",
    };
  }

  const imageBytes = Uint8Array.from(
    Buffer.from(input.imageBase64, "base64"),
  );
  const extracted = await extractBottles(imageBytes, input.mediaType);

  if (!extracted.ok) {
    switch (extracted.kind) {
      case "unconfigured":
        return {
          status: "failed",
          httpStatus: 503,
          message: extracted.message,
        };
      case "run_failed": {
        await supabase.from("scan_runs").insert({
          user_id: userId,
          model: extracted.model,
          prompt_version: extracted.promptVersion,
          latency_ms: extracted.latencyMs,
          proposed_count: null,
          matched_count: null,
          stop_reason: extracted.stopReason,
        });

        return {
          status: "failed",
          httpStatus: httpStatusForStopReason(extracted.stopReason),
          message: extracted.message,
        };
      }
      default: {
        const exhaustive: never = extracted;
        throw new Error(`Unhandled extraction failure: ${String(exhaustive)}`);
      }
    }
  }

  let catalog;
  try {
    catalog = await loadCatalog(supabase);
  } catch {
    return {
      status: "failed",
      httpStatus: 500,
      message: "Could not load the catalog to match scanned bottles.",
    };
  }

  const matches = matchBottles(extracted.bottles, catalog);
  const matchedCount = matches.filter(
    (item) => item.status === "matched",
  ).length;

  const { error: logError } = await supabase.from("scan_runs").insert({
    user_id: userId,
    model: extracted.model,
    prompt_version: extracted.promptVersion,
    latency_ms: extracted.latencyMs,
    proposed_count: extracted.bottles.length,
    matched_count: matchedCount,
    stop_reason: "completed",
  });

  if (logError) {
    return {
      status: "failed",
      httpStatus: 500,
      message: "Could not record scan run.",
    };
  }

  return {
    status: "ok",
    matches,
    summary: buildSummary(matches),
  };
}

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();

  if (claimsError || !claimsData || !claimsData.claims.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body", issues: [] },
      { status: 400 },
    );
  }

  const parsed = scanRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid request body",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const result = await runScanWorkflow(
    supabase,
    claimsData.claims.sub,
    parsed.data,
  );

  switch (result.status) {
    case "ok":
      return NextResponse.json(
        { matches: result.matches, summary: result.summary },
        { status: 200 },
      );
    case "quota_exceeded":
      return NextResponse.json(
        { error: result.message, resetAt: result.resetAt },
        { status: 429 },
      );
    case "failed":
      return NextResponse.json(
        { error: result.message },
        { status: result.httpStatus },
      );
    default: {
      const exhaustive: never = result;
      throw new Error(`Unhandled scan result: ${String(exhaustive)}`);
    }
  }
}
