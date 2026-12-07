import { createAnthropic } from "@ai-sdk/anthropic";
import {
  JSONParseError,
  NoObjectGeneratedError,
  Output,
  TypeValidationError,
  generateText,
} from "ai";
import { z } from "zod";
import type { StopReason } from "@/domain/fragrance";

export const SCAN_MODEL_ID = "claude-sonnet-4-6";
export const PROMPT_VERSION = "v1";

const SCAN_TIMEOUT_MS = 20_000;

export const proposedBottleSchema = z.object({
  house: z.string().trim().min(1),
  name: z.string().trim().min(1).optional(),
  concentration: z.string().trim().min(1).optional(),
});

export type ProposedBottle = z.infer<typeof proposedBottleSchema>;

export const extractedShelfSchema = z.object({
  bottles: z.array(proposedBottleSchema).max(20),
});

const rawModelOutputSchema = z.object({
  bottles: z
    .array(
      z.object({
        house: z.string(),
        name: z.string().nullable().optional(),
        concentration: z.string().nullable().optional(),
      }),
    )
    .max(20),
});

export type ExtractBottlesResult =
  | {
      ok: true;
      bottles: ProposedBottle[];
      model: string;
      promptVersion: string;
      latencyMs: number;
      stopReason: "completed";
    }
  | {
      ok: false;
      model: string;
      promptVersion: string;
      latencyMs: number;
      stopReason: Exclude<StopReason, "completed">;
      message: string;
    };

const EXTRACTION_PROMPT = [
  "List every fragrance bottle or fragrance box visible in this photo (at most 20).",
  "Rules:",
  "- Include fragrances only (bottles or boxes). Leave out candles, room sprays, decor, stands, and all other objects.",
  "- Transcribe house and name literally as printed on the label. Never correct an unfamiliar brand or spelling to a better-known brand.",
  "- If a label is written in a non-Latin script, transliterate it into Latin letters.",
  "- Omit name when only the house or brand name is readable on the label. Never guess a fragrance name from bottle shape or color alone.",
  "- Put only actual concentrations (Eau de Parfum, Eau de Toilette, Parfum, Extrait, Eau de Cologne, EDP, EDT, EDC) in concentration. Keep edition or flanker words (such as Intense, Intensely, Elixir, Ice, Fire, Black) as part of name.",
].join("\n");

function isTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return error.name === "TimeoutError" || error.name === "AbortError";
}

function isSchemaFailure(error: unknown): boolean {
  return (
    NoObjectGeneratedError.isInstance(error) ||
    TypeValidationError.isInstance(error) ||
    JSONParseError.isInstance(error)
  );
}

function sanitizeProposals(
  raw: z.infer<typeof rawModelOutputSchema>,
): ProposedBottle[] {
  const cleaned: ProposedBottle[] = [];

  for (const item of raw.bottles) {
    const house = item.house.trim();
    if (!house) {
      continue;
    }

    const name = item.name ? item.name.trim() : "";
    const concentration = item.concentration ? item.concentration.trim() : "";

    const proposal: ProposedBottle = {
      house,
      ...(name ? { name } : {}),
      ...(concentration ? { concentration } : {}),
    };

    const validated = proposedBottleSchema.safeParse(proposal);
    if (validated.success) {
      cleaned.push(validated.data);
    }
  }

  return cleaned;
}

export async function extractBottles(
  imageBytes: Uint8Array,
  mediaType: "image/jpeg" | "image/png" | "image/webp",
): Promise<ExtractBottlesResult> {
  const startedAt = Date.now();
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    return {
      ok: false,
      model: SCAN_MODEL_ID,
      promptVersion: PROMPT_VERSION,
      latencyMs: Date.now() - startedAt,
      stopReason: "error",
      message: "Photo scanning is not configured on this server.",
    };
  }

  const anthropic = createAnthropic({ apiKey });

  try {
    const result = await generateText({
      model: anthropic(SCAN_MODEL_ID),
      output: Output.object({
        schema: rawModelOutputSchema,
        name: "fragrance_shelf_scan",
        description: "Fragrance bottles and boxes readable in the shelf photo.",
      }),
      abortSignal: AbortSignal.timeout(SCAN_TIMEOUT_MS),
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: EXTRACTION_PROMPT },
            { type: "file", data: imageBytes, mediaType },
          ],
        },
      ],
    });

    const parsedRaw = rawModelOutputSchema.safeParse(result.output);
    if (!parsedRaw.success) {
      return {
        ok: false,
        model: SCAN_MODEL_ID,
        promptVersion: PROMPT_VERSION,
        latencyMs: Date.now() - startedAt,
        stopReason: "schema_error",
        message: "The photo scan returned an unreadable structure.",
      };
    }

    const bottles = sanitizeProposals(parsedRaw.data);
    const validatedShelf = extractedShelfSchema.safeParse({ bottles });
    if (!validatedShelf.success) {
      return {
        ok: false,
        model: SCAN_MODEL_ID,
        promptVersion: PROMPT_VERSION,
        latencyMs: Date.now() - startedAt,
        stopReason: "schema_error",
        message: "The photo scan returned invalid bottle fields.",
      };
    }

    return {
      ok: true,
      bottles: validatedShelf.data.bottles,
      model: SCAN_MODEL_ID,
      promptVersion: PROMPT_VERSION,
      latencyMs: Date.now() - startedAt,
      stopReason: "completed",
    };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;

    if (isTimeoutError(error)) {
      return {
        ok: false,
        model: SCAN_MODEL_ID,
        promptVersion: PROMPT_VERSION,
        latencyMs,
        stopReason: "timeout",
        message:
          "Photo scan timed out after 20 seconds. Try again or add bottles manually.",
      };
    }

    if (isSchemaFailure(error)) {
      return {
        ok: false,
        model: SCAN_MODEL_ID,
        promptVersion: PROMPT_VERSION,
        latencyMs,
        stopReason: "schema_error",
        message:
          "Could not parse the bottles read from that photo. Try a clearer angle or search manually.",
      };
    }

    return {
      ok: false,
      model: SCAN_MODEL_ID,
      promptVersion: PROMPT_VERSION,
      latencyMs,
      stopReason: "error",
      message:
        "Photo scan failed right now. You can still add bottles by searching the catalog.",
    };
  }
}
