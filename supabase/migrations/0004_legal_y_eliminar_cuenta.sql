-- Automec fase 5: aceptación de términos y privacidad, y eliminación de cuenta.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0003_calificaciones_y_disponibilidad.sql.

-- ---------------------------------------------------------------------------
-- Constancia de lo que cada persona aceptó, con versión y fecha
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column accepted_terms_version text,
  add column accepted_terms_at timestamptz,
  add column accepted_privacy_version text,
  add column accepted_privacy_at timestamptz,
  add column provider_declaration_at timestamptz,
  add column marketing_opt_in boolean not null default false,
  add column deleted_at timestamptz;

-- El perfil se conserva anonimizado cuando alguien elimina su cuenta, para no
-- romper el historial de la otra parte; por eso deja de depender de auth.users.
alter table public.profiles drop constraint profiles_id_fkey;

-- Alta del perfil: ahora también guarda lo aceptado en el formulario de registro.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  new_role public.user_role;
  terms text := nullif(left(meta ->> 'terms_version', 20), '');
  privacy text := nullif(left(meta ->> 'privacy_version', 20), '');
begin
  new_role := case
    when meta ->> 'role' = 'provider' then 'provider'::public.user_role
    else 'driver'::public.user_role
  end;

  insert into public.profiles (
    id, role, full_name, phone,
    accepted_terms_version, accepted_terms_at,
    accepted_privacy_version, accepted_privacy_at,
    provider_declaration_at, marketing_opt_in
  )
  values (
    new.id,
    new_role,
    coalesce(meta ->> 'full_name', ''),
    coalesce(meta ->> 'phone', ''),
    terms, case when terms is not null then now() end,
    privacy, case when privacy is not null then now() end,
    case when new_role = 'provider' and meta ->> 'provider_declaration' = 'true' then now() end,
    coalesce(meta ->> 'marketing_opt_in' = 'true', false)
  );

  if new_role = 'provider' then
    insert into public.providers (id, business_name)
    values (new.id, coalesce(meta ->> 'business_name', ''));
  end if;

  return new;
end;
$$;

-- Aceptar los documentos vigentes (cuentas anteriores o cuando cambian los textos).
create function public.accept_legal(terms text, privacy text, provider_declaration boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(terms, '') = '' or coalesce(privacy, '') = ''
     or char_length(terms) > 20 or char_length(privacy) > 20 then
    raise exception 'VERSION_INVALIDA';
  end if;

  update public.profiles
    set accepted_terms_version = terms,
        accepted_terms_at = now(),
        accepted_privacy_version = privacy,
        accepted_privacy_at = now(),
        provider_declaration_at = case
          when role = 'provider' and provider_declaration then now()
          else provider_declaration_at
        end
    where id = (select auth.uid()) and deleted_at is null;

  if not found then
    raise exception 'PERFIL_NO_ENCONTRADO';
  end if;
end;
$$;

-- Dar o retirar el permiso para recibir novedades y promociones.
create function public.set_marketing_opt_in(value boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
    set marketing_opt_in = coalesce(value, false)
    where id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Eliminar mi cuenta
-- ---------------------------------------------------------------------------
-- Borra el acceso (correo y contraseña) y los datos personales. Los servicios
-- ya realizados se conservan sin datos que identifiquen a la persona.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'SIN_SESION';
  end if;

  if exists (
    select 1 from public.service_requests r
    where r.driver_id = me and r.status in ('open', 'accepted', 'en_route', 'in_progress')
  ) or exists (
    select 1
    from public.service_requests r
    join public.offers o on o.id = r.accepted_offer_id
    where o.provider_id = me and r.status in ('accepted', 'en_route', 'in_progress')
  ) then
    raise exception 'SERVICIO_EN_CURSO';
  end if;

  update public.offers set status = 'withdrawn' where provider_id = me and status = 'pending';
  update public.offers set note = '' where provider_id = me;
  update public.service_requests
    set address = '', description = '', vehicle = '', lat = 0, lng = 0
    where driver_id = me;
  update public.ratings set comment = '' where rater_id = me;
  delete from public.provider_services where provider_id = me;
  update public.providers
    set business_name = 'Proveedor eliminado', is_available = false,
        verification_status = 'rejected', lat = null, lng = null, location_updated_at = null
    where id = me;
  update public.profiles
    set full_name = 'Usuario eliminado', phone = '', marketing_opt_in = false, deleted_at = now()
    where id = me;

  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.accept_legal(text, text, boolean) from public, anon;
revoke execute on function public.set_marketing_opt_in(boolean) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.accept_legal(text, text, boolean) to authenticated;
grant execute on function public.set_marketing_opt_in(boolean) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
