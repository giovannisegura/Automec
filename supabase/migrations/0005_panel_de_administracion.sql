-- Automec fase 6: panel de administración para aprobar proveedores desde la app.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0004_legal_y_eliminar_cuenta.sql.
--
-- Para convertir una cuenta en administrador (solo se puede desde aquí, nunca
-- desde la app), ejecuta aparte, cambiando el correo:
--
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'correo@ejemplo.com');

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and p.deleted_at is null
  );
$$;

-- Lista de proveedores con sus datos de contacto, para revisarlos.
create function public.admin_list_providers()
returns table (
  id uuid,
  business_name text,
  verification_status public.verification_status,
  created_at timestamptz,
  full_name text,
  phone text,
  email text,
  services text[],
  rating_avg numeric,
  rating_count int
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
      p.id,
      p.business_name,
      p.verification_status,
      p.created_at,
      pr.full_name,
      pr.phone,
      coalesce(u.email, '')::text,
      coalesce(
        (
          select array_agg(st.name order by st.sort_order)
          from public.provider_services ps
          join public.service_types st on st.id = ps.service_type_id
          where ps.provider_id = p.id
        ),
        '{}'::text[]
      ),
      p.rating_avg,
      p.rating_count
    from public.providers p
    join public.profiles pr on pr.id = p.id
    left join auth.users u on u.id = p.id
    where pr.deleted_at is null
    order by (p.verification_status = 'pending') desc, p.created_at desc
    limit 200;
end;
$$;

-- Aprobar, rechazar o devolver a revisión a un proveedor.
create function public.admin_set_provider_status(provider uuid, new_status public.verification_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;

  update public.providers p
    set verification_status = new_status
    from public.profiles pr
    where p.id = provider and pr.id = p.id and pr.deleted_at is null;

  if not found then
    raise exception 'PROVEEDOR_NO_ENCONTRADO';
  end if;
end;
$$;

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.admin_list_providers() from public, anon;
revoke execute on function public.admin_set_provider_status(uuid, public.verification_status) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_list_providers() to authenticated;
grant execute on function public.admin_set_provider_status(uuid, public.verification_status) to authenticated;
