import { NextResponse, type NextRequest } from "next/server";
import {
  applyShelfAction,
  shelfActionSchema,
} from "@/features/shelf/load-shelf";
import { createSupabaseServerClient } from "@/supabase/server";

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

  const parsed = shelfActionSchema.safeParse(rawBody);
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

  const result = await applyShelfAction(
    supabase,
    claimsData.claims.sub,
    parsed.data,
  );

  switch (result.status) {
    case "ok":
      return NextResponse.json({ entry: result.entry }, { status: 200 });
    case "removed":
      return NextResponse.json(
        { removedId: result.shelfItemId },
        { status: 200 },
      );
    case "starter_loaded":
      return NextResponse.json(
        { entries: result.entries, addedCount: result.addedCount },
        { status: 200 },
      );
    case "conflict":
      return NextResponse.json({ error: result.message }, { status: 409 });
    case "not_found":
      return NextResponse.json({ error: result.message }, { status: 404 });
    case "error":
      return NextResponse.json({ error: result.message }, { status: 500 });
    default: {
      const exhaustive: never = result;
      throw new Error(`Unhandled shelf result: ${String(exhaustive)}`);
    }
  }
}
