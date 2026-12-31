-- Coach chat, weekly recaps, and the AI knowing what kitchen someone grew up with.
-- Only adds things. Nothing anyone logged changes.

-- The open chat with the AI coach.
create table public.coach_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index coach_chats_by_time on public.coach_chats (user_id, created_at);

-- One recap a week. `week` is the Monday it was written in, and it looks back at the week before.
create table public.weekly_recaps (
  user_id uuid not null references auth.users (id) on delete cascade,
  week date not null check (extract(isodow from week) = 1),
  recap jsonb not null check (octet_length(recap::text) < 20000),
  primary key (user_id, week)
);

alter table public.coach_chats enable row level security;
alter table public.weekly_recaps enable row level security;
create policy "own coach chat" on public.coach_chats for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own recaps" on public.weekly_recaps for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.coach_chats, public.weekly_recaps from anon, authenticated;
grant select, insert, update, delete on public.coach_chats, public.weekly_recaps to authenticated;

-- Recaps are counted like the other AI requests.
alter table public.ai_usage drop constraint ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check check (kind in ('scan', 'chat', 'report', 'recap'));

-- Same as before, plus the 'recap' kind and `background` from their settings.
create or replace function public.use_ai(p_kind text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  today date := (now() at time zone 'America/Toronto')::date;
  cap integer := case p_kind when 'scan' then 15 when 'chat' then 20 when 'report' then 3 when 'recap' then 3 end;
  p public.profiles;
  n integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if cap is null then raise exception 'unknown kind' using errcode = '22023'; end if;
  select * into p from public.profiles where user_id = me;
  if not found then return jsonb_build_object('allowed', false, 'reason', 'onboarding'); end if;

  if p_kind = 'report' and exists (select 1 from public.diet_reports r where r.user_id = me and r.date = today) then
    return jsonb_build_object('allowed', false, 'reason', 'limit');
  end if;
  if p_kind = 'recap' and exists (select 1 from public.weekly_recaps r where r.user_id = me and r.week = date_trunc('week', today)::date) then
    return jsonb_build_object('allowed', false, 'reason', 'limit');
  end if;

  insert into public.ai_usage as u (user_id, day, kind, used) values (me, today, p_kind, 1)
  on conflict (user_id, day, kind) do update set used = u.used + 1 where u.used < cap
  returning used into n;
  if n is null then return jsonb_build_object('allowed', false, 'reason', 'limit'); end if;

  return jsonb_build_object(
    'allowed', true, 'left', cap - n, 'today', today,
    'age', p.age + extract(year from age(today, p.age_on))::int,
    'gender', p.gender, 'goal', p.goal, 'diet', p.diet, 'diet_days', p.diet_days,
    'background', p.settings -> 'background'
  );
end $$;
revoke execute on function public.use_ai(text) from public, anon;
grant execute on function public.use_ai(text) to authenticated;
