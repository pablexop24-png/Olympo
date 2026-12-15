-- ============ TABLAS ============

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  muscle_group text not null
    check (muscle_group in ('chest','back','legs','shoulders','arms','core')),
  image_url text,
  created_at timestamptz not null default now()
);

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.routine_exercises (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.routines(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  position int not null default 0,
  sets int not null default 3 check (sets > 0),
  reps int not null default 10 check (reps > 0)
);

create table public.week_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_date date not null,
  title text not null,
  type text not null default 'general' check (type in ('gym','general')),
  completed boolean not null default false,
  routine_id uuid references public.routines(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_date date not null,
  routine_id uuid references public.routines(id) on delete set null,
  task_id uuid references public.week_tasks(id) on delete set null,
  muscle_groups text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.muscle_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  muscle_group text not null
    check (muscle_group in ('chest','back','legs','shoulders','arms','core')),
  points int not null default 0,
  primary key (user_id, muscle_group)
);

-- ============ ÍNDICES (consultas frecuentes + claves foráneas) ============

create index routines_user_id_idx on public.routines (user_id);
create index routine_exercises_routine_id_idx on public.routine_exercises (routine_id);
create index routine_exercises_exercise_id_idx on public.routine_exercises (exercise_id);
create index week_tasks_user_date_idx on public.week_tasks (user_id, task_date);
create index week_tasks_routine_id_idx on public.week_tasks (routine_id);
create index workout_sessions_user_date_idx on public.workout_sessions (user_id, session_date);
create index workout_sessions_routine_id_idx on public.workout_sessions (routine_id);
create index workout_sessions_task_id_idx on public.workout_sessions (task_id);

-- ============ PERFIL AUTOMÁTICO AL REGISTRARSE ============

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(new.email, '@', 1)
    )
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ PERMISOS DATA API ============

revoke all on public.profiles, public.exercises, public.routines,
  public.routine_exercises, public.week_tasks, public.workout_sessions,
  public.muscle_progress from anon;

grant select on public.exercises to authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.routines,
  public.routine_exercises,
  public.week_tasks,
  public.workout_sessions,
  public.muscle_progress
to authenticated;

-- ============ SEGURIDAD (RLS) ============

alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.routines enable row level security;
alter table public.routine_exercises enable row level security;
alter table public.week_tasks enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.muscle_progress enable row level security;

-- Perfil: solo el dueño
create policy "profiles_own" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Ejercicios: todos los usuarios logueados pueden leer (catálogo común)
create policy "exercises_read" on public.exercises
  for select to authenticated
  using (true);

-- Tablas del usuario
create policy "routines_own" on public.routines
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "week_tasks_own" on public.week_tasks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "sessions_own" on public.workout_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "muscle_progress_own" on public.muscle_progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- routine_exercises: permitido si la rutina es del usuario
create policy "routine_exercises_own" on public.routine_exercises
  for all to authenticated
  using (
    exists (
      select 1 from public.routines r
      where r.id = routine_id and r.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.routines r
      where r.id = routine_id and r.user_id = (select auth.uid())
    )
  );

-- ============ FUNCIÓN: MARCAR GYM COMO COMPLETADO ============
-- Contrato entre Dev A y Dev B. A la llama, B usa lo que genera.

create or replace function public.complete_gym_task(p_task_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_task public.week_tasks;
  v_session_id uuid;
  v_groups text[];
  v_group text;
begin
  if v_user_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  select * into v_task
  from public.week_tasks
  where id = p_task_id and user_id = v_user_id;

  if not found then
    raise exception 'Tarea no encontrada';
  end if;

  if v_task.type <> 'gym' then
    raise exception 'La tarea no es de tipo gym';
  end if;

  if v_task.completed then
    raise exception 'La tarea ya estaba completada';
  end if;

  if v_task.routine_id is not null then
    select coalesce(array_agg(distinct e.muscle_group), '{}') into v_groups
    from public.routine_exercises re
    join public.exercises e on e.id = re.exercise_id
    where re.routine_id = v_task.routine_id;
  else
    v_groups := '{}';
  end if;

  update public.week_tasks
  set completed = true
  where id = p_task_id and user_id = v_user_id;

  insert into public.workout_sessions (user_id, session_date, routine_id, task_id, muscle_groups)
  values (v_user_id, v_task.task_date, v_task.routine_id, p_task_id, v_groups)
  returning id into v_session_id;

  foreach v_group in array v_groups loop
    insert into public.muscle_progress (user_id, muscle_group, points)
    values (v_user_id, v_group, 1)
    on conflict (user_id, muscle_group)
    do update set points = public.muscle_progress.points + 1;
  end loop;

  return v_session_id;
end;
$$;

revoke execute on function public.complete_gym_task(uuid) from public, anon;
grant execute on function public.complete_gym_task(uuid) to authenticated;
