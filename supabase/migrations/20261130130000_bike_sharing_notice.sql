-- One-time notice (Kyle 2026-11-30): bikes added before new bikes became public by default stay private until their rider
-- answers the notice. One row per rider records the answer so the notice is never shown twice.
create table if not exists public.bike_sharing_notice(
 user_id uuid primary key references auth.users(id) on delete cascade,
 choice text not null check (choice in ('public','private')),
 decided_at timestamptz not null default now()
);
alter table public.bike_sharing_notice enable row level security;
revoke all on public.bike_sharing_notice from anon,authenticated;
grant all on public.bike_sharing_notice to service_role;
grant select on public.bike_sharing_notice to authenticated;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='bike_sharing_notice' and policyname='owner_select') then
  create policy owner_select on public.bike_sharing_notice for select to authenticated using ((select auth.uid())=user_id);
 end if;
end $$;
