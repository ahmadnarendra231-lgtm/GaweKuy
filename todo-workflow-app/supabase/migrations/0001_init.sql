-- To-Do Workflow — initial schema (Supabase / PostgreSQL)
-- Mirrors the local SQLite schema in lib/db.ts so the app can move to Supabase unchanged.
-- Owner-only access is enforced with row level security (PRD section 8).

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  app_type text not null check (app_type in ('web_app', 'mobile_app', 'game', 'automation')),
  tech_stack text not null default '',
  deadline date,
  phase_lock boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.phases (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  "order" integer not null,
  status text not null default 'pending' check (status in ('pending', 'in-progress', 'completed')),
  notes text not null default '',
  deadline date,
  prompt text not null default '',
  unique (project_id, "order")
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  phase_id uuid not null references public.phases(id) on delete cascade,
  title text not null,
  done boolean not null default false,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  "order" integer not null default 0,
  notes text not null default '',
  group_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  app_type text not null check (app_type in ('web_app', 'mobile_app', 'game', 'automation')),
  phase_name text not null,
  default_tasks jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, app_type, phase_name)
);

create index if not exists idx_projects_user on public.projects(user_id);
create index if not exists idx_phases_project on public.phases(project_id);
create index if not exists idx_tasks_phase on public.tasks(phase_id);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_activities_project on public.activities(project_id, created_at desc);

alter table public.projects enable row level security;
alter table public.phases enable row level security;
alter table public.tasks enable row level security;
alter table public.activities enable row level security;
alter table public.templates enable row level security;

-- projects: owner only
create policy "projects_select_own" on public.projects for select using (auth.uid() = user_id);
create policy "projects_insert_own" on public.projects for insert with check (auth.uid() = user_id);
create policy "projects_update_own" on public.projects for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "projects_delete_own" on public.projects for delete using (auth.uid() = user_id);

-- phases: reachable through an owned project
create policy "phases_select_own" on public.phases for select using (
  exists (select 1 from public.projects p where p.id = phases.project_id and p.user_id = auth.uid())
);
create policy "phases_insert_own" on public.phases for insert with check (
  exists (select 1 from public.projects p where p.id = phases.project_id and p.user_id = auth.uid())
);
create policy "phases_update_own" on public.phases for update using (
  exists (select 1 from public.projects p where p.id = phases.project_id and p.user_id = auth.uid())
);
create policy "phases_delete_own" on public.phases for delete using (
  exists (select 1 from public.projects p where p.id = phases.project_id and p.user_id = auth.uid())
);

-- tasks: reachable through phase -> project owner
create policy "tasks_select_own" on public.tasks for select using (
  exists (
    select 1 from public.phases ph join public.projects p on p.id = ph.project_id
    where ph.id = tasks.phase_id and p.user_id = auth.uid()
  )
);
create policy "tasks_insert_own" on public.tasks for insert with check (
  exists (
    select 1 from public.phases ph join public.projects p on p.id = ph.project_id
    where ph.id = tasks.phase_id and p.user_id = auth.uid()
  )
);
create policy "tasks_update_own" on public.tasks for update using (
  exists (
    select 1 from public.phases ph join public.projects p on p.id = ph.project_id
    where ph.id = tasks.phase_id and p.user_id = auth.uid()
  )
);
create policy "tasks_delete_own" on public.tasks for delete using (
  exists (
    select 1 from public.phases ph join public.projects p on p.id = ph.project_id
    where ph.id = tasks.phase_id and p.user_id = auth.uid()
  )
);

-- activities: reachable through an owned project
create policy "activities_select_own" on public.activities for select using (
  exists (select 1 from public.projects p where p.id = activities.project_id and p.user_id = auth.uid())
);
create policy "activities_insert_own" on public.activities for insert with check (
  user_id = auth.uid()
  and exists (select 1 from public.projects p where p.id = activities.project_id and p.user_id = auth.uid())
);
create policy "activities_delete_own" on public.activities for delete using (
  exists (select 1 from public.projects p where p.id = activities.project_id and p.user_id = auth.uid())
);

-- templates: global rows (user_id null) are readable by everyone, own rows are private
create policy "templates_select" on public.templates for select using (user_id is null or user_id = auth.uid());
create policy "templates_insert_own" on public.templates for insert with check (user_id = auth.uid());
create policy "templates_update_own" on public.templates for update using (user_id = auth.uid());
create policy "templates_delete_own" on public.templates for delete using (user_id = auth.uid());
