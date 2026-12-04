-- Automec fase 2: solicitar un servicio, ofertar, aceptar y avanzar el servicio.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> pegar -> Run),
-- después de 0001_init.sql.

-- ---------------------------------------------------------------------------
-- Un chofer solo puede tener una solicitud activa a la vez
-- ---------------------------------------------------------------------------
create unique index service_requests_one_active_per_driver
  on public.service_requests (driver_id)
  where status in ('open', 'accepted', 'en_route', 'in_progress');

alter table public.service_requests
  add constraint service_requests_lat_range check (lat between -90 and 90),
  add constraint service_requests_lng_range check (lng between -180 and 180);

alter table public.offers
  add constraint offers_amount_max check (amount <= 99999),
  add constraint offers_eta_max check (eta_minutes <= 600);

-- ---------------------------------------------------------------------------
-- Quién puede ver a quién
-- ---------------------------------------------------------------------------

-- ¿Este proveedor me envió una oferta a mí (chofer)?
create function public.driver_has_offer_from(provider uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.offers o
    join public.service_requests r on r.id = o.request_id
    where o.provider_id = provider and r.driver_id = (select auth.uid())
  );
$$;

-- ¿Esta persona es mi contraparte en un servicio ya aceptado?
-- (el chofer para el proveedor elegido, o el proveedor elegido para el chofer)
create function public.is_counterparty(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.service_requests r
    join public.offers o on o.id = r.accepted_offer_id
    where (r.driver_id = (select auth.uid()) and o.provider_id = person)
       or (o.provider_id = (select auth.uid()) and r.driver_id = person)
  );
$$;

revoke execute on function public.driver_has_offer_from(uuid) from public, anon;
revoke execute on function public.is_counterparty(uuid) from public, anon;
grant execute on function public.driver_has_offer_from(uuid) to authenticated;
grant execute on function public.is_counterparty(uuid) to authenticated;

-- El chofer ve el negocio de quienes le ofertaron.
create policy "chofer ve proveedores que le ofertaron" on public.providers
  for select to authenticated using (public.driver_has_offer_from(id));

-- Nombre y teléfono solo se comparten cuando la oferta ya fue aceptada.
create policy "ver a mi contraparte" on public.profiles
  for select to authenticated using (public.is_counterparty(id));

-- ---------------------------------------------------------------------------
-- Acciones (se hacen con funciones para que las reglas no se puedan saltar)
-- ---------------------------------------------------------------------------

-- El chofer acepta una oferta: las demás quedan rechazadas.
create function public.accept_offer(offer uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  req public.service_requests;
begin
  select r.* into req
  from public.service_requests r
  join public.offers o on o.request_id = r.id
  where o.id = offer and o.status = 'pending'
  for update of r;

  if req.id is null or req.driver_id <> (select auth.uid()) then
    raise exception 'OFERTA_NO_DISPONIBLE';
  end if;
  if req.status <> 'open' then
    raise exception 'SOLICITUD_NO_ABIERTA';
  end if;

  update public.offers
    set status = case when id = offer then 'accepted' else 'rejected' end::public.offer_status
    where request_id = req.id and status = 'pending';

  update public.service_requests
    set status = 'accepted', accepted_offer_id = offer, updated_at = now()
    where id = req.id;
end;
$$;

-- El chofer cancela su solicitud (mientras el trabajo no haya empezado).
create function public.cancel_request(request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.service_requests
    set status = 'cancelled', updated_at = now()
    where id = request
      and driver_id = (select auth.uid())
      and status in ('open', 'accepted', 'en_route');

  if not found then
    raise exception 'NO_SE_PUEDE_CANCELAR';
  end if;

  update public.offers
    set status = 'rejected'
    where request_id = request and status = 'pending';
end;
$$;

-- El proveedor elegido avanza el servicio: en camino -> trabajando -> completado.
create function public.advance_request(request uuid, new_status public.request_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.service_requests r
    set status = new_status, updated_at = now()
    from public.offers o
    where r.id = request
      and o.id = r.accepted_offer_id
      and o.provider_id = (select auth.uid())
      and (
        (r.status = 'accepted' and new_status = 'en_route')
        or (r.status = 'en_route' and new_status = 'in_progress')
        or (r.status = 'in_progress' and new_status = 'completed')
      );

  if not found then
    raise exception 'CAMBIO_DE_ESTADO_NO_PERMITIDO';
  end if;
end;
$$;

revoke execute on function public.accept_offer(uuid) from public, anon;
revoke execute on function public.cancel_request(uuid) from public, anon;
revoke execute on function public.advance_request(uuid, public.request_status) from public, anon;
grant execute on function public.accept_offer(uuid) to authenticated;
grant execute on function public.cancel_request(uuid) to authenticated;
grant execute on function public.advance_request(uuid, public.request_status) to authenticated;
