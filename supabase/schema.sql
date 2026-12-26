-- Run in the Supabase SQL Editor. Safe for a new table or a legacy
-- projekt_wuensche table with schueler_name, begruendung and
-- projekt_2_halbjahr columns.

create table if not exists public.projects (
  id text primary key,
  name text not null,
  grades smallint[] not null,
  is_active boolean not null default true
);

insert into public.projects (id, name, grades) values
  ('football', 'Fußball', array[6, 7]::smallint[]),
  ('robotics', 'Robotik-Werkstatt', array[7, 8, 9]::smallint[]),
  ('theater', 'Theater-AG', array[6, 7, 8]::smallint[]),
  ('art', 'Kreativwerkstatt', array[6, 7, 8, 9]::smallint[]),
  ('environment', 'Grüne Schule', array[6, 7]::smallint[]),
  ('coding', 'Coding-Club', array[8, 9]::smallint[]),
  ('basketball', 'Basketball', array[7, 8, 9]::smallint[]),
  ('music', 'Musikwerkstatt', array[6, 7, 8, 9]::smallint[]),
  ('debate', 'Debattierclub', array[8, 9]::smallint[])
on conflict (id) do update set
  name = excluded.name,
  grades = excluded.grades;

create table if not exists public.projekt_wuensche (
  user_id uuid references auth.users (id) on delete cascade,
  schueler_name text not null,
  klassenstufe smallint not null check (klassenstufe between 6 and 9),
  projekt_1_halbjahr_1 text not null references public.projects (id),
  projekt_1_halbjahr_2 text not null references public.projects (id),
  projekt_1_halbjahr_3 text not null references public.projects (id),
  begruendung text check (begruendung is null or char_length(begruendung) <= 1000),
  projekt_2_halbjahr text references public.projects (id),
  updated_at timestamptz not null default now(),
  constraint projekt_wuensche_distinct_first_choices
    check (
      projekt_1_halbjahr_1 <> projekt_1_halbjahr_2
      and projekt_1_halbjahr_1 <> projekt_1_halbjahr_3
      and projekt_1_halbjahr_2 <> projekt_1_halbjahr_3
    )
);

-- Add columns when the school already created a table with the three
-- requested fields. Legacy rows without user_id remain inaccessible.
alter table public.projekt_wuensche
  add column if not exists user_id uuid references auth.users (id) on delete cascade,
  add column if not exists klassenstufe smallint,
  add column if not exists projekt_1_halbjahr_1 text,
  add column if not exists projekt_1_halbjahr_2 text,
  add column if not exists projekt_1_halbjahr_3 text,
  add column if not exists updated_at timestamptz not null default now();

-- Test-mode submissions have no account, so allow multiple NULL user IDs.
alter table public.projekt_wuensche
  alter column user_id drop not null;

create unique index if not exists projekt_wuensche_user_id_unique
  on public.projekt_wuensche (user_id);

alter table public.projects enable row level security;
alter table public.projekt_wuensche enable row level security;

drop policy if exists "Anyone can read active project listings" on public.projects;
create policy "Anyone can read active project listings"
  on public.projects for select
  using (is_active);

drop policy if exists "Students can read only their own preferences" on public.projekt_wuensche;
create policy "Students can read only their own preferences"
  on public.projekt_wuensche for select to authenticated
  using (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
  );

drop policy if exists "Students can insert only their own preferences" on public.projekt_wuensche;
create policy "Students can insert only their own preferences"
  on public.projekt_wuensche for insert to authenticated
  with check (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
  );

drop policy if exists "Anonymous test submissions have no user id" on public.projekt_wuensche;
create policy "Anonymous test submissions have no user id"
  on public.projekt_wuensche for insert to anon
  with check (user_id is null);

drop policy if exists "Students can update only their own preferences" on public.projekt_wuensche;
create policy "Students can update only their own preferences"
  on public.projekt_wuensche for update to authenticated
  using (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
  )
  with check (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
  );

grant select on public.projects to anon, authenticated;
revoke all on public.projekt_wuensche from public, anon;
grant insert on public.projekt_wuensche to anon;
revoke all on public.projekt_wuensche from authenticated;
grant select, insert, update on public.projekt_wuensche to authenticated;

create or replace function public.validate_wunsch_project_grades()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  choice_id text;
  allowed_grades smallint[];
begin
  if new.schueler_name is null or char_length(trim(new.schueler_name)) = 0
    or char_length(new.schueler_name) > 120
    or new.klassenstufe is null
    or new.projekt_1_halbjahr_1 is null
    or new.projekt_1_halbjahr_2 is null
    or new.projekt_1_halbjahr_3 is null then
    raise exception 'Name, grade and all three first-half project choices are required';
  end if;
  if new.begruendung is not null and char_length(new.begruendung) > 1000 then
    raise exception 'Reason must be 1000 characters or fewer';
  end if;

  if new.projekt_1_halbjahr_1 = new.projekt_1_halbjahr_2
    or new.projekt_1_halbjahr_1 = new.projekt_1_halbjahr_3
    or new.projekt_1_halbjahr_2 = new.projekt_1_halbjahr_3 then
    raise exception 'First-half project choices must be different';
  end if;

  foreach choice_id in array array[
    new.projekt_1_halbjahr_1,
    new.projekt_1_halbjahr_2,
    new.projekt_1_halbjahr_3,
    new.projekt_2_halbjahr
  ] loop
    if choice_id is null then
      continue;
    end if;
    select grades into allowed_grades
      from public.projects
      where id = choice_id and is_active;
    if allowed_grades is null or not (new.klassenstufe = any(allowed_grades)) then
      raise exception 'Selected project is not available for this grade';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists validate_wunsch_project_grades
  on public.projekt_wuensche;
create trigger validate_wunsch_project_grades
  before insert or update on public.projekt_wuensche
  for each row execute function public.validate_wunsch_project_grades();
