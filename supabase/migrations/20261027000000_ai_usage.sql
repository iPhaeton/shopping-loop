-- What the AI assistant costs each account, per day (task 36 step 1). The design is in
-- ai/tasks/36-ai-chat/description-step-1.md.
--
-- **Why it exists.** The owner pays for every model call, so each account gets a daily allowance in
-- dollars (`CHAT_DAILY_LIMIT_USD`). The `chat` Edge Function reads today's spend before every model
-- call and adds to it after every call. The provider workspace's own spend limit is the backstop.
--
-- **One row per account per day.** "Today" is the database's `current_date`, and the database runs
-- in UTC (checked locally on 2026-10-27), so the allowance resets at midnight UTC. Every counter is
-- a running total for that day:
--   turns               - user messages answered;
--   calls               - model calls (a turn that uses tools makes several);
--   input_tokens        - input tokens read at full price;
--   output_tokens       - output tokens, thinking included;
--   cache_read_tokens   - input tokens served from the prompt cache;
--   cache_write_tokens  - input tokens written to the prompt cache;
--   cost_micros         - what all of that cost, in millionths of a US dollar, priced by the
--                         function (`usage.ts`) at the time of the call.
--
-- **Personal data, kept 90 days.** A row says how much one account used the assistant on one day.
-- It holds no message text. `purge_ai_usage` erases a row 90 days after its day, nightly (next
-- migration), and the account's deletion cascades. Task 36 step 8 says this on the privacy pages;
-- changing the default interval means changing them too.
--
-- **Service-only, like `apple_tokens`.** Row-level security with no policy, and no grant to `anon` or
-- `authenticated`: the app can never read or write it. Supabase's default privileges grant every new
-- `public` table to both roles, and RLS alone would answer their reads with an empty set rather than
-- a refusal, so the grants are taken away explicitly. Only `chat` writes it, through its service-role
-- client and the three functions below, which no client role may execute.

create table public.ai_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default current_date,
  turns integer not null default 0,
  calls integer not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  cache_read_tokens bigint not null default 0,
  cache_write_tokens bigint not null default 0,
  cost_micros bigint not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- One model call's usage, added to today's row, which is created on the first call of the day.
-- `p_turn` is true on the first call of a turn. Returns today's `cost_micros` after the add, so the
-- function can check the allowance before its next call without a second read.
create function public.record_ai_usage(
  p_user_id uuid,
  p_turn boolean,
  p_input bigint,
  p_output bigint,
  p_cache_read bigint,
  p_cache_write bigint,
  p_cost_micros bigint
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  total bigint;
begin
  insert into public.ai_usage as u (
    user_id, day, turns, calls,
    input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_micros
  )
  values (
    p_user_id, current_date, case when p_turn then 1 else 0 end, 1,
    p_input, p_output, p_cache_read, p_cache_write, p_cost_micros
  )
  on conflict (user_id, day) do update
     set turns = u.turns + excluded.turns,
         calls = u.calls + 1,
         input_tokens = u.input_tokens + excluded.input_tokens,
         output_tokens = u.output_tokens + excluded.output_tokens,
         cache_read_tokens = u.cache_read_tokens + excluded.cache_read_tokens,
         cache_write_tokens = u.cache_write_tokens + excluded.cache_write_tokens,
         cost_micros = u.cost_micros + excluded.cost_micros
  returning u.cost_micros into total;

  return total;
end;
$$;

-- Today's spend for one account, in millionths of a US dollar: 0 before its first call of the day.
create function public.ai_usage_today(p_user_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select u.cost_micros from public.ai_usage u where u.user_id = p_user_id and u.day = current_date),
    0
  );
$$;

-- `<=`, not `<`, as in `purge_notifications`: a zero-interval call then erases today's rows too,
-- which is how the purge is proven to work by hand.
create function public.purge_ai_usage(p_older_than interval default interval '90 days')
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  n bigint;
begin
  with gone as (delete from public.ai_usage where day <= current_date - p_older_than returning 1)
  select count(*) into n from gone;

  return n;
end;
$$;

-- No client role keeps EXECUTE on any of the three. `from public, anon` together, because Supabase's
-- default privileges put `anon` on a new function's ACL by name
-- (ai/kb/entries/supabase-default-grants-defeat-revokes.md). `chat` calls the first two with the
-- service role. The nightly job runs the purge as `postgres`, which owns it.
revoke execute on function public.record_ai_usage(uuid, boolean, bigint, bigint, bigint, bigint, bigint) from public, anon, authenticated;
revoke execute on function public.ai_usage_today(uuid) from public, anon, authenticated;
revoke execute on function public.purge_ai_usage(interval) from public, anon, authenticated;
grant execute on function public.record_ai_usage(uuid, boolean, bigint, bigint, bigint, bigint, bigint) to service_role;
grant execute on function public.ai_usage_today(uuid) to service_role;

-- A new function PostgREST has not re-read the catalogue for is answered with "Could not find the
-- function in the schema cache" rather than with anything about the call.
notify pgrst, 'reload schema';
