-- Bellaverse: her saved world, and lanterns between moms.
-- Lanterns carry a number that points to a prewritten line. No free text, so there is nothing to moderate.
create table if not exists public.bellaverse_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object' and pg_column_size(state) < 400000),
  updated_at timestamptz not null default now()
);
alter table public.bellaverse_saves enable row level security;
drop policy if exists "own world" on public.bellaverse_saves;
create policy "own world" on public.bellaverse_saves for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.bellaverse_lanterns (
  id bigint generated always as identity primary key,
  line smallint not null check (line between 0 and 6),
  sender uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  found_by uuid references auth.users(id) on delete set null,
  found_at timestamptz
);
create index if not exists bellaverse_lanterns_waiting on public.bellaverse_lanterns (created_at) where found_at is null;
create index if not exists bellaverse_lanterns_sender on public.bellaverse_lanterns (sender, created_at);
create table if not exists public.bellaverse_awake (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seen_at timestamptz not null default now()
);
-- No policies on these two: nobody can read who sent, found or was awake. Only the functions below touch them.
alter table public.bellaverse_lanterns enable row level security;
alter table public.bellaverse_awake enable row level security;

create or replace function public.bellaverse_send_lantern(p_line int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or p_line is null or p_line not between 0 and 6 then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 7));
  if (select count(*) from public.bellaverse_lanterns where sender = me and created_at > now() - interval '1 day') >= 20 then return false; end if;
  insert into public.bellaverse_lanterns (line, sender) values (p_line, me);
  return true;
end $$;

create or replace function public.bellaverse_next_lantern() returns table (line smallint, sent_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return; end if;
  return query
    update public.bellaverse_lanterns l set found_by = me, found_at = now()
    where l.id = (select w.id from public.bellaverse_lanterns w
                  where w.found_at is null and w.sender <> me and w.created_at > now() - interval '3 days'
                  order by w.created_at for update skip locked limit 1)
    returning l.line, l.created_at;
end $$;

-- A true count, never padded. The game shows it only at three or more.
create or replace function public.bellaverse_awake_now() returns int
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return 0; end if;
  insert into public.bellaverse_awake (user_id, seen_at) values (me, now()) on conflict (user_id) do update set seen_at = now();
  return (select count(*)::int from public.bellaverse_awake where seen_at > now() - interval '15 minutes');
end $$;

revoke all on function public.bellaverse_send_lantern(int), public.bellaverse_next_lantern(), public.bellaverse_awake_now() from public, anon;
grant execute on function public.bellaverse_send_lantern(int), public.bellaverse_next_lantern(), public.bellaverse_awake_now() to authenticated;
grant select, insert, update, delete on public.bellaverse_saves to authenticated;
