/*
  This migration sets up the data import/export pipeline for ShiftPilot.
  - Jobs table for async processing
  - RLS policies with tenant isolation
  - Idempotent structure using DO blocks
*/

do $$ begin
  if not exists (select from pg_tables where schemaname = 'public' and tablename = 'app_8d14_jobs') then
    create table public.app_8d14_jobs (
      id uuid default gen_random_uuid() primary key,
      tenant_id uuid not null,
      file_url text not null,
      file_type text check (file_type in ('csv', 'json')) not null,
      entity text check (entity in ('shifts', 'staff')) not null,
      status text check (status in ('pending', 'processing', 'completed', 'failed')) default 'pending',
      error_message text,
      created_at timestamptz default timezone('utc'::text, now()) not null,
      updated_at timestamptz default timezone('utc'::text, now()) not null
    );

    -- Indexes
    create index idx_app_8d14_jobs_tenant_id on public.app_8d14_jobs (tenant_id);
    create index idx_app_8d14_jobs_status on public.app_8d14_jobs (status);
    create index idx_app_8d14_jobs_created_at on public.app_8d14_jobs (created_at);

    -- RLS
    alter table public.app_8d14_jobs enable row level security;

    drop policy if exists "Owner can view jobs" on public.app_8d14_jobs;
    create policy "Owner can view jobs"
      on public.app_8d14_jobs for select
      using (tenant_id in (
        select id from public.app_8d14_tenants t
        join public.app_8d14_profiles p on p.tenant_id = t.id
        where p.user_id = auth.uid() and p.role = 'owner'
      ));

    drop policy if exists "Managers can view jobs" on public.app_8d14_jobs;
    create policy "Managers can view jobs"
      on public.app_8d14_jobs for select
      using (tenant_id in (
        select tenant_id from public.app_8d14_profiles
        where user_id = auth.uid() and role in ('manager', 'owner')
      ));

    drop policy if exists "Insert job" on public.app_8d14_jobs;
    create policy "Insert job"
      on public.app_8d14_jobs for insert
      with check (tenant_id in (
        select tenant_id from public.app_8d14_profiles
        where user_id = auth.uid() and role in ('manager', 'owner')
      ));

    -- Add to replication
    alter publication supabase_realtime add table public.app_8d14_jobs;
  end if;
end $$;

-- Trigger to update updated_at
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$ language plpgsql;

do $$ begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'set_public_app_8d14_jobs_updated_at'
  ) then
    create trigger set_public_app_8d14_jobs_updated_at
      before update on public.app_8d14_jobs
      for each row
      execute function public.handle_updated_at();
  end if;
end $$;