-- What BAK has learned about a rider (Kyle 2026-11-30, docs/plans/RIDER_LEARNING_AND_BUILD_ADVICE.md): short notes on
-- what they like, dislike, want, can do and how they ride. Written only by the server (from the rider's own words in
-- Ask BAK, or typed in by the rider); the rider can read and remove every note. Removed with the account.
create table if not exists public.rider_insights(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check (kind in ('likes','dislikes','goal','limit','habit')),
 area text not null default 'other' check (area in ('suspension','engine','handling','controls','parts','riding','budget','wrenching','other')),
 note text not null check (char_length(note) between 8 and 200),
 note_key text not null check (char_length(note_key) between 1 and 200),
 source text not null check (source in ('rider','ask_bak')),
 request_id uuid,
 bike_id uuid,
 times integer not null default 1 check (times>=1),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(user_id,note_key)
);
create index if not exists rider_insights_owner on public.rider_insights(user_id,updated_at desc);
alter table public.rider_insights enable row level security;
revoke all on public.rider_insights from anon,authenticated;
grant all on public.rider_insights to service_role;
grant select on public.rider_insights to authenticated;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='rider_insights' and policyname='owner_select') then
  create policy owner_select on public.rider_insights for select to authenticated using ((select auth.uid())=user_id);
 end if;
end $$;
