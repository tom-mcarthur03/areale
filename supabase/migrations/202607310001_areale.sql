-- Areale v1 schema. Paste this entire file into the Supabase SQL Editor and run once.
create extension if not exists pgcrypto;

create table if not exists public.daily_games (
  id uuid primary key default gen_random_uuid(),
  game_date date not null unique,
  target_codes text[] not null check (cardinality(target_codes) = 5),
  data_version text not null,
  curation_version text not null,
  fallback_used boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_attempts (
  id uuid primary key default gen_random_uuid(),
  daily_game_id uuid not null references public.daily_games(id) on delete restrict,
  game_date date not null,
  player_hash text not null check (length(player_hash) = 64),
  nickname text not null check (char_length(nickname) between 2 and 20 and nickname !~ '[<>]'),
  score integer not null check (score between 0 and 5000),
  rounds jsonb not null check (jsonb_typeof(rounds) = 'array' and jsonb_array_length(rounds) = 5),
  completed_at timestamptz not null default now(),
  unique (game_date, player_hash)
);

create index if not exists daily_attempts_ranking_idx
  on public.daily_attempts (game_date, score desc, completed_at asc);

create table if not exists public.daily_top_ten_archive (
  game_date date not null,
  rank integer not null check (rank between 1 and 10),
  nickname text not null check (char_length(nickname) between 2 and 20),
  score integer not null check (score between 0 and 5000),
  completed_at timestamptz not null,
  primary key (game_date, rank)
);

create table if not exists public.areale_rate_limits (
  rate_key text primary key,
  window_start timestamptz not null,
  request_count integer not null check (request_count >= 0)
);

alter table public.daily_games enable row level security;
alter table public.daily_attempts enable row level security;
alter table public.daily_top_ten_archive enable row level security;
alter table public.areale_rate_limits enable row level security;

revoke all on public.daily_games from anon, authenticated;
revoke all on public.daily_attempts from anon, authenticated;
revoke all on public.daily_top_ten_archive from anon, authenticated;
revoke all on public.areale_rate_limits from anon, authenticated;

create or replace function public.prevent_daily_game_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'Stored Daily games are immutable';
end;
$$;

drop trigger if exists daily_games_immutable on public.daily_games;
create trigger daily_games_immutable
before update on public.daily_games
for each row execute function public.prevent_daily_game_mutation();

create or replace function public.get_areale_attempt_rank(
  p_game_date date,
  p_player_hash text
) returns bigint
language sql
security definer
set search_path = public
as $$
  select ranked.rank
  from (
    select player_hash, row_number() over (order by score desc, completed_at asc, id asc) as rank
    from public.daily_attempts
    where game_date = p_game_date
  ) ranked
  where ranked.player_hash = p_player_hash;
$$;

create or replace function public.consume_areale_rate_limit(
  p_key text,
  p_limit integer default 30
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_count integer;
begin
  insert into public.areale_rate_limits(rate_key, window_start, request_count)
  values (p_key, date_trunc('minute', now()), 1)
  on conflict (rate_key) do update
  set window_start = case
        when public.areale_rate_limits.window_start < date_trunc('minute', now()) then date_trunc('minute', now())
        else public.areale_rate_limits.window_start
      end,
      request_count = case
        when public.areale_rate_limits.window_start < date_trunc('minute', now()) then 1
        else public.areale_rate_limits.request_count + 1
      end
  returning request_count into current_count;
  return current_count <= greatest(1, least(p_limit, 120));
end;
$$;

create or replace function public.archive_and_cleanup_areale()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.daily_top_ten_archive(game_date, rank, nickname, score, completed_at)
  select game_date, rank, nickname, score, completed_at
  from (
    select
      game_date,
      row_number() over (partition by game_date order by score desc, completed_at asc, id asc) as rank,
      nickname,
      score,
      completed_at
    from public.daily_attempts
    where game_date < (now() at time zone 'utc')::date
  ) ranked
  where rank <= 10
  on conflict (game_date, rank) do nothing;

  delete from public.daily_attempts
  where game_date < (now() at time zone 'utc')::date;

  delete from public.daily_top_ten_archive
  where game_date < (now() at time zone 'utc')::date - 31;

  delete from public.areale_rate_limits
  where window_start < now() - interval '1 day';
end;
$$;

revoke all on function public.get_areale_attempt_rank(date, text) from public, anon, authenticated;
revoke all on function public.consume_areale_rate_limit(text, integer) from public, anon, authenticated;
revoke all on function public.archive_and_cleanup_areale() from public, anon, authenticated;
grant execute on function public.get_areale_attempt_rank(date, text) to service_role;
grant execute on function public.consume_areale_rate_limit(text, integer) to service_role;
grant execute on function public.archive_and_cleanup_areale() to service_role;

-- Schedule archive_and_cleanup_areale() daily after 00:05 UTC in Supabase Cron,
-- or run it from the SQL Editor after midnight while validating the first release.
