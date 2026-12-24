-- GainTrack: everything a person logs belongs to their account, and only they can read or change it.

-- Who they are (from onboarding) plus the app settings that hang off it.
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  gender text not null check (gender in ('male', 'female')),
  age smallint not null check (age between 13 and 100),
  -- The day they told us their age, so it can go up by itself.
  age_on date not null,
  height_cm numeric(5, 1) not null check (height_cm between 100 and 250),
  start_weight_lb numeric(5, 1) not null check (start_weight_lb between 50 and 700),
  goal_weight_lb numeric(5, 1) not null check (goal_weight_lb between 50 and 700),
  goal text not null check (goal in ('lose', 'gain', 'maintain')),
  diet text not null check (diet in ('none', 'vegetarian', 'vegan')),
  -- Days that diet applies to, 0 = Sunday .. 6 = Saturday.
  diet_days smallint[] not null default '{}',
  heard_from text not null default '' check (char_length(heard_from) <= 80),
  avatar_path text,
  settings jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- One row per day: ticks, food, training and photo paths.
create table public.days (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  data jsonb not null,
  primary key (user_id, date),
  check (octet_length(data::text) < 200000)
);

create table public.weigh_ins (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  weight_lb numeric(5, 1) not null check (weight_lb between 50 and 700),
  primary key (user_id, date)
);

-- Own foods, own or edited recipes, removed recipes and the meal prep fridge.
create table public.library (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  check (octet_length(data::text) < 2000000)
);

-- The chat on each meal.
create table public.meal_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  meal text not null check (meal in ('breakfast', 'snack', 'lunch', 'smoothie', 'dinner', 'evening')),
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index meal_chats_by_meal on public.meal_chats (user_id, date, meal, created_at);

-- AI diet reports, newest first.
create table public.diet_reports (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  report jsonb not null,
  primary key (user_id, date)
);

-- How many AI requests each person made today. Only use_ai() can write here.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('scan', 'chat', 'report')),
  used integer not null default 0,
  primary key (user_id, day, kind)
);

alter table public.profiles enable row level security;
alter table public.days enable row level security;
alter table public.weigh_ins enable row level security;
alter table public.library enable row level security;
alter table public.meal_chats enable row level security;
alter table public.diet_reports enable row level security;
alter table public.ai_usage enable row level security;

create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own days" on public.days for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own weigh-ins" on public.weigh_ins for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own library" on public.library for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own chats" on public.meal_chats for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own reports" on public.diet_reports for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "see own ai use" on public.ai_usage for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.profiles, public.days, public.weigh_ins, public.library, public.meal_chats, public.diet_reports, public.ai_usage from anon, authenticated;
grant select, insert, update, delete on public.profiles, public.days, public.weigh_ins, public.library, public.meal_chats, public.diet_reports to authenticated;
grant select on public.ai_usage to authenticated;

-- Counts one AI request and says whether it is allowed. Also hands the server the facts it
-- needs to answer safely (age above all), so the browser can't make them up.
-- Limits per person per day: change them here. A report gets 3 tries, so one failed answer
-- doesn't cost you the day, but only 1 finished report.
create function public.use_ai(p_kind text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  today date := (now() at time zone 'America/Toronto')::date;
  cap integer := case p_kind when 'scan' then 15 when 'chat' then 20 when 'report' then 3 end;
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

  insert into public.ai_usage as u (user_id, day, kind, used) values (me, today, p_kind, 1)
  on conflict (user_id, day, kind) do update set used = u.used + 1 where u.used < cap
  returning used into n;
  if n is null then return jsonb_build_object('allowed', false, 'reason', 'limit'); end if;

  return jsonb_build_object(
    'allowed', true, 'left', cap - n, 'today', today,
    'age', p.age + extract(year from age(today, p.age_on))::int,
    'gender', p.gender, 'goal', p.goal, 'diet', p.diet, 'diet_days', p.diet_days
  );
end $$;
revoke execute on function public.use_ai(text) from public, anon;
grant execute on function public.use_ai(text) to authenticated;

-- Lets people delete their own account. Every table above cascades from it.
create function public.delete_account() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'not signed in' using errcode = '28000'; end if;
  delete from auth.users where id = (select auth.uid());
end $$;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- Private photo storage: meals, recipes and profile photos, each person in their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 3000000, array['image/jpeg', 'image/png', 'image/webp']);

create policy "see own photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "add own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "replace own photos" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
