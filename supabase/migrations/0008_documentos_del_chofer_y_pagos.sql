-- Automec fase 9: checks de documentos del chofer, formas de pago y comisión.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0007_foto_de_perfil_y_checks.sql.

-- ---------------------------------------------------------------------------
-- Documentos del chofer (opcionales): el proveedor solo ve los checks
-- ---------------------------------------------------------------------------
create table public.driver_documents (
  driver_id uuid not null references public.profiles (id) on delete cascade,
  doc_type text not null check (doc_type in ('dni_front', 'dni_back', 'license', 'vehicle_card', 'soat')),
  path text not null,
  uploaded_at timestamptz not null default now(),
  primary key (driver_id, doc_type)
);

alter table public.driver_documents enable row level security;
revoke all on public.driver_documents from anon, authenticated;
grant select on public.driver_documents to authenticated;

create policy "ver documentos del chofer" on public.driver_documents
  for select to authenticated
  using (driver_id = (select auth.uid()) or public.is_admin());

alter table public.profiles add column doc_types text[] not null default '{}';

create function public.sync_driver_doc_types()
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
      (select array_agg(d.doc_type order by d.doc_type) from public.driver_documents d where d.driver_id = owner),
      '{}'
    )
    where p.id = owner;
  return null;
end;
$$;

revoke execute on function public.sync_driver_doc_types() from public, anon, authenticated;

create trigger driver_documents_sync
  after insert or update or delete on public.driver_documents
  for each row execute function public.sync_driver_doc_types();

-- Anota (o reemplaza) un documento del chofer ya subido al almacenamiento.
-- Las fotos van a la misma carpeta privada que las de los proveedores.
create function public.save_driver_document(doc text, file_path text)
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

  insert into public.driver_documents (driver_id, doc_type, path)
  values (me, doc, file_path)
  on conflict (driver_id, doc_type)
  do update set path = excluded.path, uploaded_at = now();
end;
$$;

revoke execute on function public.save_driver_document(text, text) from public, anon;
grant execute on function public.save_driver_document(text, text) to authenticated;

-- ¿Puedo, como proveedor, ver una solicitud de esta persona (abierta para mí o donde ya oferté)?
create function public.provider_sees_driver(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.service_requests r
    where r.driver_id = person
      and (public.can_offer_on(r.id) or (r.status = 'open' and public.has_offer_on(r.id)))
  );
$$;

revoke execute on function public.provider_sees_driver(uuid) from public, anon;
grant execute on function public.provider_sees_driver(uuid) to authenticated;

-- Lo que el proveedor ve del chofer ANTES de ofertar: solo su foto y sus checks.
-- (Nombre y celular siguen compartiéndose únicamente cuando la oferta es aceptada.)
create function public.request_driver_card(request uuid)
returns table (driver_id uuid, doc_types text[], has_photo boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.doc_types, p.photo_path is not null
  from public.service_requests r
  join public.profiles p on p.id = r.driver_id
  where r.id = request
    and (public.can_offer_on(r.id) or public.has_offer_on(r.id));
$$;

revoke execute on function public.request_driver_card(uuid) from public, anon;
grant execute on function public.request_driver_card(uuid) to authenticated;

-- La foto del chofer también la ve el proveedor que puede ofertarle.
create or replace function public.can_see_photo(owner text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  person uuid;
begin
  if owner is null or owner !~ '^[0-9a-fA-F-]{36}$' then
    return false;
  end if;
  person := owner::uuid;
  return person = (select auth.uid())
    or public.is_admin()
    or public.is_counterparty(person)
    or public.driver_has_offer_from(person)
    or public.provider_sees_driver(person);
end;
$$;

-- Administración: choferes que subieron documentos, para revisarlos.
create function public.admin_list_drivers()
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
    where p.role = 'driver' and p.deleted_at is null and cardinality(p.doc_types) > 0
    order by p.created_at desc
    limit 200;
end;
$$;

revoke execute on function public.admin_list_drivers() from public, anon;
grant execute on function public.admin_list_drivers() to authenticated;

create function public.admin_remove_driver_document(driver uuid, doc text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  delete from public.driver_documents where driver_id = driver and doc_type = doc;
end;
$$;

revoke execute on function public.admin_remove_driver_document(uuid, text) from public, anon;
grant execute on function public.admin_remove_driver_document(uuid, text) to authenticated;

create or replace function public.forget_documents_on_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.provider_documents where provider_id = new.id;
  delete from public.driver_documents where driver_id = new.id;
  update public.profiles set photo_path = null where id = new.id;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Ajustes del negocio (una sola fila): comisión y a dónde se paga
-- ---------------------------------------------------------------------------
create table public.app_settings (
  id boolean primary key default true check (id),
  -- Porcentaje que Automec cobra al proveedor por cada servicio terminado. 0 = gratis.
  commission_percent numeric(5, 2) not null default 0 check (commission_percent between 0 and 50),
  -- A dónde pagan los proveedores su comisión.
  pay_yape text not null default '' check (char_length(pay_yape) <= 40),
  pay_plin text not null default '' check (char_length(pay_plin) <= 40),
  pay_account text not null default '' check (char_length(pay_account) <= 200),
  -- Pago con tarjeta dentro de la app: apagado hasta contratar una pasarela.
  card_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.app_settings default values;

alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to authenticated;
create policy "ajustes visibles" on public.app_settings for select to authenticated using (true);

create function public.admin_update_settings(percent numeric, yape text, plin text, account text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  update public.app_settings
    set commission_percent = percent,
        pay_yape = coalesce(yape, ''),
        pay_plin = coalesce(plin, ''),
        pay_account = coalesce(account, ''),
        updated_at = now();
end;
$$;

revoke execute on function public.admin_update_settings(numeric, text, text, text) from public, anon;
grant execute on function public.admin_update_settings(numeric, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Formas de pago
-- ---------------------------------------------------------------------------
-- Qué acepta cada proveedor (el chofer lo ve junto a la oferta).
alter table public.providers
  add column pay_methods text[] not null default '{cash}'
  check (pay_methods <@ array['cash', 'yape', 'plin']::text[] and cardinality(pay_methods) > 0);

grant update (pay_methods) on public.providers to authenticated;

-- Con qué se pagó cada servicio.
alter table public.service_requests
  add column payment_method text check (payment_method in ('cash', 'yape', 'plin', 'card'));

-- El proveedor elegido anota cómo le pagaron.
create function public.set_payment_method(request uuid, method text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if method is null or method not in ('cash', 'yape', 'plin') then
    raise exception 'FORMA_DE_PAGO_INVALIDA';
  end if;
  update public.service_requests r
    set payment_method = method
    from public.offers o
    where r.id = request
      and o.id = r.accepted_offer_id
      and o.provider_id = (select auth.uid())
      and r.status in ('in_progress', 'completed');
  if not found then
    raise exception 'NO_PERMITIDO';
  end if;
end;
$$;

revoke execute on function public.set_payment_method(uuid, text) from public, anon;
grant execute on function public.set_payment_method(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Comisiones: una fila por servicio terminado (con 0 % queda en cero)
-- ---------------------------------------------------------------------------
create table public.commissions (
  request_id uuid primary key references public.service_requests (id) on delete cascade,
  provider_id uuid not null references public.providers (id),
  amount numeric(10, 2) not null,
  percent numeric(5, 2) not null,
  fee numeric(10, 2) not null,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index commissions_provider_idx on public.commissions (provider_id, status);

alter table public.commissions enable row level security;
revoke all on public.commissions from anon, authenticated;
grant select on public.commissions to authenticated;

create policy "ver mis comisiones" on public.commissions
  for select to authenticated
  using (provider_id = (select auth.uid()) or public.is_admin());

create function public.record_commission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  offer public.offers;
  rate numeric;
  due numeric;
begin
  select * into offer from public.offers o where o.id = new.accepted_offer_id;
  if offer.id is null then
    return new;
  end if;
  select s.commission_percent into rate from public.app_settings s;
  rate := coalesce(rate, 0);
  due := round(offer.amount * rate / 100, 2);
  insert into public.commissions (request_id, provider_id, amount, percent, fee, status, paid_at)
  values (
    new.id, offer.provider_id, offer.amount, rate, due,
    case when due = 0 then 'paid' else 'pending' end,
    case when due = 0 then now() end
  )
  on conflict (request_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.record_commission() from public, anon, authenticated;

create trigger service_requests_commission
  after update of status on public.service_requests
  for each row when (new.status = 'completed' and old.status is distinct from 'completed')
  execute function public.record_commission();

-- El administrador confirma que un proveedor pagó lo que debía.
create function public.admin_mark_commissions_paid(provider uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  update public.commissions
    set status = 'paid', paid_at = now()
    where provider_id = provider and status = 'pending';
end;
$$;

revoke execute on function public.admin_mark_commissions_paid(uuid) from public, anon;
grant execute on function public.admin_mark_commissions_paid(uuid) to authenticated;
