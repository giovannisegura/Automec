-- Automec fase 12: preguntas por servicio, servicios nuevos, "no puedo llegar",
-- vencimiento automático, chat, foto del problema, cambio de precio y radio de trabajo.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0011_revision_manual_y_codigo_de_llegada.sql.

-- ---------------------------------------------------------------------------
-- Servicios nuevos
-- ---------------------------------------------------------------------------
insert into public.service_types (id, name, description, icon, sort_order) values
  ('electric', 'Electricista / escáner', 'Fallas eléctricas, luces del tablero y escaneo',   '⚡', 7),
  ('gas',      'Técnico GNV / GLP',      'Fallas del sistema de gas de tu vehículo',         '🔥', 8),
  ('rescue',   'Rescate',                'Vehículo atascado en arena, barro o cuneta',       '🚜', 9),
  ('moto',     'Moto o mototaxi',        'Auxilio mecánico o traslado de tu moto',           '🏍️', 10),
  ('driver',   'Chofer de reemplazo',    'Alguien con licencia maneja tu vehículo por ti',   '🙋', 11)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Respuestas propias de cada servicio y foto del problema
-- ---------------------------------------------------------------------------
-- details: lista de { "label": "Destino", "value": "Taller en Surquillo" }.
alter table public.service_requests
  add column details jsonb not null default '[]'
    check (jsonb_typeof(details) = 'array' and pg_column_size(details) <= 4000),
  add column photo_path text
    check (photo_path is null or (photo_path like driver_id::text || '/%' and char_length(photo_path) <= 200)),
  -- true cuando nadie la atendió a tiempo y se cerró sola.
  add column expired boolean not null default false,
  -- Cambio de precio que el proveedor propone al llegar; el chofer lo acepta o no.
  add column proposed_amount numeric(10, 2) check (proposed_amount > 0 and proposed_amount <= 99999),
  add column proposed_reason text not null default '' check (char_length(proposed_reason) <= 300);

grant insert (details, photo_path) on public.service_requests to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-photos', 'request-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- La foto del problema la ven: quien la subió, los proveedores que pueden ofertar
-- en esa solicitud o ya ofertaron, y el administrador.
create function public.can_see_request_photo(file text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select split_part(file, '/', 1) = (select auth.uid())::text
    or public.is_admin()
    or exists (
      select 1 from public.service_requests r
      where r.photo_path = file
        and (
          (r.status = 'open' and public.is_approved_provider_for(r.service_type_id))
          or public.has_offer_on(r.id)
        )
    );
$$;

revoke execute on function public.can_see_request_photo(text) from public, anon;
grant execute on function public.can_see_request_photo(text) to authenticated;

create policy "subir foto del problema" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'request-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "borrar foto del problema" on storage.objects
  for delete to authenticated
  using (bucket_id = 'request-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "ver foto del problema" on storage.objects
  for select to authenticated
  using (bucket_id = 'request-photos' and public.can_see_request_photo(name));

-- ---------------------------------------------------------------------------
-- Documentos nuevos del proveedor (cada servicio muestra los que le corresponden)
-- ---------------------------------------------------------------------------
alter table public.provider_documents drop constraint provider_documents_doc_type_check;
alter table public.provider_documents add constraint provider_documents_doc_type_check check (
  doc_type in (
    'dni_front', 'dni_back', 'selfie', 'license', 'vehicle_card', 'soat', 'vehicle_photo', 'ruc',
    'tech_review', 'workshop'
  )
);

-- ---------------------------------------------------------------------------
-- Radio de trabajo del proveedor
-- ---------------------------------------------------------------------------
alter table public.providers
  add column radius_km int check (radius_km between 1 and 500),
  -- Cuántas veces soltó un trabajo ya aceptado (lo ve el administrador).
  add column release_count int not null default 0;

grant update (radius_km) on public.providers to authenticated;

create function public.km_between(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select 6371 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

-- Los avisos pueden ir por un canal más insistente (solicitudes nuevas).
create or replace function public.push(recipients uuid[], title text, body text, data jsonb default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  batch jsonb;
begin
  for batch in
    select jsonb_agg(jsonb_build_object(
      'to', numbered.token, 'title', title, 'body', body, 'data', data,
      'sound', 'default', 'priority', 'high', 'channelId', coalesce(data ->> 'channel', 'default')
    ))
    from (
      select t.token, (row_number() over (order by t.token) - 1) / 100 as chunk
      from public.push_tokens t
      where t.user_id = any (recipients)
    ) numbered
    group by numbered.chunk
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := batch,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  end loop;
exception when others then
  -- Si el aviso no sale, el servicio sigue su curso.
  null;
end;
$$;

-- Avisa de una solicitud abierta a los proveedores de ese servicio que estén dentro de su radio.
create function public.announce_request(req public.service_requests, skip uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  service_name text;
  who uuid[];
begin
  select st.name into service_name from public.service_types st where st.id = req.service_type_id;
  select array_agg(p.id) into who
  from public.providers p
  join public.provider_services ps on ps.provider_id = p.id
  where ps.service_type_id = req.service_type_id
    and p.verification_status = 'approved'
    and p.is_available
    and p.id is distinct from skip
    and (
      p.radius_km is null or p.lat is null or p.lng is null
      or public.km_between(p.lat, p.lng, req.lat, req.lng) <= p.radius_km
    );
  if who is not null then
    perform public.push(
      who,
      'Nueva solicitud: ' || coalesce(service_name, 'auxilio'),
      coalesce(nullif(req.address, ''), 'Toca para ver y enviar tu oferta.'),
      jsonb_build_object('url', '/provider/request/' || req.id, 'channel', 'solicitudes')
    );
  end if;
end;
$$;

revoke execute on function public.announce_request(public.service_requests, uuid) from public, anon, authenticated;

create or replace function public.notify_new_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.announce_request(new);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- "No puedo llegar": el proveedor suelta el trabajo y la solicitud vuelve a abrirse
-- ---------------------------------------------------------------------------
create function public.provider_release(request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  req public.service_requests;
begin
  select r.* into req
  from public.service_requests r
  join public.offers o on o.id = r.accepted_offer_id
  where r.id = request and o.provider_id = me and r.status in ('accepted', 'en_route')
  for update of r;

  if req.id is null then
    raise exception 'NO_SE_PUEDE_SOLTAR';
  end if;

  update public.service_requests
    set status = 'open', accepted_offer_id = null, code_verified = null, updated_at = now()
    where id = req.id
    returning * into req;
  update public.offers set status = 'withdrawn' where request_id = req.id and provider_id = me;
  -- Las demás ofertas vuelven a estar disponibles para el chofer.
  update public.offers set status = 'pending' where request_id = req.id and status = 'rejected';
  delete from public.request_codes where request_id = req.id;
  update public.providers set release_count = release_count + 1 where id = me;

  perform public.push(
    array[req.driver_id],
    'Tu proveedor no puede llegar',
    'Tu solicitud volvió a abrirse: elige otra oferta o espera nuevas.',
    jsonb_build_object('url', '/driver/request/' || req.id)
  );
  perform public.announce_request(req, me);
end;
$$;

-- El proveedor retira una oferta que aún no fue aceptada (puede enviar otra).
create function public.withdraw_offer(offer uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.offers
    where id = offer and provider_id = (select auth.uid()) and status = 'pending';
  if not found then
    raise exception 'OFERTA_NO_DISPONIBLE';
  end if;
end;
$$;

revoke execute on function public.provider_release(uuid) from public, anon;
revoke execute on function public.withdraw_offer(uuid) from public, anon;
grant execute on function public.provider_release(uuid) to authenticated;
grant execute on function public.withdraw_offer(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Vencimiento: nada queda abierto para siempre
-- ---------------------------------------------------------------------------
-- · Abierta 3 horas sin elegir oferta -> se cierra.
-- · Aceptada o en camino 12 horas sin avanzar -> se cierra.
-- · "Trabajando" 48 horas -> se da por terminada (para que el chofer pueda pedir de nuevo).
create function public.expire_stale_requests()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  req public.service_requests;
begin
  for req in
    update public.service_requests
      set status = 'cancelled', expired = true, updated_at = now()
      where (status = 'open' and updated_at < now() - interval '3 hours')
         or (status in ('accepted', 'en_route') and updated_at < now() - interval '12 hours')
      returning *
  loop
    update public.offers set status = 'rejected' where request_id = req.id and status = 'pending';
    perform public.push(
      array[req.driver_id],
      'Tu solicitud venció',
      'Pasó mucho tiempo sin que se concrete. Si aún necesitas ayuda, pídela de nuevo.',
      jsonb_build_object('url', '/driver/request/' || req.id)
    );
  end loop;

  update public.service_requests
    set status = 'completed', updated_at = now()
    where status = 'in_progress' and updated_at < now() - interval '48 hours';

  -- Limpieza para que el servidor no se llene: los mensajes y la referencia a la foto
  -- del problema solo sirven durante el servicio (se guardan 30 días por si hay un reclamo).
  delete from public.messages m
    using public.service_requests r
    where r.id = m.request_id
      and r.status in ('completed', 'cancelled')
      and r.updated_at < now() - interval '30 days';
  update public.service_requests
    set photo_path = null
    where photo_path is not null
      and status in ('completed', 'cancelled')
      and updated_at < now() - interval '7 days';
end;
$$;

revoke execute on function public.expire_stale_requests() from public, anon;
grant execute on function public.expire_stale_requests() to authenticated;

-- Si el servidor lo permite, se revisa solo cada 10 minutos. Si no, la app lo pide al abrirse.
do $$
begin
  create extension if not exists pg_cron;
  execute $cron$select cron.schedule('automec-vencimientos', '*/10 * * * *', 'select public.expire_stale_requests()')$cron$;
exception when others then
  raise notice 'Sin pg_cron: el vencimiento lo dispara la app.';
end;
$$;

-- ---------------------------------------------------------------------------
-- Datos para decidir: cuántos proveedores hay y cuánto se suele pagar
-- ---------------------------------------------------------------------------
create function public.providers_available(service text)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.providers p
  join public.provider_services ps on ps.provider_id = p.id
  where ps.service_type_id = service and p.verification_status = 'approved' and p.is_available;
$$;

-- Rango de lo pagado en servicios reales de los últimos 6 meses (solo con 5 o más).
create function public.price_reference(service text)
returns table (low numeric, high numeric, total int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    round(percentile_cont(0.2) within group (order by o.amount)::numeric, 0),
    round(percentile_cont(0.8) within group (order by o.amount)::numeric, 0),
    count(*)::int
  from public.service_requests r
  join public.offers o on o.id = r.accepted_offer_id
  where r.service_type_id = service
    and r.status = 'completed'
    and r.created_at > now() - interval '180 days'
  having count(*) >= 5;
$$;

-- Opiniones escritas sobre un proveedor (sin decir quién las escribió).
create function public.provider_reviews(provider uuid)
returns table (stars int, comment text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select g.stars, g.comment, g.created_at
  from public.ratings g
  where g.ratee_id = provider
    and g.comment <> ''
    and (provider = (select auth.uid()) or public.driver_has_offer_from(provider) or public.is_admin())
  order by g.created_at desc
  limit 10;
$$;

revoke execute on function public.providers_available(text) from public, anon;
revoke execute on function public.price_reference(text) from public, anon;
revoke execute on function public.provider_reviews(uuid) from public, anon;
grant execute on function public.providers_available(text) to authenticated;
grant execute on function public.price_reference(text) to authenticated;
grant execute on function public.provider_reviews(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Chat entre el chofer y el proveedor elegido
-- ---------------------------------------------------------------------------
create table public.messages (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.service_requests (id) on delete cascade,
  sender_id uuid not null references public.profiles (id),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create index messages_request_idx on public.messages (request_id, id);

-- ¿Soy el chofer o el proveedor elegido de esta solicitud?
create function public.is_request_party(request uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.service_requests r
    left join public.offers o on o.id = r.accepted_offer_id
    where r.id = request
      and (select auth.uid()) in (r.driver_id, o.provider_id)
  );
$$;

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;

create policy "ver el chat de mi servicio" on public.messages
  for select to authenticated using (public.is_request_party(request_id));

create function public.send_message(request uuid, body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  driver uuid;
  provider uuid;
  clean text := btrim(coalesce(body, ''));
begin
  select r.driver_id, o.provider_id into driver, provider
  from public.service_requests r
  join public.offers o on o.id = r.accepted_offer_id
  where r.id = request and r.status in ('accepted', 'en_route', 'in_progress');

  if driver is null or me is null or me not in (driver, provider) then
    raise exception 'CHAT_NO_DISPONIBLE';
  end if;
  if clean = '' or char_length(clean) > 500 then
    raise exception 'MENSAJE_INVALIDO';
  end if;

  insert into public.messages (request_id, sender_id, body) values (request, me, clean);

  perform public.push(
    array[case when me = driver then provider else driver end],
    'Mensaje nuevo',
    left(clean, 120),
    jsonb_build_object(
      'url', case when me = driver then '/provider/request/' else '/driver/request/' end || request
    )
  );
end;
$$;

revoke execute on function public.is_request_party(uuid) from public, anon;
revoke execute on function public.send_message(uuid, text) from public, anon;
grant execute on function public.is_request_party(uuid) to authenticated;
grant execute on function public.send_message(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Cambio de precio al llegar: solo vale si el chofer lo acepta
-- ---------------------------------------------------------------------------
create function public.propose_price(request uuid, new_amount numeric, why text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  driver uuid;
begin
  if new_amount is null or new_amount <= 0 or new_amount > 99999 or char_length(btrim(coalesce(why, ''))) < 5 then
    raise exception 'PROPUESTA_INVALIDA';
  end if;

  update public.service_requests r
    set proposed_amount = round(new_amount, 2), proposed_reason = left(btrim(why), 300)
    from public.offers o
    where r.id = request
      and o.id = r.accepted_offer_id
      and o.provider_id = (select auth.uid())
      and r.status = 'in_progress'
    returning r.driver_id into driver;

  if driver is null then
    raise exception 'NO_SE_PUEDE_PROPONER';
  end if;

  perform public.push(
    array[driver],
    'Te proponen cambiar el precio',
    'Nuevo precio: S/ ' || to_char(round(new_amount, 2), 'FM999990.00') || '. Tú decides si lo aceptas.',
    jsonb_build_object('url', '/driver/request/' || request)
  );
end;
$$;

create function public.answer_price(request uuid, accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  req public.service_requests;
  provider uuid;
begin
  select r.* into req
  from public.service_requests r
  where r.id = request and r.driver_id = (select auth.uid())
    and r.status = 'in_progress' and r.proposed_amount is not null
  for update;

  if req.id is null then
    raise exception 'SIN_PROPUESTA';
  end if;

  if accept then
    update public.offers set amount = req.proposed_amount where id = req.accepted_offer_id;
  end if;
  update public.service_requests
    set proposed_amount = null, proposed_reason = '' where id = req.id;

  select o.provider_id into provider from public.offers o where o.id = req.accepted_offer_id;
  perform public.push(
    array[provider],
    case when accept then 'El chofer aceptó el nuevo precio' else 'El chofer no aceptó el nuevo precio' end,
    case when accept then 'Puedes continuar con el trabajo.' else 'Sigue valiendo el precio acordado.' end,
    jsonb_build_object('url', '/provider/request/' || req.id)
  );
end;
$$;

revoke execute on function public.propose_price(uuid, numeric, text) from public, anon;
revoke execute on function public.answer_price(uuid, boolean) from public, anon;
grant execute on function public.propose_price(uuid, numeric, text) to authenticated;
grant execute on function public.answer_price(uuid, boolean) to authenticated;
