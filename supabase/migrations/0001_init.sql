-- Automec: modelo de datos inicial.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> pegar -> Run).

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('driver', 'provider', 'admin');
create type public.verification_status as enum ('pending', 'approved', 'rejected');
create type public.request_status as enum (
  'open',         -- esperando ofertas
  'accepted',     -- el chofer aceptó una oferta
  'en_route',     -- el proveedor va en camino
  'in_progress',  -- el proveedor está trabajando
  'completed',
  'cancelled'
);
create type public.offer_status as enum ('pending', 'accepted', 'rejected', 'withdrawn');

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

-- Un perfil por cada usuario registrado (chofer, proveedor o administrador).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'driver',
  full_name text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now()
);

-- Datos extra de quienes ofrecen servicios (mecánicos, grúas, cerrajeros...).
create table public.providers (
  id uuid primary key references public.profiles (id) on delete cascade,
  business_name text not null default '',
  verification_status public.verification_status not null default 'pending',
  is_available boolean not null default false,
  lat double precision,
  lng double precision,
  location_updated_at timestamptz,
  created_at timestamptz not null default now()
);

-- Catálogo de servicios que se pueden solicitar.
create table public.service_types (
  id text primary key,
  name text not null,
  description text not null default '',
  icon text not null default '',
  sort_order int not null default 0,
  active boolean not null default true
);

-- Qué servicios ofrece cada proveedor.
create table public.provider_services (
  provider_id uuid not null references public.providers (id) on delete cascade,
  service_type_id text not null references public.service_types (id),
  primary key (provider_id, service_type_id)
);

-- Solicitud de auxilio creada por un chofer.
create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles (id),
  service_type_id text not null references public.service_types (id),
  status public.request_status not null default 'open',
  lat double precision not null,
  lng double precision not null,
  address text not null default '',
  description text not null default '',
  vehicle text not null default '',
  accepted_offer_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Oferta de un proveedor para una solicitud: monto en soles y tiempo de llegada.
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  provider_id uuid not null references public.providers (id),
  amount numeric(10, 2) not null check (amount > 0),
  eta_minutes int not null check (eta_minutes > 0),
  note text not null default '',
  status public.offer_status not null default 'pending',
  created_at timestamptz not null default now(),
  unique (request_id, provider_id)
);

alter table public.service_requests
  add constraint service_requests_accepted_offer_fk
  foreign key (accepted_offer_id) references public.offers (id);

create index service_requests_driver_idx on public.service_requests (driver_id);
create index service_requests_open_idx on public.service_requests (service_type_id) where status = 'open';
create index offers_request_idx on public.offers (request_id);
create index offers_provider_idx on public.offers (provider_id);

-- ---------------------------------------------------------------------------
-- Alta automática del perfil al registrarse
-- ---------------------------------------------------------------------------
-- La app envía rol, nombre y teléfono como metadatos en el registro.
-- Nunca se permite crear un administrador desde la app.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_role public.user_role;
begin
  new_role := case
    when new.raw_user_meta_data ->> 'role' = 'provider' then 'provider'::public.user_role
    else 'driver'::public.user_role
  end;

  insert into public.profiles (id, role, full_name, phone)
  values (
    new.id,
    new_role,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  );

  if new_role = 'provider' then
    insert into public.providers (id, business_name)
    values (new.id, coalesce(new.raw_user_meta_data ->> 'business_name', ''));
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Funciones auxiliares para las reglas de acceso
-- (security definer: evitan que las reglas se llamen entre sí en bucle)
-- ---------------------------------------------------------------------------
create function public.is_approved_provider_for(service text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.providers p
    join public.provider_services ps on ps.provider_id = p.id
    where p.id = (select auth.uid())
      and p.verification_status = 'approved'
      and ps.service_type_id = service
  );
$$;

create function public.has_offer_on(request uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.offers o
    where o.request_id = request and o.provider_id = (select auth.uid())
  );
$$;

create function public.is_request_driver(request uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.service_requests r
    where r.id = request and r.driver_id = (select auth.uid())
  );
$$;

create function public.can_offer_on(request uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.service_requests r
    where r.id = request
      and r.status = 'open'
      and public.is_approved_provider_for(r.service_type_id)
  );
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_approved_provider_for(text) from public, anon;
revoke execute on function public.has_offer_on(uuid) from public, anon;
revoke execute on function public.is_request_driver(uuid) from public, anon;
revoke execute on function public.can_offer_on(uuid) from public, anon;
grant execute on function public.is_approved_provider_for(text) to authenticated;
grant execute on function public.has_offer_on(uuid) to authenticated;
grant execute on function public.is_request_driver(uuid) to authenticated;
grant execute on function public.can_offer_on(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Seguridad: cada usuario solo ve y modifica lo que le corresponde
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.providers enable row level security;
alter table public.service_types enable row level security;
alter table public.provider_services enable row level security;
alter table public.service_requests enable row level security;
alter table public.offers enable row level security;

-- Permisos base: se quita todo y se concede solo lo necesario.
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

grant select on public.service_types to anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

grant select on public.providers to authenticated;
-- El proveedor no puede aprobarse a sí mismo: verification_status no está en la lista.
grant update (business_name, is_available, lat, lng, location_updated_at)
  on public.providers to authenticated;

grant select, insert, delete on public.provider_services to authenticated;

grant select on public.service_requests to authenticated;
grant insert (driver_id, service_type_id, lat, lng, address, description, vehicle)
  on public.service_requests to authenticated;

grant select on public.offers to authenticated;
grant insert (request_id, provider_id, amount, eta_minutes, note)
  on public.offers to authenticated;

-- Catálogo: visible para todos.
create policy "catalogo visible" on public.service_types
  for select using (active);

-- Perfil: solo el propio.
create policy "ver mi perfil" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "editar mi perfil" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Proveedor: solo sus propios datos.
create policy "ver mis datos de proveedor" on public.providers
  for select to authenticated using (id = (select auth.uid()));
create policy "editar mis datos de proveedor" on public.providers
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "ver mis servicios" on public.provider_services
  for select to authenticated using (provider_id = (select auth.uid()));
create policy "agregar mis servicios" on public.provider_services
  for insert to authenticated with check (provider_id = (select auth.uid()));
create policy "quitar mis servicios" on public.provider_services
  for delete to authenticated using (provider_id = (select auth.uid()));

-- Solicitudes: el chofer ve las suyas; el proveedor aprobado ve las abiertas
-- de los servicios que ofrece y aquellas en las que ya ofertó.
create policy "chofer ve sus solicitudes" on public.service_requests
  for select to authenticated using (driver_id = (select auth.uid()));
create policy "proveedor ve solicitudes" on public.service_requests
  for select to authenticated using (
    (status = 'open' and public.is_approved_provider_for(service_type_id))
    or public.has_offer_on(id)
  );
create policy "chofer crea solicitud" on public.service_requests
  for insert to authenticated with check (
    driver_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'driver'
    )
  );

-- Ofertas: el proveedor ve las suyas; el chofer ve las de sus solicitudes.
create policy "proveedor ve sus ofertas" on public.offers
  for select to authenticated using (provider_id = (select auth.uid()));
create policy "chofer ve ofertas recibidas" on public.offers
  for select to authenticated using (public.is_request_driver(request_id));
create policy "proveedor crea oferta" on public.offers
  for insert to authenticated with check (
    provider_id = (select auth.uid()) and public.can_offer_on(request_id)
  );

-- Aceptar ofertas y cambiar estados se hará con funciones del servidor (fase 2).

-- ---------------------------------------------------------------------------
-- Catálogo inicial de servicios
-- ---------------------------------------------------------------------------
insert into public.service_types (id, name, description, icon, sort_order) values
  ('tow',       'Grúa',                 'Remolque de tu vehículo al taller o a casa',  '🚛', 1),
  ('mechanic',  'Mecánico',             'Revisión y reparación en el lugar',           '🔧', 2),
  ('locksmith', 'Cerrajero',            'Llaves dentro del auto o llave perdida',      '🔑', 3),
  ('battery',   'Batería',              'Paso de corriente o cambio de batería',       '🔋', 4),
  ('tire',      'Llanta',               'Cambio o parchado de llanta',                 '🛞', 5),
  ('fuel',      'Combustible',          'Te llevamos gasolina o petróleo',             '⛽', 6);
