# Sillage

I blind-bought two bottles that smell the same. Sillage is a personal fragrance shelf that tells you what to wear today and whether a blind buy is worth it, based on what you already own.

## Try it

Live app: https://sillage-nu-lime.vercel.app

1. Create an account on `/signup` with any email and password (email confirmation is off).
2. Click **Load Ibrahim's shelf** to populate 6 starter bottles as normal editable rows, or search the catalog manually.
3. Try **Blind Buy** on *Parfums de Marly Althair* (`Skip it`, 71% overlap with *Liquid Brun*) and *Versace Pour Homme* (`Worth the blind buy`, low overlap + opens the `citrus` family).
4. Click **Scan shelf** and run the three bundled sample photos (`Two clear labels`, `Five-bottle row`, `Crowded shelf crop`) through the confirm gate.
5. Switch to **Today**, enter an outside temperature in °F (or click **Use my location**), and toggle occasions to watch the top pick and ranking update.

## What works

- **Auth and onboarding**: Email/password sign-up, sign-in, sign-out, session refresh in `src/proxy.ts`, and empty-shelf onboarding with three paths (starter shelf, catalog search, photo scan).
- **Shelf**: Search across 24 curated bottles, add to shelf (duplicate active adds rejected with Postgres `23505` -> HTTP `409`), soft-delete remove with Undo toast (and `409` conflict handling if re-added before undoing), coverage summary across 20 temperature × occasion moments, and source labels (`Starter shelf`, `Added via search`, `Added from photo`).
- **Blind Buy**: Pure domain evaluation returning one of five verdicts (`Already on your shelf`, `Strong first bottle`, `Skip it`, `Worth the blind buy`, `Sample first`), closest owned bottles with weighted note overlap percent and shared notes, note pyramid display, and newly covered moments.
- **Photo Scan**: Client-side canvas resize to 1280px max JPEG, 3 bundled sample photos plus custom photo upload, single vision call (`claude-sonnet-4-6`) with 20s timeout and Zod output schema, deterministic exact + whole-word flanker catalog matching (no fuzzy matching), 5-scans-per-24h user quota, `scan_runs` telemetry, and a human confirm gate where nothing is saved until confirmed.
- **Today**: Occasion pills (`Casual`, `Office`, `Date`, `Formal`, `Gym`), local-clock day/night detection, always-ready numeric °F input, opt-in browser geolocation + Open-Meteo lookup (4s timeout, never auto-requested, no fabricated default temperature), top pick with component scores (`Occasion / 40`, `Time / 30`, `Weather / 30`) and plain-English weakest-factor note, plus the rest of the shelf ranked.

## What was cut and why

- **Ask Sillage tool-calling agent**: Every core answer (what to wear, whether to blind buy, what gaps exist) is already one tap away, so an open-ended agent loop adds latency and failure modes without adding capability. The pure functions in `src/domain/` are already shaped as clean tools for future extension.
- **Visualizations and secondary flows** (4×5 coverage heatmap, cell inspector, family bar charts, city search, weather override popover, wear history): Cut to keep the vertical slice tight and reliable across edge cases.

## Run locally

1. Create a Supabase project with email confirmation disabled and apply the migrations in order:
   - `supabase/migrations/001_init.sql` (6 tables, partial unique active-shelf index, RLS enabled on all 6 tables)
   - `supabase/migrations/002_seed.sql` (24 bottles, 49 notes, note pyramids, and occasion fit scores)
   - `supabase/migrations/003_refine_catalog_notes.sql` (updates *Parfums de Marly Althair* to its official pyramid)
2. Create `.env.local` using `.env.example` as a reference:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `ANTHROPIC_API_KEY`
3. Install dependencies and run:

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build
npm run eval:scan
```

## How it is built

```text
src/proxy.ts                # Supabase SSR session refresh and auth redirects
src/domain/                 # Pure core (zero framework/SDK I/O) with colocated Vitest tests
src/features/               # Isolated sibling modules: shelf, blind-buy, scan, today
src/supabase/               # Browser/server RLS-scoped clients and single-query catalog loader
src/app/api/                # Validated route handlers: /api/shelf and /api/scan
evals/scan/                 # Offline labelled photo smoke check over extractBottles + matchBottles
supabase/migrations/        # Schema, RLS policies, and 24-bottle seed
```

- **Why scan is a fixed workflow, not an agent**: Reading text from a shelf photo is the one job code cannot do. The model makes one structured vision call with zero tools and zero database access; deterministic code handles catalog matching, deduplication, quota checks, and scoring, and a human confirm gate approves every bottle before it hits the database.
- **Guardrails and cost controls**: Photos are resized client-side to 1280px max JPEG and never persisted. `/api/scan` enforces verified JWT claims (`getClaims()`), validates base64 payloads with Zod before calling the model, enforces a 5-runs-per-24-hours quota per user across all outcomes (returning a reset timestamp without calling the model or inserting a row when exceeded), aborts after 20 seconds, and logs every run to `scan_runs`. RLS is enabled on all six tables with no service-role key anywhere in the app.

## Looking at scan quality

Every photo scan ends at a confirm gate where the user accepts, disambiguates, or skips each proposed bottle. Run these queries as the project owner in the Supabase SQL editor (under RLS, signed-in users can only read their own rows):

```sql
-- Outcomes: how often scans fail, and how
select stop_reason, count(*) as runs, round(avg(latency_ms)) as avg_latency_ms
from scan_runs
group by stop_reason
order by runs desc;

-- Catalog match rate: of the bottles the model read, how many mapped to one catalog entry
select round(100.0 * sum(matched_count) / nullif(sum(proposed_count), 0), 1) as match_rate_pct
from scan_runs
where stop_reason = 'completed';

-- Accepted share: of matched bottles, how many people kept.
-- A lower bound, because bottles already on the shelf are matched but not added again.
select round(
  100.0 * (select count(*) from shelf_items where added_via = 'photo')
  / nullif((select sum(matched_count) from scan_runs where stop_reason = 'completed'), 0)
, 1) as accepted_pct;
```

### Offline smoke check (`npm run eval:scan`)

This is a 3-photo smoke check over the bundled shelf photos (not a benchmark). It reads the live catalog via `load-catalog.ts` with the publishable key, runs the exact same `extractBottles` and `matchBottles` functions as `/api/scan`, writes nothing to Postgres, and is excluded from CI:

```text
photo                          exp   hits   wrong   misses   ambig   unmatched   out_cat      ms
------------------------------------------------------------------------------------------------
public/samples/clean.jpg         2      2       0        0       0           0         0    2976
public/samples/shelf.jpg         5      2       0        3       2           1         0    2471
public/samples/mixed.jpg         4      3       0        1       1           2         2    3407
------------------------------------------------------------------------------------------------
TOTAL                           11      7       0        4       3           3         2       -

Precision: 100.0% (7/7)
Recall:    63.6% (7/11)
```

Error notes: zero confident false matches occurred—both out-of-catalog boxes (`Montale`, `Almas`) stayed `unmatched`. Three of the four non-hits were intentionally routed to the confirm gate as `ambiguous` where the visible label omits a flanker or line name (`PRADA`, `EMPORIO ARMANI Stronger With You`, `Valentino Uomo`), and the fourth was a single-letter OCR slip on low-contrast gold-on-brown embossed lettering (`"Liquid Bruk"` for *Liquid Brun*) that exact matching properly refused to guess.

## Assumptions and data

- **Catalog**: Hand-curated 24-bottle catalog covering all 8 fragrance families (at least 2 bottles per family). Bottles outside the catalog are still read from photos as plain text so the user can see what was detected.
- **Fit scores**: Temperature ranges and occasion fit scores across all 24 bottles are initial estimates derived from published note pyramids and online reviews/community wear profiles, sanity-checked against my own wear experience with the 14 bottles I own (including the 6-bottle starter shelf: *Dolce & Gabbana The One*, *Emporio Armani Stronger With You Intensely*, *French Avenue Liquid Brun*, *Rasasi Hawas Ice*, *Prada L'Homme*, and *Yves Saint Laurent Y Eau de Parfum Intense*, plus *Al Haramain Leather Oudh*, *Calvin Klein Obsession*, *Valentino Uomo Born in Roma Green Stravaganza*, *Calvin Klein Eternity for Men*, *Burberry Mr. Burberry*, *Paco Rabanne 1 Million Cologne*, *Lattafa Asad*, and *Afnan 9PM*). The remaining 10 unowned catalog bottles (*Parfums de Marly Althair*, *Paco Rabanne Invictus Victory*, *Dior Sauvage Elixir*, *Dior Sauvage*, *Versace Dylan Blue*, *Chanel Bleu de Chanel*, *Versace Pour Homme*, *Rasasi Hawas Fire*, *Prada Luna Rossa Black*, and *Tom Ford Ombre Leather*) rely purely on published pyramids and community wear profiles.
- **Weather**: Opt-in local temperature comes from the [Open-Meteo](https://open-meteo.com/) Forecast API (`current=temperature_2m`, `temperature_unit=fahrenheit`) using browser geolocation coordinates; no location data is stored.

## How I worked

Scope and data model were planned before the clock, and all code was written inside it with AI coding tools.

## Next steps

- Expand `evals/scan/` to a larger labelled shelf-photo set (including harsh lighting, crowded 15+ bottle shelves, and non-Latin labels) to track precision and recall across prompt and model changes.
- Add an Ask Sillage assistant that calls the existing pure domain functions (`rankShelf`, `computeOverlap`, `computeCoverage`, `evaluateBlindBuy`) as typed tools.
- Expand beyond the curated 24-bottle catalog with a larger verified fragrance database and user-submitted bottle requests.
