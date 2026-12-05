-- Automec fase 10: notificaciones al teléfono (push).
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0008_documentos_del_chofer_y_pagos.sql.

-- Permite a la base de datos avisar al servicio de notificaciones de Expo.
create extension if not exists pg_net;

-- ---------------------------------------------------------------------------
-- Teléfonos registrados para recibir avisos
-- ---------------------------------------------------------------------------
create table public.push_tokens (
  token text primary key check (char_length(token) between 10 and 300),
  user_id uuid not null references public.profiles (id) on delete cascade,
  updated_at timestamptz not null default now()
);

create index push_tokens_user_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

-- Este teléfono recibe los avisos de mi cuenta (y deja de recibir los de otra).
create function public.save_push_token(new_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null or new_token is null or new_token not like 'ExponentPushToken[%]' then
    raise exception 'TOKEN_INVALIDO';
  end if;
  insert into public.push_tokens (token, user_id) values (new_token, me)
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
end;
$$;

-- Al cerrar sesión, este teléfono deja de recibir avisos.
create function public.remove_push_token(old_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens where token = old_token and user_id = (select auth.uid());
$$;

revoke execute on function public.save_push_token(text) from public, anon;
revoke execute on function public.remove_push_token(text) from public, anon;
grant execute on function public.save_push_token(text) to authenticated;
grant execute on function public.remove_push_token(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Envío: nunca debe hacer fallar la operación que lo provoca
-- ---------------------------------------------------------------------------
create function public.push(recipients uuid[], title text, body text, data jsonb default '{}')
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
      'sound', 'default', 'priority', 'high', 'channelId', 'default'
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

revoke execute on function public.push(uuid[], text, text, jsonb) from public, anon, authenticated;

-- Solicitud nueva -> proveedores aprobados y disponibles de ese servicio.
create function public.notify_new_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  service_name text;
  who uuid[];
begin
  select st.name into service_name from public.service_types st where st.id = new.service_type_id;
  select array_agg(p.id) into who
  from public.providers p
  join public.provider_services ps on ps.provider_id = p.id
  where ps.service_type_id = new.service_type_id
    and p.verification_status = 'approved'
    and p.is_available;
  if who is not null then
    perform public.push(
      who,
      'Nueva solicitud: ' || coalesce(service_name, 'auxilio'),
      coalesce(nullif(new.address, ''), 'Toca para ver y enviar tu oferta.'),
      jsonb_build_object('url', '/provider/request/' || new.id)
    );
  end if;
  return new;
end;
$$;

-- Oferta nueva -> el chofer.
create function public.notify_new_offer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  driver uuid;
begin
  select r.driver_id into driver from public.service_requests r where r.id = new.request_id;
  if driver is not null then
    perform public.push(
      array[driver],
      'Tienes una oferta nueva',
      'S/ ' || to_char(new.amount, 'FM999990.00') || ' · llega en ' || new.eta_minutes || ' min',
      jsonb_build_object('url', '/driver/request/' || new.request_id)
    );
  end if;
  return new;
end;
$$;

-- Cambios de estado -> la otra persona del servicio.
create function public.notify_request_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  provider uuid;
  to_driver jsonb := jsonb_build_object('url', '/driver/request/' || new.id);
  to_provider jsonb := jsonb_build_object('url', '/provider/request/' || new.id);
begin
  select o.provider_id into provider from public.offers o where o.id = new.accepted_offer_id;

  if new.status = 'accepted' and provider is not null then
    perform public.push(array[provider], '¡Eligieron tu oferta!', 'Abre Automec y ponte en camino.', to_provider);
  elsif new.status = 'en_route' then
    perform public.push(array[new.driver_id], 'Tu auxilio va en camino', 'Síguelo en el mapa.', to_driver);
  elsif new.status = 'in_progress' then
    perform public.push(array[new.driver_id], 'Tu auxilio llegó', 'El trabajo ya empezó.', to_driver);
  elsif new.status = 'completed' then
    perform public.push(array[new.driver_id], 'Servicio terminado', 'Califica cómo te atendieron.', to_driver);
  elsif new.status = 'cancelled' and provider is not null then
    perform public.push(array[provider], 'El chofer canceló la solicitud', 'Ya no es necesario que vayas.', to_provider);
  end if;
  return new;
end;
$$;

-- Cuenta de proveedor aprobada -> el proveedor.
create function public.notify_provider_approved()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.push(
    array[new.id], '¡Tu cuenta fue aprobada!', 'Ya puedes recibir solicitudes en Automec.',
    jsonb_build_object('url', '/')
  );
  return new;
end;
$$;

revoke execute on function public.notify_new_request() from public, anon, authenticated;
revoke execute on function public.notify_new_offer() from public, anon, authenticated;
revoke execute on function public.notify_request_status() from public, anon, authenticated;
revoke execute on function public.notify_provider_approved() from public, anon, authenticated;

create trigger service_requests_notify_new
  after insert on public.service_requests
  for each row execute function public.notify_new_request();

create trigger offers_notify_new
  after insert on public.offers
  for each row execute function public.notify_new_offer();

create trigger service_requests_notify_status
  after update of status on public.service_requests
  for each row when (new.status is distinct from old.status)
  execute function public.notify_request_status();

create trigger providers_notify_approved
  after update of verification_status on public.providers
  for each row when (new.verification_status = 'approved' and old.verification_status is distinct from 'approved')
  execute function public.notify_provider_approved();

-- Al eliminar la cuenta, sus teléfonos dejan de recibir avisos.
create or replace function public.forget_documents_on_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.provider_documents where provider_id = new.id;
  delete from public.driver_documents where driver_id = new.id;
  delete from public.push_tokens where user_id = new.id;
  update public.profiles set photo_path = null where id = new.id;
  return new;
end;
$$;
