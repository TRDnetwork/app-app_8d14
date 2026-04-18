/*
  Audit log table with RLS and idempotent setup
*/
do $$ begin
  if not exists (select from pg_tables where schemaname = 'public' and tablename = 'app_8d14_audit_logs') then
    create table public.app_8d14_audit_logs (
      id uuid default gen_random_uuid() primary key,
      tenant_id uuid not null,
      user_id uuid not null,
      action text not null,
      entity text not null,
      entity_id text not null,
      details jsonb default '{}',
      created_at timestamptz default timezone('utc'::text, now()) not null
    );

    create index idx_app_8d14_audit_logs_tenant on public.app_8d14_audit_logs (tenant_id);
    create index idx_app_8d14_audit_logs_user on public.app_8d14_audit_logs (user_id);
    create index idx_app_8d14_audit_logs_action on public.app_8d14_audit_logs (action);
    create index idx_app_8d14_audit_logs_created_at on public.app_8d14_audit_logs (created_at);

    alter table public.app_8d14_audit_logs enable row level security;

    drop policy if exists "Owners read audit log" on public.app_8d14_audit_logs;
    create policy "Owners read audit log"
      on public.app_8d14_audit_logs for select
      using (tenant_id in (
        select tenant_id from public.app_8d14_profiles
        where user_id = auth.uid() and role = 'owner'
      ));

    drop policy if exists "Managers read audit log" on public.app_8d14_audit_logs;
    create policy "Managers read audit log"
      on public.app_8d14_audit_logs for select
      using (tenant_id in (
        select tenant_id from public.app_8d14_profiles
        where user_id = auth.uid() and role in ('manager', 'owner')
      ));

    alter publication supabase_realtime add table public.app_8d14_audit_logs;
  end if;
end $$;