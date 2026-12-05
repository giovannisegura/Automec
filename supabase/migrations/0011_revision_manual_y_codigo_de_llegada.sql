-- Automec fase 12: revisión manual de documentos que el teléfono no pudo leer,
-- y código de llegada para confirmar que quien llega es quien ofertó.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0010_reportes_y_reputacion_del_chofer.sql.

-- ---------------------------------------------------------------------------
-- Documentos "en revisión": no dan check hasta que el administrador los aprueba
-- ---------------------------------------------------------------------------
alter table public.provider_documents
  add column status text not null default 'ok' check (status in ('ok', 'review'));
alter table public.driver_documents
  add column status text not null default 'ok' check (status in ('ok', 'review'));

drop function public.save_provider_document(text, text);
create function public.save_provider_document(doc text, file_path text, needs_review boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null or not exists (select 1 from public.providers p where p.id = me) then
    raise exception 'SOLO_PROVEEDOR';
  end if;
  if file_path is null or file_path not like me::text || '/%' or char_length(file_path) > 200 then
    raise exception 'RUTA_INVALIDA';
  end if;

  insert into public.provider_documents (provider_id, doc_type, path, status)
  values (me, doc, file_path, case when needs_review then 'review' else 'ok' end)
  on conflict (provider_id, doc_type)
  do update set path = excluded.path, status = excluded.status, uploaded_at = now();
end;
$$;

drop function public.save_driver_document(text, text);
create function public.save_driver_document(doc text, file_path text, needs_review boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null or not exists (
    select 1 from public.profiles p where p.id = me and p.role = 'driver' and p.deleted_at is null
  ) then
    raise exception 'SOLO_CHOFER';
  end if;
  if file_path is null or file_path not like me::text || '/%' or char_length(file_path) > 200 then
    raise exception 'RUTA_INVALIDA';
  end if;

  insert into public.driver_documents (driver_id, doc_type, path, status)
  values (me, doc, file_path, case when needs_review then 'review' else 'ok' end)
  on conflict (driver_id, doc_type)
  do update set path = excluded.path, status = excluded.status, uploaded_at = now();
end;
$$;

revoke execute on function public.save_provider_document(text, text, boolean) from public, anon;
revoke execute on function public.save_driver_document(text, text, boolean) from public, anon;
grant execute on function public.save_provider_document(text, text, boolean) to authenticated;
grant execute on function public.save_driver_document(text, text, boolean) to authenticated;

-- Solo los documentos aprobados cuentan como check.
create or replace function public.sync_doc_types()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid := coalesce(new.provider_id, old.provider_id);
begin
  update public.providers p
    set doc_types = coalesce(
      (
        select array_agg(d.doc_type order by d.doc_type)
        from public.provider_documents d
        where d.provider_id = owner and d.status = 'ok'
      ),
      '{}'
    )
    where p.id = owner;
  return null;
end;
$$;

create or replace function public.sync_driver_doc_types()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid := coalesce(new.driver_id, old.driver_id);
begin
  update public.profiles p
    set doc_types = coalesce(
      (
        select array_agg(d.doc_type order by d.doc_type)
        from public.driver_documents d
        where d.driver_id = owner and d.status = 'ok'
      ),
      '{}'
    )
    where p.id = owner;
  return null;
end;
$$;

-- El administrador aprueba un documento que quedó en revisión.
create function public.admin_approve_document(owner uuid, doc text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  update public.provider_documents set status = 'ok' where provider_id = owner and doc_type = doc;
  update public.driver_documents set status = 'ok' where driver_id = owner and doc_type = doc;
  perform public.push(
    array[owner], 'Documento aprobado', 'Ya tienes un check más en Automec.', jsonb_build_object('url', '/')
  );
end;
$$;

revoke execute on function public.admin_approve_document(uuid, text) from public, anon;
grant execute on function public.admin_approve_document(uuid, text) to authenticated;

-- Los choferes con documentos en revisión también aparecen en la lista del administrador.
create or replace function public.admin_list_drivers()
returns table (id uuid, full_name text, phone text, doc_types text[])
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
    select p.id, p.full_name, p.phone, p.doc_types
    from public.profiles p
    where p.role = 'driver' and p.deleted_at is null
      and exists (select 1 from public.driver_documents d where d.driver_id = p.id)
    order by p.created_at desc
    limit 200;
end;
$$;

-- ---------------------------------------------------------------------------
-- Código de llegada: el chofer se lo dice a quien llega, y este lo escribe
-- ---------------------------------------------------------------------------
create table public.request_codes (
  request_id uuid primary key references public.service_requests (id) on delete cascade,
  code text not null
);

alter table public.request_codes enable row level security;
revoke all on public.request_codes from anon, authenticated;
grant select on public.request_codes to authenticated;

-- Solo lo ve el chofer que pidió el servicio.
create policy "chofer ve su codigo" on public.request_codes
  for select to authenticated using (public.is_request_driver(request_id));

create function public.create_request_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.request_codes (request_id, code)
  values (new.id, lpad(floor(random() * 10000)::int::text, 4, '0'))
  on conflict (request_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.create_request_code() from public, anon, authenticated;

create trigger service_requests_code
  after update of status on public.service_requests
  for each row when (new.status = 'accepted' and old.status is distinct from 'accepted')
  execute function public.create_request_code();

-- true: llegó y el código coincidió. false: empezó sin código (el chofer no lo tenía a mano).
alter table public.service_requests add column code_verified boolean;

-- El proveedor llega y empieza: con el código del chofer, o declarando que no lo tiene.
create function public.start_work(request uuid, arrival_code text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected text;
begin
  select c.code into expected from public.request_codes c where c.request_id = request;
  if arrival_code is not null and expected is not null and btrim(arrival_code) <> expected then
    raise exception 'CODIGO_INCORRECTO';
  end if;

  update public.service_requests r
    set status = 'in_progress', updated_at = now(),
        code_verified = (arrival_code is not null and expected is not null)
    from public.offers o
    where r.id = request
      and o.id = r.accepted_offer_id
      and o.provider_id = (select auth.uid())
      and r.status = 'en_route';

  if not found then
    raise exception 'CAMBIO_DE_ESTADO_NO_PERMITIDO';
  end if;
end;
$$;

revoke execute on function public.start_work(uuid, text) from public, anon;
grant execute on function public.start_work(uuid, text) to authenticated;

-- "Llegué" ya solo se marca con start_work.
create or replace function public.advance_request(request uuid, new_status public.request_status)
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
        or (r.status = 'in_progress' and new_status = 'completed')
      );

  if not found then
    raise exception 'CAMBIO_DE_ESTADO_NO_PERMITIDO';
  end if;
end;
$$;
