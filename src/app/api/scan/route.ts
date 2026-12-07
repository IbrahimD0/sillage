import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  extractBottles,
  type ExtractBottlesResult,
} from "@/features/scan/extract-bottles";
import { matchBottles, type BottleMatch } from "@/features/scan/match-bottles";
import { loadCatalog } from "@/supabase/load-catalog";
import { createSupabaseServerClient } from "@/supabase/server";

const DAILY_SCAN_LIMIT = 5;
const QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_BASE64_LENGTH = 5_500_000;

const scanRequestSchema = z.object({
  imageBase64: z.string().min(1, "Select or upload a photo first.").max(
    MAX_BASE64_LENGTH,
    "Photo is too large. Resize and try again.",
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
      stopReason: Exclude<ExtractBottlesResult["stopReason"], "completed">;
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
    .order("created_at", { ascending: true })
    .limit(DAILY_SCAN_LIMIT);

  if (quotaError) {
    return {
      status: "failed",
      httpStatus: 500,
      stopReason: "error",
      message: "Could not verify your scan quota right now.",
    };
  }

  const parsedQuota = quotaRowSchema.safeParse(recentRuns);
  if (parsedQuota.success && parsedQuota.data.length >= DAILY_SCAN_LIMIT) {
    const oldest = parsedQuota.data[0];
    const oldestMs = oldest ? Date.parse(oldest.created_at) : Date.now();
    const resetAt = new Date(oldestMs + QUOTA_WINDOW_MS).toISOString();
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
    await supabase.from("scan_runs").insert({
      user_id: userId,
      model: extracted.model,
      prompt_version: extracted.promptVersion,
      latency_ms: extracted.latencyMs,
      proposed_count: null,
      matched_count: null,
      stop_reason: extracted.stopReason,
    });

    const httpStatus =
      extracted.stopReason === "timeout"
        ? 504
        : extracted.stopReason === "schema_error"
          ? 502
          : 502;

    return {
      status: "failed",
      httpStatus,
      stopReason: extracted.stopReason,
      message: extracted.message,
    };
  }

  const catalog = await loadCatalog(supabase);
  const matches = matchBottles(extracted.bottles, catalog);
  const matchedCount = matches.filter(
    (item) => item.status === "matched",
  ).length;

  await supabase.from("scan_runs").insert({
    user_id: userId,
    model: extracted.model,
    prompt_version: extracted.promptVersion,
    latency_ms: extracted.latencyMs,
    proposed_count: extracted.bottles.length,
    matched_count: matchedCount,
    stop_reason: "completed",
  });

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
        { error: result.message, stopReason: result.stopReason },
        { status: result.httpStatus },
      );
    default: {
      const exhaustive: never = result;
      throw new Error(`Unhandled scan result: ${String(exhaustive)}`);
    }
  }
}
