-- Automec fase 8: foto obligatoria de cada persona y "checks" de documentos.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0006_documentos_del_proveedor.sql.

-- ---------------------------------------------------------------------------
-- Foto de perfil (chofer y proveedor)
-- ---------------------------------------------------------------------------
alter table public.profiles add column photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ¿Puedo ver la foto de esta persona? Yo mismo, el administrador, mi contraparte
-- en un servicio aceptado, o el chofer que recibió una oferta de ese proveedor.
create function public.can_see_photo(owner text)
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
    or public.driver_has_offer_from(person);
end;
$$;

revoke execute on function public.can_see_photo(text) from public, anon;
grant execute on function public.can_see_photo(text) to authenticated;

create policy "subir mi foto" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "cambiar mi foto" on storage.objects
  for update to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "borrar mi foto" on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "ver fotos permitidas" on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-photos' and public.can_see_photo((storage.foldername(name))[1]));

-- Anota que ya subí mi foto.
create function public.set_profile_photo(file_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null or file_path is null or file_path not like me::text || '/%' or char_length(file_path) > 200 then
    raise exception 'RUTA_INVALIDA';
  end if;
  update public.profiles set photo_path = file_path where id = me and deleted_at is null;
  if not found then
    raise exception 'PERFIL_NO_ENCONTRADO';
  end if;
end;
$$;

revoke execute on function public.set_profile_photo(text) from public, anon;
grant execute on function public.set_profile_photo(text) to authenticated;

-- Para pedir un servicio hay que tener foto.
drop policy "chofer crea solicitud" on public.service_requests;
create policy "chofer crea solicitud" on public.service_requests
  for insert to authenticated with check (
    driver_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'driver' and p.photo_path is not null
    )
  );

-- Para ofrecer un servicio también.
drop policy "proveedor crea oferta" on public.offers;
create policy "proveedor crea oferta" on public.offers
  for insert to authenticated with check (
    provider_id = (select auth.uid())
    and public.can_offer_on(request_id)
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.photo_path is not null
    )
  );

-- ---------------------------------------------------------------------------
-- "Checks": el chofer ve QUÉ documentos presentó el proveedor, nunca los documentos
-- ---------------------------------------------------------------------------
alter table public.providers add column doc_types text[] not null default '{}';

update public.providers p
  set doc_types = coalesce(
    (select array_agg(d.doc_type order by d.doc_type) from public.provider_documents d where d.provider_id = p.id),
    '{}'
  );

create function public.sync_doc_types()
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
      (select array_agg(d.doc_type order by d.doc_type) from public.provider_documents d where d.provider_id = owner),
      '{}'
    )
    where p.id = owner;
  return null;
end;
$$;

revoke execute on function public.sync_doc_types() from public, anon, authenticated;

create trigger provider_documents_sync
  after insert or update or delete on public.provider_documents
  for each row execute function public.sync_doc_types();

-- El administrador descarta un documento que no corresponde (se le quita el check).
create function public.admin_remove_document(provider uuid, doc text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'SOLO_ADMINISTRADOR';
  end if;
  delete from public.provider_documents where provider_id = provider and doc_type = doc;
end;
$$;

revoke execute on function public.admin_remove_document(uuid, text) from public, anon;
grant execute on function public.admin_remove_document(uuid, text) to authenticated;

-- Al eliminar la cuenta también se olvida la foto.
create or replace function public.forget_documents_on_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.provider_documents where provider_id = new.id;
  update public.profiles set photo_path = null where id = new.id;
  return new;
end;
$$;
