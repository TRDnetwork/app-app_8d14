/*
  RPC: Calculate total hours and gross pay per staff member
*/
create or replace function public.calculate_payroll_hours(
  p_tenant_id uuid,
  p_start_date timestamptz,
  p_end_date timestamptz
)
returns table (
  staff_id uuid,
  name text,
  role text,
  hours numeric,
  hourly_rate numeric,
  gross_pay numeric
)
language sql
security definer
set search_path = public
as $$
  select
    s.staff_id,
    st.name,
    st.role,
    sum(extract(epoch from (sh.end_time - sh.start_time)) / 3600)::numeric(10,2) as hours,
    coalesce(st.hourly_rate, 15.00) as hourly_rate,
    sum(extract(epoch from (sh.end_time - sh.start_time)) / 3600) * coalesce(st.hourly_rate, 15.00) as gross_pay
  from app_8d14_shifts s
  join app_8d14_staff st on s.staff_id = st.id
  join app_8d14_shift_templates sh on s.template_id = sh.id
  where st.tenant_id = p_tenant_id
    and s.start_time >= p_start_date
    and s.end_time <= p_end_date
    and s.status = 'completed'
  group by s.staff_id, st.name, st.role, st.hourly_rate
  having sum(extract(epoch from (sh.end_time - sh.start_time)) / 3600) > 0;
$$;

grant execute on function public.calculate_payroll_hours(uuid, timestamptz, timestamptz) to authenticated;