-- Automec fase 7: documentos que el proveedor sube para ser verificado.
-- Se ejecuta una sola vez en Supabase (SQL Editor -> consulta nueva -> pegar -> Run),
-- después de 0005_panel_de_administracion.sql.

-- ---------------------------------------------------------------------------
-- Registro de qué documento subió cada proveedor
-- ---------------------------------------------------------------------------
create table public.provider_documents (
  provider_id uuid not null references public.providers (id) on delete cascade,
  doc_type text not null check (
    doc_type in ('dni_front', 'dni_back', 'selfie', 'license', 'vehicle_card', 'soat', 'vehicle_photo', 'ruc')
  ),
  path text not null,
  uploaded_at timestamptz not null default now(),
  primary key (provider_id, doc_type)
);

alter table public.provider_documents enable row level security;
revoke all on public.provider_documents from anon, authenticated;
grant select on public.provider_documents to authenticated;

-- Cada proveedor ve los suyos; el administrador ve todos.
create policy "ver documentos" on public.provider_documents
  for select to authenticated
  using (provider_id = (select auth.uid()) or public.is_admin());

-- Anota (o reemplaza) un documento ya subido al almacenamiento.
create function public.save_provider_document(doc text, file_path text)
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
  -- El archivo debe estar en la carpeta del propio proveedor.
  if file_path is null or file_path not like me::text || '/%' or char_length(file_path) > 200 then
    raise exception 'RUTA_INVALIDA';
  end if;

  insert into public.provider_documents (provider_id, doc_type, path)
  values (me, doc, file_path)
  on conflict (provider_id, doc_type)
  do update set path = excluded.path, uploaded_at = now();
end;
$$;

revoke execute on function public.save_provider_document(text, text) from public, anon;
grant execute on function public.save_provider_document(text, text) to authenticated;

-- Al eliminar la cuenta se borra el registro de sus documentos.
create function public.forget_documents_on_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.provider_documents where provider_id = new.id;
  return new;
end;
$$;

revoke execute on function public.forget_documents_on_delete() from public, anon, authenticated;

create trigger profiles_forget_documents
  after update of deleted_at on public.profiles
  for each row when (new.deleted_at is not null and old.deleted_at is null)
  execute function public.forget_documents_on_delete();

-- ---------------------------------------------------------------------------
-- Almacenamiento privado de las fotos (solo imágenes, máximo 8 MB)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('provider-docs', 'provider-docs', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Cada proveedor solo escribe dentro de la carpeta que lleva su identificador.
create policy "proveedor sube sus documentos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'provider-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "proveedor reemplaza sus documentos" on storage.objects
  for update to authenticated
  using (bucket_id = 'provider-docs' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'provider-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "proveedor borra sus documentos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'provider-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Los ve su dueño y el administrador que lo revisa.
create policy "ver documentos del proveedor" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'provider-docs'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin())
  );
