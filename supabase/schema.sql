-- Run in the Supabase SQL Editor. This is safe to re-run.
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

create table if not exists public.project_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  student_grade smallint not null check (student_grade between 6 and 9),
  first_choice text not null references public.projects (id),
  second_choice text not null references public.projects (id),
  third_choice text not null references public.projects (id),
  second_term_choice text references public.projects (id),
  note text check (note is null or char_length(note) <= 1000),
  updated_at timestamptz not null default now(),
  constraint project_preferences_choices_distinct
    check (first_choice <> second_choice
      and first_choice <> third_choice
      and second_choice <> third_choice)
);

alter table public.projects enable row level security;
alter table public.project_preferences enable row level security;

drop policy if exists "Anyone can read active project listings" on public.projects;
create policy "Anyone can read active project listings"
  on public.projects for select
  using (is_active);

drop policy if exists "Students can read only their own preferences" on public.project_preferences;
create policy "Students can read only their own preferences"
  on public.project_preferences for select to authenticated
  using (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
  );

drop policy if exists "Students can save only their own preferences" on public.project_preferences;
create policy "Students can save only their own preferences"
  on public.project_preferences for insert to authenticated
  with check (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
  );

drop policy if exists "Students can update only their own preferences" on public.project_preferences;
create policy "Students can update only their own preferences"
  on public.project_preferences for update to authenticated
  using (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
  )
  with check (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
  );

grant select on public.projects to anon, authenticated;
grant select, insert, update on public.project_preferences to authenticated;

create or replace function public.validate_preference_project_grades()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  choice_id text;
  allowed_grades smallint[];
begin
  foreach choice_id in array array[
    new.first_choice,
    new.second_choice,
    new.third_choice,
    new.second_term_choice
  ] loop
    if choice_id is null then
      continue;
    end if;
    select grades into allowed_grades
      from public.projects
      where id = choice_id and is_active;
    if allowed_grades is null or not (new.student_grade = any(allowed_grades)) then
      raise exception 'Selected project is not available for this grade';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists validate_preference_project_grades
  on public.project_preferences;
create trigger validate_preference_project_grades
  before insert or update on public.project_preferences
  for each row execute function public.validate_preference_project_grades();
