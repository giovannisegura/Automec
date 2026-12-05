-- Automec fase 15: candado contra los tratos por fuera de la app.
-- · Bloqueo de cuentas por DNI y celular (quien es bloqueado no puede volver a registrarse).
-- · Foto del DNI obligatoria para pedir u ofertar.
-- · Nadie puede pasar su teléfono antes de que se acepte una oferta.
-- · Motivo de cancelación y alertas de cancelaciones sospechosas.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0013_dni_declaraciones_y_reclamos.sql.

-- ---------------------------------------------------------------------------
-- Bloqueos
-- ---------------------------------------------------------------------------
alter table public.profiles add column banned_at timestamptz;

-- El motivo y las listas negras no los ve nadie más que el administrador (por funciones).
create table public.bans (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  reason text not null default '',
  created_at timestamptz not null default now()
);
create table public.banned_ids (
  doc_number text primary key,
  reason text not null default '',
  created_at timestamptz not null default now()
);
create table public.banned_phones (
  phone text primary key,
  created_at timestamptz not null default now()
);

alter table public.bans enable row level security;
alter table public.banned_ids enable row level security;
alter table public.banned_phones enable row level security;
revoke all on public.bans, public.banned_ids, public.banned_phones from anon, authenticated;

-- Los últimos 9 dígitos de un celular (sin +51, espacios ni guiones).
create function public.phone_key(phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 9);
$$;

-- Registrar el DNI: ahora también rechaza documentos y celulares bloqueados.
create or replace function public.set_identity(doc text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  my_role public.user_role;
  my_phone text;
  clean text := regexp_replace(coalesce(doc, ''), '\D', '', 'g');
begin
  select p.role, public.phone_key(p.phone) into my_role, my_phone
  from public.profiles p where p.id = me and p.deleted_at is null;
  if my_role is null then
    raise exception 'PERFIL_NO_ENCONTRADO';
  end if;
  if clean !~ '^[0-9]{8,9}$' then
    raise exception 'DOCUMENTO_INVALIDO';
  end if;
  if exists (select 1 from public.banned_ids b where b.doc_number = clean)
    or exists (select 1 from public.banned_phones b where b.phone = my_phone and char_length(my_phone) = 9)
  then
    raise exception 'DOCUMENTO_BLOQUEADO';
  end if;
  -- Un mismo documento no puede tener dos cuentas del mismo tipo.
  if exists (
    select 1 from public.identities i
    join public.profiles p on p.id = i.user_id
    where i.doc_number = clean and i.user_id <> me and p.role = my_role and p.deleted_at is null
  ) then
    raise exception 'DOCUMENTO_EN_USO';
  end if;

  insert into public.identities (user_id, doc_number) values (me, clean)
  on conflict (user_id) do nothing;
  update public.profiles set has_id = true where id = me;
end;
$$;

-- ---------------------------------------------------------------------------
-- Alertas: señales de que alguien quiere arreglar por fuera
-- ---------------------------------------------------------------------------
create table public.flags (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  request_id uuid references public.service_requests (id) on delete cascade,
  kind text not null,
  detail text not null default '' check (char_length(detail) <= 300),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, request_id, kind)
);
create index flags_open on public.flags (resolved, created_at desc);

alter table public.flags enable row level security;
revoke all on public.flags from anon, authenticated;

create function public.add_flag(person uuid, request uuid, kind text, detail text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.flags (user_id, request_id, kind, detail)
  values (person, request, kind, left(detail, 300))
  on conflict do nothing;
$$;

revoke execute on function public.add_flag(uuid, uuid, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Quién puede pedir y ofertar: sin bloqueo, con DNI registrado, foto propia y foto del DNI
-- ---------------------------------------------------------------------------
create function public.can_operate()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.deleted_at is null
      and p.banned_at is null
      and p.has_id
      and p.photo_path is not null
      and (
        exists (select 1 from public.driver_documents d where d.driver_id = p.id and d.doc_type = 'dni_front')
        or exists (select 1 from public.provider_documents d where d.provider_id = p.id and d.doc_type = 'dni_front')
      )
  );
$$;

-- ¿La solicitud es de alguien con mi mismo DNI? (nadie se atiende ni se califica a sí mismo)
create function public.is_own_request(request uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.service_requests r
    join public.identities theirs on theirs.user_id = r.driver_id
    join public.identities mine on mine.user_id = (select auth.uid())
    where r.id = request and theirs.doc_number = mine.doc_number
  );
$$;

revoke execute on function public.can_operate() from public, anon;
revoke execute on function public.is_own_request(uuid) from public, anon;
grant execute on function public.can_operate() to authenticated;
grant execute on function public.is_own_request(uuid) to authenticated;

drop policy "chofer crea solicitud" on public.service_requests;
create policy "chofer crea solicitud" on public.service_requests
  for insert to authenticated with check (
    driver_id = (select auth.uid())
    and public.can_operate()
    and exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'driver'
    )
  );

drop policy "proveedor crea oferta" on public.offers;
create policy "proveedor crea oferta" on public.offers
  for insert to authenticated with check (
    provider_id = (select auth.uid())
    and public.can_offer_on(request_id)
    and public.can_operate()
    and not public.is_own_request(request_id)
  );

-- ---------------------------------------------------------------------------
-- Nada de teléfonos antes de tiempo: el contacto se comparte solo al aceptar una oferta
-- ---------------------------------------------------------------------------
create function public.has_phone(content text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(content, '') ~ '9[\s.\-]*(\d[\s.\-]*){8}';
$$;

create function public.no_phone_in_request()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.has_phone(new.description) or public.has_phone(new.vehicle)
    or public.has_phone(new.address) or public.has_phone(new.details::text)
  then
    raise exception 'SIN_TELEFONOS';
  end if;
  return new;
end;
$$;

create function public.no_phone_in_offer()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.has_phone(new.note) then
    raise exception 'SIN_TELEFONOS';
  end if;
  return new;
end;
$$;

create function public.no_phone_in_business()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.has_phone(new.business_name) then
    -- Al registrarse solo se limpia (para no trabar el registro); al editar se rechaza.
    if tg_op = 'INSERT' then
      new.business_name := btrim(regexp_replace(new.business_name, '9[\s.\-]*(\d[\s.\-]*){8}', '', 'g'));
    else
      raise exception 'SIN_TELEFONOS';
    end if;
  end if;
  return new;
end;
$$;

create trigger no_phone before insert on public.service_requests
  for each row execute function public.no_phone_in_request();
create trigger no_phone before insert or update of note on public.offers
  for each row execute function public.no_phone_in_offer();
create trigger no_phone before insert or update of business_name on public.providers
  for each row execute function public.no_phone_in_business();

-- ---------------------------------------------------------------------------
-- Cancelar con motivo; se anota en qué momento y qué tan cerca estaba el proveedor
-- ---------------------------------------------------------------------------
alter table public.service_requests
  add column cancel_reason text not null default '' check (char_length(cancel_reason) <= 200),
  add column cancel_stage text,
  add column cancel_distance_m integer;

drop function public.cancel_request(uuid);
create function public.cancel_request(request uuid, reason text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  req public.service_requests;
  why text := left(btrim(coalesce(reason, '')), 200);
  provider uuid;
  plat double precision;
  plng double precision;
  seen timestamptz;
  meters integer;
  earlier integer;
begin
  select r.* into req
  from public.service_requests r
  where r.id = request and r.driver_id = me and r.status in ('open', 'accepted', 'en_route')
  for update;

  if req.id is null then
    raise exception 'NO_SE_PUEDE_CANCELAR';
  end if;

  if req.accepted_offer_id is not null then
    select o.provider_id, p.lat, p.lng, p.location_updated_at into provider, plat, plng, seen
    from public.offers o
    join public.providers p on p.id = o.provider_id
    where o.id = req.accepted_offer_id;
    if plat is not null and seen > now() - interval '30 minutes' then
      meters := round(public.km_between(plat, plng, req.lat, req.lng) * 1000);
    end if;
  end if;

  update public.service_requests
    set status = 'cancelled', updated_at = now(),
        cancel_reason = why, cancel_stage = req.status::text, cancel_distance_m = meters
    where id = req.id;

  update public.offers
    set status = 'rejected'
    where request_id = request and status = 'pending';

  if provider is null then
    return;
  end if;

  -- El chofer avisa que le pidieron cancelar o pagar por fuera: queda como reporte.
  if why ilike '%por fuera%' then
    insert into public.reports (request_id, reporter_id, reported_id, reason)
    values (req.id, me, provider, why)
    on conflict do nothing;
    perform public.add_flag(provider, req.id, 'pidio_fuera', 'El chofer canceló y avisó: ' || why);
  end if;

  -- Cancelar cuando el proveedor ya llegó es la forma clásica de arreglar por fuera.
  if meters is not null and meters <= 300 then
    if why not ilike '%por fuera%' then
      perform public.add_flag(me, req.id, 'cancelo_cerca',
        'Canceló con el proveedor a ' || meters || ' m. Motivo: ' || coalesce(nullif(why, ''), 'no dio'));
    end if;
    perform public.add_flag(provider, req.id, 'cancelo_cerca',
      'El chofer canceló cuando estaba a ' || meters || ' m.');
  end if;

  -- La misma pareja ya tuvo otra cancelación después de aceptar.
  select count(*) into earlier
  from public.service_requests r
  join public.offers o on o.id = r.accepted_offer_id
  where r.driver_id = me and o.provider_id = provider and r.status = 'cancelled'
    and r.cancel_stage in ('accepted', 'en_route') and r.id <> req.id;
  if earlier > 0 then
    perform public.add_flag(me, req.id, 'pareja_repite',
      'Ya suma ' || (earlier + 1) || ' cancelaciones con el mismo proveedor.');
    perform public.add_flag(provider, req.id, 'pareja_repite',
      'Ya suma ' || (earlier + 1) || ' cancelaciones con el mismo chofer.');
  end if;

  -- Chofer que cancela muchas veces después de aceptar una oferta.
  select count(*) into earlier
  from public.service_requests r
  where r.driver_id = me and r.status = 'cancelled' and r.cancel_stage in ('accepted', 'en_route')
    and r.updated_at > now() - interval '30 days';
  if earlier >= 3 then
    perform public.add_flag(me, req.id, 'cancela_mucho',
      earlier || ' cancelaciones después de aceptar una oferta en 30 días.');
  end if;
end;
$$;

revoke execute on function public.cancel_request(uuid, text) from public, anon;
grant execute on function public.cancel_request(uuid, text) to authenticated;

-- "No puedo llegar": igual que antes, pero deja alerta si el proveedor ya estaba en el lugar
-- o si suelta trabajos muy seguido.
create or replace function public.provider_release(request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  req public.service_requests;
  plat double precision;
  plng double precision;
  seen timestamptz;
  meters integer;
  total integer;
begin
  select r.* into req
  from public.service_requests r
  join public.offers o on o.id = r.accepted_offer_id
  where r.id = request and o.provider_id = me and r.status in ('accepted', 'en_route')
  for update of r;

  if req.id is null then
    raise exception 'NO_SE_PUEDE_SOLTAR';
  end if;

  select p.lat, p.lng, p.location_updated_at into plat, plng, seen
  from public.providers p where p.id = me;
  if plat is not null and seen > now() - interval '30 minutes' then
    meters := round(public.km_between(plat, plng, req.lat, req.lng) * 1000);
  end if;

  update public.service_requests
    set status = 'open', accepted_offer_id = null, code_verified = null, updated_at = now()
    where id = req.id
    returning * into req;
  update public.offers set status = 'withdrawn' where request_id = req.id and provider_id = me;
  -- Las demás ofertas vuelven a estar disponibles para el chofer.
  update public.offers set status = 'pending' where request_id = req.id and status = 'rejected';
  delete from public.request_codes where request_id = req.id;
  update public.providers set release_count = release_count + 1 where id = me
    returning release_count into total;

  if meters is not null and meters <= 300 then
    perform public.add_flag(me, req.id, 'solto_cerca',
      'Dijo "no puedo llegar" estando a ' || meters || ' m del chofer.');
    perform public.add_flag(req.driver_id, req.id, 'solto_cerca',
      'Su proveedor soltó el trabajo estando a ' || meters || ' m.');
  end if;
  if total >= 3 then
    perform public.add_flag(me, req.id, 'suelta_mucho', 'Ya soltó ' || total || ' trabajos aceptados.');
  end if;

  perform public.push(
    array[req.driver_id],
    'Tu proveedor no puede llegar',
    'Tu solicitud volvió a abrirse: elige otra oferta o espera nuevas.',
    jsonb_build_object('url', '/driver/request/' || req.id)
  );
  perform public.announce_request(req, me);
end;
$$;

-- El chat deja alerta si alguien propone arreglar por fuera (el mensaje igual se envía).
create or replace function public.send_message(request uuid, body text)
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
  plain text;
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

  plain := translate(lower(clean), 'áéíóú', 'aeiou');
  if plain ~ '(por a?fuera|fuera de (la |el )?(app|aplicacion|aplicativo)|sin (la |el )?(app|aplicacion|aplicativo)|sin comision|cancela (la|el|tu) (solicitud|servicio|pedido)|cancelalo|trato directo|arreglamos (directo|aparte))'
  then
    perform public.add_flag(me, request, 'chat', 'Escribió en el chat: ' || left(clean, 200));
  end if;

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

-- ---------------------------------------------------------------------------
-- Administrador: alertas, bloquear y desbloquear
-- ---------------------------------------------------------------------------
create function public.admin_list_alerts()
returns table (
  id bigint,
  created_at timestamptz,
  kind text,
  detail text,
  request_id uuid,
  user_id uuid,
  full_name text,
  phone text,
  role public.user_role,
  banned boolean,
  alert_count bigint,
  report_count bigint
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
      f.id, f.created_at, f.kind, f.detail, f.request_id,
      p.id, p.full_name, p.phone, p.role, p.banned_at is not null,
      (select count(*) from public.flags x where x.user_id = f.user_id),
      (select count(*) from public.reports x where x.reported_id = f.user_id)
    from public.flags f
    join public.profiles p on p.id = f.user_id
    where not f.resolved
    order by f.created_at desc
    limit 200;
end;
$$;

create function public.admin_resolve_alert(alert bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  update public.flags set resolved = true where id = alert;
end;
$$;

-- Bloquea a una persona: su cuenta (y cualquier otra con su mismo DNI) deja de funcionar,
-- y ni su DNI ni su celular pueden volver a registrarse.
create function public.admin_ban_user(person uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  why text := left(btrim(coalesce(reason, '')), 300);
  doc text;
  people uuid[];
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  if not exists (select 1 from public.profiles p where p.id = person and p.role <> 'admin') then
    raise exception 'PERSONA_NO_ENCONTRADA';
  end if;

  select i.doc_number into doc from public.identities i where i.user_id = person;
  select array_agg(p.id) into people
  from public.profiles p
  where p.role <> 'admin'
    and (p.id = person or p.id in (select i.user_id from public.identities i where i.doc_number = doc));

  if doc is not null then
    insert into public.banned_ids (doc_number, reason) values (doc, why) on conflict do nothing;
  end if;
  insert into public.banned_phones (phone)
  select public.phone_key(p.phone) from public.profiles p
  where p.id = any (people) and char_length(public.phone_key(p.phone)) = 9
  on conflict do nothing;

  insert into public.bans (user_id, reason)
  select unnest(people), why
  on conflict (user_id) do update set reason = excluded.reason, created_at = now();
  update public.profiles set banned_at = now() where id = any (people);

  update public.providers set verification_status = 'rejected', is_available = false
    where id = any (people);
  update public.offers set status = 'withdrawn'
    where provider_id = any (people) and status = 'pending';
  update public.service_requests set status = 'cancelled', updated_at = now()
    where driver_id = any (people) and status = 'open';
  delete from public.push_tokens where user_id = any (people);

  update public.flags set resolved = true where user_id = any (people);
  update public.reports set resolved = true where reported_id = any (people);
end;
$$;

create function public.admin_unban_user(person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  delete from public.banned_ids b
    using public.identities i where i.user_id = person and b.doc_number = i.doc_number;
  delete from public.banned_phones b
    using public.profiles p where p.id = person and b.phone = public.phone_key(p.phone);
  delete from public.bans where user_id = person;
  update public.profiles set banned_at = null where id = person;
end;
$$;

-- Quita de la lista negra un DNI cuya cuenta ya no existe.
create function public.admin_unban_doc(doc text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  delete from public.banned_ids where doc_number = doc;
end;
$$;

-- Cuentas bloqueadas y documentos en la lista negra que ya no tienen cuenta.
create function public.admin_list_bans()
returns table (
  user_id uuid,
  full_name text,
  phone text,
  role text,
  doc_number text,
  reason text,
  created_at timestamptz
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
    select p.id, p.full_name, p.phone, p.role::text, i.doc_number, coalesce(b.reason, ''), p.banned_at
    from public.profiles p
    left join public.bans b on b.user_id = p.id
    left join public.identities i on i.user_id = p.id
    where p.banned_at is not null
    union all
    select null, '', '', '', d.doc_number, d.reason, d.created_at
    from public.banned_ids d
    where not exists (select 1 from public.identities i where i.doc_number = d.doc_number)
    order by 7 desc
    limit 200;
end;
$$;

revoke execute on function public.admin_list_alerts() from public, anon;
revoke execute on function public.admin_resolve_alert(bigint) from public, anon;
revoke execute on function public.admin_ban_user(uuid, text) from public, anon;
revoke execute on function public.admin_unban_user(uuid) from public, anon;
revoke execute on function public.admin_unban_doc(text) from public, anon;
revoke execute on function public.admin_list_bans() from public, anon;
grant execute on function public.admin_list_alerts() to authenticated;
grant execute on function public.admin_resolve_alert(bigint) to authenticated;
grant execute on function public.admin_ban_user(uuid, text) to authenticated;
grant execute on function public.admin_unban_user(uuid) to authenticated;
grant execute on function public.admin_unban_doc(text) to authenticated;
grant execute on function public.admin_list_bans() to authenticated;

-- ---------------------------------------------------------------------------
-- Eliminar la cuenta no sirve para escapar de un reporte
-- ---------------------------------------------------------------------------
-- Quien elimina su cuenta estando bloqueado, o con reportes o alertas sin resolver, deja su
-- DNI en la lista negra hasta que el administrador lo revise.
create or replace function public.forget_documents_on_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.banned_at is not null
    or exists (select 1 from public.reports r where r.reported_id = new.id and not r.resolved)
    or exists (select 1 from public.flags f where f.user_id = new.id and not f.resolved)
  then
    insert into public.banned_ids (doc_number, reason)
    select i.doc_number, 'Eliminó su cuenta con reportes o alertas sin resolver'
    from public.identities i where i.user_id = new.id
    on conflict do nothing;
  end if;

  delete from public.provider_documents where provider_id = new.id;
  delete from public.driver_documents where driver_id = new.id;
  delete from public.push_tokens where user_id = new.id;
  delete from public.identities where user_id = new.id;
  update public.profiles set photo_path = null, has_id = false where id = new.id;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Al terminar, el chofer confirma cuánto pagó de verdad
-- ---------------------------------------------------------------------------
-- Si el monto no coincide con el acordado en la app, queda una alerta para el administrador.
alter table public.service_requests
  add column paid_amount numeric(10, 2) check (paid_amount is null or (paid_amount >= 0 and paid_amount <= 99999));

create function public.confirm_paid(request uuid, paid numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  provider uuid;
  agreed numeric;
begin
  if paid is null or paid < 0 or paid > 99999 then
    raise exception 'MONTO_INVALIDO';
  end if;

  select o.provider_id, o.amount into provider, agreed
  from public.service_requests r
  join public.offers o on o.id = r.accepted_offer_id
  where r.id = request and r.driver_id = me and r.status = 'completed' and r.paid_amount is null;

  if provider is null then
    raise exception 'NO_PERMITIDO';
  end if;

  update public.service_requests set paid_amount = round(paid, 2) where id = request;

  if abs(paid - agreed) > 1 then
    perform public.add_flag(provider, request, 'cobro_distinto',
      'El chofer dice que pagó S/ ' || round(paid, 2) || ' y en la app se acordó S/ ' || agreed || '.');
  end if;
end;
$$;

revoke execute on function public.confirm_paid(uuid, numeric) from public, anon;
grant execute on function public.confirm_paid(uuid, numeric) to authenticated;
