-- Automec fase 11: reportar a una persona y reputación del chofer.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0009_notificaciones.sql.

-- ---------------------------------------------------------------------------
-- Reportes: cualquiera de las dos partes de un servicio puede avisar de un problema
-- ---------------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id),
  reported_id uuid not null references public.profiles (id),
  reason text not null check (char_length(reason) between 5 and 500),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (request_id, reporter_id)
);

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;

-- Cada quien ve los reportes que hizo; el administrador ve todos.
create policy "ver reportes" on public.reports
  for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_admin());

-- Reporta a la otra persona de un servicio ya aceptado (una vez por servicio).
create function public.report_user(request uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  driver uuid;
  provider uuid;
begin
  select r.driver_id, o.provider_id into driver, provider
  from public.service_requests r
  join public.offers o on o.id = r.accepted_offer_id
  where r.id = request;

  if me is null or driver is null or me not in (driver, provider) then
    raise exception 'NO_PERMITIDO';
  end if;

  insert into public.reports (request_id, reporter_id, reported_id, reason)
  values (request, me, case when me = driver then provider else driver end, btrim(reason));
end;
$$;

revoke execute on function public.report_user(uuid, text) from public, anon;
grant execute on function public.report_user(uuid, text) to authenticated;

create function public.admin_list_reports()
returns table (
  id uuid,
  created_at timestamptz,
  resolved boolean,
  reason text,
  reporter_name text,
  reporter_phone text,
  reported_id uuid,
  reported_name text,
  reported_phone text,
  reported_role public.user_role,
  reported_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  return query
    select
      r.id, r.created_at, r.resolved, r.reason,
      a.full_name, a.phone,
      b.id, b.full_name, b.phone, b.role,
      (select count(*) from public.reports x where x.reported_id = r.reported_id)
    from public.reports r
    join public.profiles a on a.id = r.reporter_id
    join public.profiles b on b.id = r.reported_id
    order by r.resolved, r.created_at desc
    limit 200;
end;
$$;

revoke execute on function public.admin_list_reports() from public, anon;
grant execute on function public.admin_list_reports() to authenticated;

create function public.admin_resolve_report(report uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  update public.reports set resolved = true where id = report;
end;
$$;

revoke execute on function public.admin_resolve_report(uuid) from public, anon;
grant execute on function public.admin_resolve_report(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Antes de ofertar, el proveedor ve también la calificación del chofer
-- ---------------------------------------------------------------------------
drop function public.request_driver_card(uuid);

create function public.request_driver_card(request uuid)
returns table (driver_id uuid, doc_types text[], has_photo boolean, rating_avg numeric, rating_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.doc_types,
    p.photo_path is not null,
    (select round(avg(g.stars), 2) from public.ratings g where g.ratee_id = p.id),
    (select count(*) from public.ratings g where g.ratee_id = p.id)
  from public.service_requests r
  join public.profiles p on p.id = r.driver_id
  where r.id = request
    and (public.can_offer_on(r.id) or public.has_offer_on(r.id));
$$;

revoke execute on function public.request_driver_card(uuid) from public, anon;
grant execute on function public.request_driver_card(uuid) to authenticated;
