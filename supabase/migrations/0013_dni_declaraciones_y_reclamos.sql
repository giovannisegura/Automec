-- Automec fase 13: número de DNI, declaraciones de legalidad en cada servicio,
-- Libro de Reclamaciones y solicitudes sobre datos personales (derechos ARCO).
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0012_servicios_a_medida_chat_y_mas.sql.

-- ---------------------------------------------------------------------------
-- Número de documento de identidad (solo lo ven su dueño y el administrador)
-- ---------------------------------------------------------------------------
create table public.identities (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  doc_number text not null check (doc_number ~ '^[0-9]{8,9}$'),
  created_at timestamptz not null default now()
);

alter table public.identities enable row level security;
revoke all on public.identities from anon, authenticated;
grant select on public.identities to authenticated;

create policy "ver mi documento" on public.identities
  for select to authenticated using (user_id = (select auth.uid()));

-- Marca visible en el perfil: ya registró su documento (sin mostrar el número).
alter table public.profiles add column has_id boolean not null default false;

-- Registra mi número de DNI o carné de extranjería. Una vez puesto no se cambia desde la app.
create function public.set_identity(doc text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  my_role public.user_role;
  clean text := regexp_replace(coalesce(doc, ''), '\D', '', 'g');
begin
  select p.role into my_role from public.profiles p where p.id = me and p.deleted_at is null;
  if my_role is null then
    raise exception 'PERFIL_NO_ENCONTRADO';
  end if;
  if clean !~ '^[0-9]{8,9}$' then
    raise exception 'DOCUMENTO_INVALIDO';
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

-- El administrador consulta el documento de una persona (por un reporte o un pedido de la autoridad).
create function public.admin_identity(person uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMIN';
  end if;
  return (select i.doc_number from public.identities i where i.user_id = person);
end;
$$;

revoke execute on function public.set_identity(text) from public, anon;
revoke execute on function public.admin_identity(uuid) from public, anon;
grant execute on function public.set_identity(text) to authenticated;
grant execute on function public.admin_identity(uuid) to authenticated;

-- Al eliminar la cuenta también se borra el número de documento.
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
  delete from public.identities where user_id = new.id;
  update public.profiles set photo_path = null, has_id = false where id = new.id;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Declaraciones: lo que cada parte aceptó al pedir y al ofertar
-- ---------------------------------------------------------------------------
-- Se guarda el texto exacto que la persona aceptó; la fecha es la de la solicitud u oferta.
alter table public.service_requests
  add column declaration text not null default '' check (char_length(declaration) <= 2000);
alter table public.offers
  add column declaration text not null default '' check (char_length(declaration) <= 2000);

grant insert (declaration) on public.service_requests to authenticated;
grant insert (declaration) on public.offers to authenticated;

-- ---------------------------------------------------------------------------
-- Comisión: los primeros 3 meses de cada proveedor son gratis
-- ---------------------------------------------------------------------------
create or replace function public.record_commission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  offer public.offers;
  rate numeric;
  due numeric;
  joined timestamptz;
begin
  select * into offer from public.offers o where o.id = new.accepted_offer_id;
  if offer.id is null then
    return new;
  end if;
  select s.commission_percent into rate from public.app_settings s;
  select p.created_at into joined from public.profiles p where p.id = offer.provider_id;
  -- Dentro de sus primeros 3 meses no se cobra nada.
  if joined is not null and joined > now() - interval '3 months' then
    rate := 0;
  end if;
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

-- ---------------------------------------------------------------------------
-- Servicios: se aclara el alcance de combustible y de gas
-- ---------------------------------------------------------------------------
update public.service_types
  set description = 'Lo justo para que tu carro encienda y llegues al grifo'
  where id = 'fuel';
update public.service_types
  set description = 'Diagnóstico del sistema de gas y traslado a un taller autorizado'
  where id = 'gas';

-- ---------------------------------------------------------------------------
-- Libro de Reclamaciones, derechos sobre datos personales y pedidos de ayuda
-- ---------------------------------------------------------------------------
create table public.claims (
  id bigint generated always as identity primary key,
  -- Número correlativo que se entrega a la persona, p. ej. LR-2026-000012.
  code text not null unique,
  user_id uuid not null references public.profiles (id),
  kind text not null check (kind in ('reclamo', 'queja', 'arco', 'ayuda')),
  full_name text not null check (char_length(full_name) between 3 and 120),
  doc_number text not null default '' check (char_length(doc_number) <= 12),
  address text not null default '' check (char_length(address) <= 200),
  phone text not null default '' check (char_length(phone) <= 20),
  email text not null default '' check (char_length(email) <= 120),
  -- Servicio sobre el que se reclama y monto, si aplica.
  subject text not null default '' check (char_length(subject) <= 200),
  amount numeric(10, 2) check (amount >= 0 and amount <= 99999),
  detail text not null check (char_length(detail) between 10 and 2000),
  -- Lo que la persona pide.
  request text not null default '' check (char_length(request) <= 1000),
  created_at timestamptz not null default now(),
  response text not null default '' check (char_length(response) <= 2000),
  responded_at timestamptz
);

create index claims_user_idx on public.claims (user_id, id desc);

alter table public.claims enable row level security;
revoke all on public.claims from anon, authenticated;
grant select on public.claims to authenticated;

create policy "ver mis reclamos" on public.claims
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());

create function public.file_claim(
  kind text, full_name text, doc_number text, address text, phone text, email text,
  subject text, amount numeric, detail text, request text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  new_id bigint;
  new_code text;
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me and p.deleted_at is null) then
    raise exception 'SIN_SESION';
  end if;
  -- Como mucho 5 por día por persona, para evitar abusos.
  if (select count(*) from public.claims c where c.user_id = me and c.created_at > now() - interval '1 day') >= 5 then
    raise exception 'DEMASIADOS';
  end if;

  insert into public.claims (code, user_id, kind, full_name, doc_number, address, phone, email, subject, amount, detail, request)
  values (
    'tmp-' || gen_random_uuid(), me, kind, btrim(full_name), btrim(coalesce(doc_number, '')),
    btrim(coalesce(address, '')), btrim(coalesce(phone, '')), btrim(coalesce(email, '')),
    btrim(coalesce(subject, '')), amount, btrim(detail), btrim(coalesce(request, ''))
  )
  returning id into new_id;

  new_code := case kind when 'arco' then 'DP' when 'ayuda' then 'AY' else 'LR' end
    || '-' || to_char(now(), 'YYYY') || '-' || lpad(new_id::text, 6, '0');
  update public.claims set code = new_code where id = new_id;

  perform public.push(
    (select array_agg(p.id) from public.profiles p where p.role = 'admin' and p.deleted_at is null),
    case kind when 'arco' then 'Solicitud sobre datos personales' when 'ayuda' then 'Pedido de ayuda' else 'Nuevo reclamo' end,
    new_code || ': ' || left(btrim(detail), 100),
    jsonb_build_object('url', '/')
  );
  return new_code;
end;
$$;

create function public.admin_answer_claim(claim bigint, answer text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  claim_code text;
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMIN';
  end if;
  if char_length(btrim(coalesce(answer, ''))) < 5 then
    raise exception 'RESPUESTA_INVALIDA';
  end if;
  update public.claims set response = left(btrim(answer), 2000), responded_at = now()
    where id = claim
    returning user_id, code into owner, claim_code;
  if owner is null then
    raise exception 'NO_ENCONTRADO';
  end if;
  perform public.push(
    array[owner], 'Respondimos tu ' || case when claim_code like 'LR%' then 'reclamo' else 'solicitud' end,
    claim_code || ': ábrela en Ayuda para leer la respuesta.', jsonb_build_object('url', '/')
  );
end;
$$;

revoke execute on function public.file_claim(text, text, text, text, text, text, text, numeric, text, text) from public, anon;
revoke execute on function public.admin_answer_claim(bigint, text) from public, anon;
grant execute on function public.file_claim(text, text, text, text, text, text, text, numeric, text, text) to authenticated;
grant execute on function public.admin_answer_claim(bigint, text) to authenticated;
