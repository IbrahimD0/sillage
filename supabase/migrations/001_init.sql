create table public.fragrances (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  house text not null,
  concentration text not null check (concentration in ('edc', 'edt', 'edp', 'parfum', 'extrait')),
  family text not null check (family in ('citrus', 'aquatic', 'aromatic', 'woody', 'amber', 'gourmand', 'leather', 'floral')),
  temp_low_f integer not null,
  temp_high_f integer not null check (temp_high_f >= temp_low_f),
  day_fit integer not null check (day_fit between 0 and 10),
  night_fit integer not null check (night_fit between 0 and 10)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.fragrance_notes (
  fragrance_id uuid not null references public.fragrances(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  layer text not null check (layer in ('top', 'heart', 'base')),
  primary key (fragrance_id, note_id, layer)
);

create index fragrance_notes_note_id_idx on public.fragrance_notes (note_id);

create table public.fragrance_occasion_fit (
  fragrance_id uuid not null references public.fragrances(id) on delete cascade,
  occasion text not null check (occasion in ('office', 'casual', 'gym', 'date', 'formal')),
  fit integer not null check (fit between 0 and 10),
  primary key (fragrance_id, occasion)
);

create table public.shelf_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  fragrance_id uuid not null references public.fragrances(id) on delete cascade,
  created_at timestamptz not null default now(),
  added_via text not null check (added_via in ('search', 'photo', 'starter')),
  deleted_at timestamptz
);

create unique index shelf_items_active_unique
  on public.shelf_items (user_id, fragrance_id)
  where deleted_at is null;

create index shelf_items_user_created_at_idx
  on public.shelf_items (user_id, created_at desc);

create index shelf_items_fragrance_id_idx
  on public.shelf_items (fragrance_id);

create table public.scan_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  model text not null,
  prompt_version text not null,
  latency_ms integer not null check (latency_ms >= 0),
  proposed_count integer check (proposed_count >= 0),
  matched_count integer check (matched_count >= 0),
  stop_reason text not null check (stop_reason in ('completed', 'timeout', 'schema_error', 'error')),
  constraint scan_runs_counts_match_stop_reason check (
    (stop_reason = 'completed' and proposed_count is not null and matched_count is not null and matched_count <= proposed_count)
    or (stop_reason <> 'completed' and proposed_count is null and matched_count is null)
  )
);

create index scan_runs_user_created_at_idx
  on public.scan_runs (user_id, created_at desc);

-- Row-Level Security and role grants
alter table public.fragrances enable row level security;
alter table public.notes enable row level security;
alter table public.fragrance_notes enable row level security;
alter table public.fragrance_occasion_fit enable row level security;
alter table public.shelf_items enable row level security;
alter table public.scan_runs enable row level security;

revoke all on public.fragrances, public.notes, public.fragrance_notes, public.fragrance_occasion_fit from anon, authenticated;
grant select on public.fragrances, public.notes, public.fragrance_notes, public.fragrance_occasion_fit to anon, authenticated;

revoke all on public.shelf_items, public.scan_runs from anon, authenticated;
grant select, insert, update, delete on public.shelf_items to authenticated;
grant select, insert on public.scan_runs to authenticated;

create policy "fragrances_select_public"
  on public.fragrances
  for select
  to anon, authenticated
  using (true);

create policy "notes_select_public"
  on public.notes
  for select
  to anon, authenticated
  using (true);

create policy "fragrance_notes_select_public"
  on public.fragrance_notes
  for select
  to anon, authenticated
  using (true);

create policy "fragrance_occasion_fit_select_public"
  on public.fragrance_occasion_fit
  for select
  to anon, authenticated
  using (true);

create policy "shelf_items_select_own"
  on public.shelf_items
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "shelf_items_insert_own"
  on public.shelf_items
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "shelf_items_update_own"
  on public.shelf_items
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "shelf_items_delete_own"
  on public.shelf_items
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "scan_runs_select_own"
  on public.scan_runs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "scan_runs_insert_own"
  on public.scan_runs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
