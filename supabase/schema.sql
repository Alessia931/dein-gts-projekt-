-- Run in the Supabase SQL Editor. Existing student rows are kept and assigned
-- to semester 1. Students can only read their own records; teacher access
-- requires trusted app_metadata.role = 'teacher'.

create table if not exists public.projects (
  id text primary key,
  name text not null,
  description text not null default '',
  room text not null default '',
  grades smallint[] not null,
  is_active boolean not null default true,
  halbjahr smallint not null default 1 check (halbjahr in (1, 2)),
  max_capacity integer not null default 0 check (max_capacity >= 0),
  status text not null default 'approved'
    check (status in ('pending', 'approved', 'rejected')),
  proposer_name text not null default '',
  proposer_class text not null default '',
  proposed_by uuid references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  wants_to_lead boolean not null default false,
  leader_name text,
  leader_age smallint,
  leader_class text,
  co_leaders text,
  created_at timestamptz not null default now()
);

alter table public.projects
  add column if not exists description text not null default '',
  add column if not exists room text not null default '',
  add column if not exists halbjahr smallint not null default 1,
  add column if not exists max_capacity integer not null default 15,
  add column if not exists status text not null default 'approved',
  add column if not exists proposer_name text not null default '',
  add column if not exists proposer_class text not null default '',
  add column if not exists proposed_by uuid references auth.users (id) on delete set null,
  add column if not exists created_by uuid references auth.users (id) on delete set null,
  add column if not exists wants_to_lead boolean not null default false,
  add column if not exists leader_name text,
  add column if not exists leader_age smallint,
  add column if not exists leader_class text,
  add column if not exists co_leaders text,
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.gts_schema_migrations (
  migration_key text primary key,
  applied_at timestamptz not null default now()
);
alter table public.gts_schema_migrations enable row level security;
revoke all on public.gts_schema_migrations from public, anon, authenticated;

alter table public.projects
  drop constraint if exists projects_valid_grades;

do $$
begin
  if not exists (
    select 1 from public.gts_schema_migrations
    where migration_key = 'project-grades-5-8'
  ) then
    update public.projects as project
      set grades = (
        select array_agg((grade - 1)::smallint order by position)
        from unnest(project.grades) with ordinality as old_grade(grade, position)
      );
    insert into public.gts_schema_migrations (migration_key)
      values ('project-grades-5-8');
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'projects_valid_semester'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_valid_semester check (halbjahr in (1, 2));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'projects_nonnegative_capacity'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_nonnegative_capacity check (max_capacity between 0 and 500);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'projects_valid_status'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_valid_status check (status in ('pending', 'approved', 'rejected'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'projects_valid_title_and_description'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_valid_title_and_description
      check (
        char_length(trim(name)) between 1 and 100
        and char_length(description) <= 1000
      );
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'projects_valid_grades'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_valid_grades
    check (cardinality(grades) > 0 and grades <@ array[5, 6, 7, 8]::smallint[]);
  end if;
end;
$$;

insert into public.projects (id, name, description, grades, halbjahr, max_capacity, status) values
  ('football', 'Fußball', 'Gemeinsam trainieren, passen und spielen – für Teamgeist und Bewegung.', array[5, 6]::smallint[], 1, 18, 'approved'),
  ('robotics', 'Robotik-Werkstatt', 'Baue und programmiere eigene kleine Roboter.', array[6, 7, 8]::smallint[], 1, 12, 'approved'),
  ('theater', 'Theater-AG', 'Erfinde Figuren, übe Szenen und bringe gemeinsam ein Stück auf die Bühne.', array[5, 6, 7]::smallint[], 1, 16, 'approved'),
  ('art', 'Kreativwerkstatt', 'Malen, basteln und mit verschiedenen Materialien Kunstwerke gestalten.', array[5, 6, 7, 8]::smallint[], 1, 20, 'approved'),
  ('environment', 'Grüne Schule', 'Entdecke Natur und Nachhaltigkeit und mache deinen Schulalltag grüner.', array[5, 6]::smallint[], 1, 14, 'approved'),
  ('coding', 'Coding-Club', 'Lerne spielerisch programmieren und entwickle eigene digitale Projekte.', array[7, 8]::smallint[], 1, 10, 'approved'),
  ('basketball', 'Basketball', 'Trainiere Dribbling und Würfe und wachse als Team zusammen.', array[6, 7, 8]::smallint[], 1, 18, 'approved'),
  ('music', 'Musikwerkstatt', 'Singe, spiele und probiere Rhythmen aus – Vorkenntnisse sind nicht nötig.', array[5, 6, 7, 8]::smallint[], 1, 15, 'approved'),
  ('debate', 'Debattierclub', 'Tausche Argumente aus und vertritt deine Meinung.', array[7, 8]::smallint[], 1, 12, 'approved')
on conflict (id) do update
  set description = coalesce(nullif(public.projects.description, ''), excluded.description),
    grades = excluded.grades;

create table if not exists public.projekt_wuensche (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  halbjahr smallint not null default 1 check (halbjahr in (1, 2)),
  schueler_name text not null,
  schueler_klasse text not null,
  klassenstufe smallint not null check (klassenstufe between 5 and 8),
  projekt_1_halbjahr_1 text not null references public.projects (id),
  projekt_1_halbjahr_2 text not null references public.projects (id),
  projekt_1_halbjahr_3 text not null references public.projects (id),
  begruendung text check (begruendung is null or char_length(begruendung) <= 1000),
  projekt_2_halbjahr text references public.projects (id),
  zugeteiltes_projekt text references public.projects (id),
  updated_at timestamptz not null default now(),
  constraint projekt_wuensche_distinct_first_choices
    check (
      projekt_1_halbjahr_1 <> projekt_1_halbjahr_2
      and projekt_1_halbjahr_1 <> projekt_1_halbjahr_3
      and projekt_1_halbjahr_2 <> projekt_1_halbjahr_3
    )
);

alter table public.projekt_wuensche
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists user_id uuid references auth.users (id) on delete cascade,
  add column if not exists halbjahr smallint not null default 1,
  add column if not exists klassenstufe smallint,
  add column if not exists schueler_klasse text,
  add column if not exists projekt_1_halbjahr_1 text,
  add column if not exists projekt_1_halbjahr_2 text,
  add column if not exists projekt_1_halbjahr_3 text,
  add column if not exists zugeteiltes_projekt text references public.projects (id),
  add column if not exists updated_at timestamptz not null default now();

update public.projekt_wuensche
  set schueler_klasse = klassenstufe::text
  where schueler_klasse is null and klassenstufe is not null;
alter table public.projekt_wuensche
  alter column schueler_klasse set not null,
  alter column projekt_1_halbjahr_1 drop not null,
  alter column projekt_1_halbjahr_2 drop not null,
  alter column projekt_1_halbjahr_3 drop not null;

do $$
begin
  if exists (
    select 1
    from public.projekt_wuensche
    group by halbjahr, klassenstufe, lower(trim(schueler_klasse)),
      lower(regexp_replace(trim(schueler_name), '\s+', ' ', 'g'))
    having count(*) > 1
  ) then
    raise exception 'Duplicate student ballots found. Resolve duplicate name/class/semester rows before applying the unique ballot index.';
  end if;
end;
$$;

create unique index if not exists projekt_wuensche_one_ballot_per_student
  on public.projekt_wuensche (
    halbjahr,
    klassenstufe,
    lower(trim(schueler_klasse)),
    lower(regexp_replace(trim(schueler_name), '\s+', ' ', 'g'))
  );

create table if not exists public.gts_settings (
  halbjahr smallint primary key check (halbjahr in (1, 2)),
  election_open boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

insert into public.gts_settings (halbjahr, election_open)
values (1, false), (2, false)
on conflict (halbjahr) do nothing;

alter table public.gts_settings enable row level security;
revoke all on public.gts_settings from public, anon, authenticated;
grant select (halbjahr, election_open) on public.gts_settings to anon, authenticated;
grant update (election_open) on public.gts_settings to authenticated;

alter table public.projekt_wuensche
  drop constraint if exists projekt_wuensche_klassenstufe_check,
  drop constraint if exists projekt_wuensche_grade_5_to_8;

do $$
begin
  if not exists (
    select 1 from public.gts_schema_migrations
    where migration_key = 'student-grades-5-8'
  ) then
    update public.projekt_wuensche
      set klassenstufe = klassenstufe - 1
      where klassenstufe between 6 and 9;
    insert into public.gts_schema_migrations (migration_key)
      values ('student-grades-5-8');
  end if;
end;
$$;

alter table public.projekt_wuensche
  add constraint projekt_wuensche_grade_5_to_8
  check (klassenstufe between 5 and 8);

update public.projekt_wuensche set id = gen_random_uuid() where id is null;
alter table public.projekt_wuensche alter column id set not null;
create unique index if not exists projekt_wuensche_id_unique
  on public.projekt_wuensche (id);

alter table public.projekt_wuensche
  alter column user_id drop not null;

-- Replace the earlier one-row-per-student index with one row per student
-- and semester. NULL user IDs remain allowed for anonymous test submissions.
drop index if exists public.projekt_wuensche_user_id_unique;
create unique index if not exists projekt_wuensche_user_semester_unique
  on public.projekt_wuensche (user_id, halbjahr);

alter table public.projects enable row level security;
alter table public.projekt_wuensche enable row level security;

drop policy if exists "Anyone can read active project listings" on public.projects;
drop policy if exists "Public can read approved active projects" on public.projects;
create policy "Public can read approved active projects"
  on public.projects for select
  using (status = 'approved' and is_active);

drop policy if exists "Public can read election status" on public.gts_settings;
create policy "Public can read election status"
  on public.gts_settings for select to anon, authenticated
  using (true);
drop policy if exists "Teachers can manage election status" on public.gts_settings;
create policy "Teachers can manage election status"
  on public.gts_settings for update to authenticated
  using (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  )
  with check (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  );

drop policy if exists "Teachers can read all projects" on public.projects;
create policy "Teachers can read all projects"
  on public.projects for select to authenticated
  using (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  );

drop policy if exists "Students can propose projects" on public.projects;
create policy "Students can propose projects"
  on public.projects for insert to authenticated
  with check (
    auth.uid() = proposed_by
    and status = 'pending'
    and is_active = false
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'student') = 'student'
  );

drop policy if exists "Anonymous students can propose projects" on public.projects;
create policy "Anonymous students can propose projects"
  on public.projects for insert to anon
  with check (
    proposed_by is null
    and status = 'pending'
    and is_active = false
    and max_capacity = 0
    and char_length(trim(proposer_name)) between 1 and 120
    and proposer_class ~* '^[5-8][a-z0-9]{0,3}$'
    and cardinality(grades) > 0
    and grades <@ array[5, 6, 7, 8]::smallint[]
    and char_length(name) between 1 and 100
    and char_length(description) <= 1000
    and (
      not wants_to_lead
      or (
        char_length(trim(coalesce(leader_name, ''))) between 1 and 120
        and leader_age between 8 and 25
        and char_length(trim(coalesce(leader_class, ''))) between 1 and 20
        and char_length(coalesce(co_leaders, '')) <= 500
      )
    )
  );

drop policy if exists "Teachers can create projects" on public.projects;
create policy "Teachers can create projects"
  on public.projects for insert to authenticated
  with check (
    status = 'approved'
    and auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  );

drop policy if exists "Teachers can update projects" on public.projects;
create policy "Teachers can update projects"
  on public.projects for update to authenticated
  using (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  )
  with check (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  );

drop policy if exists "Students can read only their own preferences" on public.projekt_wuensche;
create policy "Students can read only their own preferences"
  on public.projekt_wuensche for select to authenticated
  using (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
  );

drop policy if exists "Teachers can read all preferences" on public.projekt_wuensche;
create policy "Teachers can read all preferences"
  on public.projekt_wuensche for select to authenticated
  using (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  );

drop policy if exists "Students can insert only their own preferences" on public.projekt_wuensche;
create policy "Students can insert only their own preferences"
  on public.projekt_wuensche for insert to authenticated
  with check (
    auth.uid() = user_id
    and zugeteiltes_projekt is null
    and exists (
      select 1 from public.gts_settings settings
      where settings.halbjahr = public.projekt_wuensche.halbjahr and settings.election_open
    )
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'student') = 'student'
  );

drop policy if exists "Teachers can submit their own test preferences" on public.projekt_wuensche;
create policy "Teachers can submit their own test preferences"
  on public.projekt_wuensche for insert to authenticated
  with check (
    auth.uid() = user_id
    and zugeteiltes_projekt is null
    and auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
    and exists (
      select 1 from public.gts_settings settings
      where settings.halbjahr = public.projekt_wuensche.halbjahr and settings.election_open
    )
  );

drop policy if exists "Anonymous test submissions have no user id" on public.projekt_wuensche;
create policy "Anonymous test submissions have no user id"
  on public.projekt_wuensche for insert to anon
  with check (
    user_id is null
    and zugeteiltes_projekt is null
    and exists (
      select 1 from public.gts_settings settings
      where settings.halbjahr = public.projekt_wuensche.halbjahr and settings.election_open
    )
  );

drop policy if exists "Students can update only their own preferences" on public.projekt_wuensche;
create policy "Students can update only their own preferences"
  on public.projekt_wuensche for update to authenticated
  using (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'student') = 'student'
  )
  with check (
    auth.uid() = user_id
    and auth.jwt() -> 'app_metadata' ->> 'provider' = 'azure'
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'student') = 'student'
  );

drop policy if exists "Teachers can assign projects" on public.projekt_wuensche;
create policy "Teachers can assign projects"
  on public.projekt_wuensche for update to authenticated
  using (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  )
  with check (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  );

drop policy if exists "Teachers can add late students" on public.projekt_wuensche;
create policy "Teachers can add late students"
  on public.projekt_wuensche for insert to authenticated
  with check (
    user_id is null
    and auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  );

drop policy if exists "Teachers can delete school-year records" on public.projekt_wuensche;
create policy "Teachers can delete school-year records"
  on public.projekt_wuensche for delete to authenticated
  using (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  );

grant select on public.projects to anon, authenticated;
grant insert on public.projects to anon;
grant insert, update on public.projects to authenticated;
revoke all on public.projekt_wuensche from public, anon;
grant insert on public.projekt_wuensche to anon;
revoke all on public.projekt_wuensche from authenticated;
grant select, insert on public.projekt_wuensche to authenticated;
grant delete on public.projekt_wuensche to authenticated;
grant update (
  room
) on public.projects to authenticated;
grant update (
  user_id,
  halbjahr,
  schueler_name,
  klassenstufe,
  projekt_1_halbjahr_1,
  projekt_1_halbjahr_2,
  projekt_1_halbjahr_3,
  begruendung,
  projekt_2_halbjahr,
  zugeteiltes_projekt,
  schueler_klasse
) on public.projekt_wuensche to authenticated;

create or replace function public.validate_wunsch_project_grades()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  choice_id text;
  allowed_grades smallint[];
  project_semester smallint;
  project_status text;
  project_capacity integer;
  election_accepting boolean := false;
  is_teacher boolean := (
    auth.jwt() -> 'app_metadata' ->> 'role' = 'teacher'
  );
  choices_changed boolean := tg_op = 'INSERT';
begin
  if new.schueler_name is null or char_length(trim(new.schueler_name)) = 0
    or char_length(new.schueler_name) > 120
    or new.klassenstufe is null
    or new.halbjahr not in (1, 2)
    or new.schueler_klasse is null
    or char_length(trim(new.schueler_klasse)) not between 1 and 5
    or new.schueler_klasse !~* ('^' || new.klassenstufe::text || '[a-z0-9]{0,3}$') then
    raise exception 'Name, valid class, and semester are required';
  end if;

  if not is_teacher then
    select settings.election_open into election_accepting
      from public.gts_settings settings
      where settings.halbjahr = new.halbjahr;
    if not coalesce(election_accepting, false) then
      raise exception 'The project election is closed';
    end if;
    if new.projekt_1_halbjahr_1 is null
      or new.projekt_1_halbjahr_2 is null
      or new.projekt_1_halbjahr_3 is null then
      raise exception 'All three project choices are required';
    end if;
  end if;

  new.schueler_name := regexp_replace(trim(new.schueler_name), '\s+', ' ', 'g');
  new.schueler_klasse := lower(trim(new.schueler_klasse));
  if new.schueler_name !~ '[^[:space:]]' then
    raise exception 'Enter a valid student name';
  end if;
  if new.schueler_name ~ '[[:cntrl:]]' then
    raise exception 'Control characters are not allowed in names';
  end if;
  if new.begruendung is not null and char_length(new.begruendung) > 1000 then
    raise exception 'Reason must be 1000 characters or fewer';
  end if;
  if new.begruendung is not null then
    new.begruendung := trim(new.begruendung);
  end if;
  if tg_op = 'INSERT'
    and new.zugeteiltes_projekt is not null
    and auth.jwt() -> 'app_metadata' ->> 'role' is distinct from 'teacher' then
    raise exception 'Only teachers can assign projects';
  end if;
  if tg_op = 'UPDATE'
    and new.zugeteiltes_projekt is distinct from old.zugeteiltes_projekt
    and auth.jwt() -> 'app_metadata' ->> 'role' is distinct from 'teacher' then
    raise exception 'Only teachers can change project assignments';
  end if;

  if (new.projekt_1_halbjahr_1 is not null
      and new.projekt_1_halbjahr_2 is not null
      and new.projekt_1_halbjahr_1 = new.projekt_1_halbjahr_2)
    or (new.projekt_1_halbjahr_1 is not null
      and new.projekt_1_halbjahr_1 = new.projekt_1_halbjahr_3)
    or (new.projekt_1_halbjahr_2 is not null
      and new.projekt_1_halbjahr_2 = new.projekt_1_halbjahr_3) then
    raise exception 'Project choices must be different';
  end if;

  if tg_op = 'UPDATE' then
    choices_changed :=
      new.klassenstufe is distinct from old.klassenstufe
      or new.halbjahr is distinct from old.halbjahr
      or new.projekt_1_halbjahr_1 is distinct from old.projekt_1_halbjahr_1
      or new.projekt_1_halbjahr_2 is distinct from old.projekt_1_halbjahr_2
      or new.projekt_1_halbjahr_3 is distinct from old.projekt_1_halbjahr_3;
  end if;

  if choices_changed then
    foreach choice_id in array array[
      new.projekt_1_halbjahr_1,
      new.projekt_1_halbjahr_2,
      new.projekt_1_halbjahr_3
    ] loop
      if choice_id is null then
        continue;
      end if;
      select grades, halbjahr, status
        into allowed_grades, project_semester, project_status
        from public.projects
        where id = choice_id and is_active;
      if allowed_grades is null
        or not (new.klassenstufe = any(allowed_grades))
        or project_semester <> new.halbjahr
        or project_status <> 'approved' then
        raise exception 'Selected project is not available for this grade and semester';
      end if;
    end loop;
  end if;

  if new.zugeteiltes_projekt is not null then
    select grades, halbjahr, status, max_capacity
      into allowed_grades, project_semester, project_status, project_capacity
      from public.projects
      where id = new.zugeteiltes_projekt and is_active
      for update;
    if tg_op = 'UPDATE' then
      if new.zugeteiltes_projekt = old.zugeteiltes_projekt then
        return new;
      end if;
    end if;
    if allowed_grades is null
      or not (new.klassenstufe = any(allowed_grades))
      or project_semester <> new.halbjahr
      or project_status <> 'approved' then
      raise exception 'Assigned project is not available for this grade and semester';
    end if;
    if (select count(*) from public.projekt_wuensche
        where zugeteiltes_projekt = new.zugeteiltes_projekt
          and halbjahr = new.halbjahr
          and id <> new.id) >= project_capacity then
      raise exception 'Project capacity is full';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists validate_wunsch_project_grades
  on public.projekt_wuensche;
create trigger validate_wunsch_project_grades
  before insert or update on public.projekt_wuensche
  for each row execute function public.validate_wunsch_project_grades();

create or replace function public.guard_project_capacity()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  assigned_count integer;
begin
  select count(*) into assigned_count
    from public.projekt_wuensche
    where zugeteiltes_projekt = old.id;
  if new.max_capacity < assigned_count then
    raise exception 'Capacity cannot be lower than the current number of assigned students';
  end if;
  if new.halbjahr is distinct from old.halbjahr and assigned_count > 0 then
    raise exception 'A project with assigned students cannot be moved to another semester';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_project_capacity on public.projects;
create trigger guard_project_capacity
  before update of max_capacity, halbjahr on public.projects
  for each row execute function public.guard_project_capacity();

create or replace function public.reset_gts_school_year(p_confirmation text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.jwt() -> 'app_metadata' ->> 'role' is distinct from 'teacher' then
    raise exception 'Only school-authorized teachers can reset the school year';
  end if;
  if p_confirmation is distinct from 'SCHULJAHR ZURÜCKSETZEN' then
    raise exception 'Confirmation text does not match';
  end if;

  update public.gts_settings set election_open = false;
  delete from public.projekt_wuensche;
  delete from public.projects where status in ('pending', 'rejected');
  update public.projects set is_active = false where status = 'approved';
end;
$$;

revoke all on function public.reset_gts_school_year(text) from public, anon;
grant execute on function public.reset_gts_school_year(text) to authenticated;
