-- Automec fase 4: calificaciones y disponibilidad del proveedor.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0002_solicitudes_y_ofertas.sql.

-- ---------------------------------------------------------------------------
-- Disponibilidad: el proveedor decide cuándo recibe solicitudes
-- ---------------------------------------------------------------------------
alter table public.providers alter column is_available set default true;
update public.providers set is_available = true;

-- Solo ve solicitudes nuevas (y puede ofertar) quien está aprobado y disponible.
create or replace function public.is_approved_provider_for(service text)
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
      and p.is_available
      and ps.service_type_id = service
  );
$$;

-- ---------------------------------------------------------------------------
-- Calificaciones
-- ---------------------------------------------------------------------------
alter table public.providers
  add column rating_avg numeric(3, 2),
  add column rating_count int not null default 0;

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  rater_id uuid not null references public.profiles (id),
  ratee_id uuid not null references public.profiles (id),
  stars int not null check (stars between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (request_id, rater_id)
);

create index ratings_ratee_idx on public.ratings (ratee_id);

alter table public.ratings enable row level security;
revoke all on public.ratings from anon, authenticated;
grant select on public.ratings to authenticated;

-- Cada quien ve las calificaciones que dio y las que recibió.
create policy "ver mis calificaciones" on public.ratings
  for select to authenticated
  using (rater_id = (select auth.uid()) or ratee_id = (select auth.uid()));

-- Califica a la otra persona de un servicio completado (una sola vez).
create function public.rate_request(request uuid, stars int, comment text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  driver uuid;
  provider uuid;
  other uuid;
begin
  select r.driver_id, o.provider_id into driver, provider
  from public.service_requests r
  join public.offers o on o.id = r.accepted_offer_id
  where r.id = request and r.status = 'completed';

  if driver is null or me is null or me not in (driver, provider) then
    raise exception 'NO_SE_PUEDE_CALIFICAR';
  end if;
  if stars is null or stars < 1 or stars > 5 then
    raise exception 'ESTRELLAS_INVALIDAS';
  end if;

  other := case when me = driver then provider else driver end;

  insert into public.ratings (request_id, rater_id, ratee_id, stars, comment)
  values (request, me, other, stars, left(coalesce(comment, ''), 500));

  -- El promedio del proveedor se muestra a los choferes junto a cada oferta.
  if other = provider then
    update public.providers p
      set rating_count = s.total, rating_avg = s.average
      from (
        select count(*) as total, round(avg(g.stars), 2) as average
        from public.ratings g
        where g.ratee_id = provider
      ) s
      where p.id = provider;
  end if;
end;
$$;

revoke execute on function public.rate_request(uuid, int, text) from public, anon;
grant execute on function public.rate_request(uuid, int, text) to authenticated;
