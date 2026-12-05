-- 2026-12-05 · Servicios con PDF descargable + QR de pago en todos los pasos de pago.
-- Idempotente: se puede correr varias veces. No cambia ninguna función existente: solo AGREGA.
--
-- 1) Bucket público "servicios-pdf" (solo PDF, hasta 15 MB). Lo sube/borra solo la admin; lo lee cualquiera.
-- 2) qr_pago_reserva(id)       → ruta del QR para quien acaba de reservar un turno (mismo filtro que datos_pago_reserva).
-- 3) qr_pago_inscripcion(id)   → ruta del QR para quien acaba de inscribirse (mismo filtro que datos_pago_inscripcion).
-- 4) aula_qr_pago()            → ruta del QR para una alumna logueada en el aula que tiene una inscripción propia
--                                (pasos "inscripción" y "pagar cuota" del aula).
-- El QR sigue sin publicarse en ninguna tabla pública: solo estas funciones lo entregan, y solo en el paso de pago propio.

-- 1) Bucket de PDF -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('servicios-pdf', 'servicios-pdf', true, 15728640, array['application/pdf'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists spdf_admin_leer on storage.objects;
create policy spdf_admin_leer on storage.objects for select to authenticated
  using (bucket_id = 'servicios-pdf' and public.es_admin());
drop policy if exists spdf_admin_subir on storage.objects;
create policy spdf_admin_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'servicios-pdf' and public.es_admin());
drop policy if exists spdf_admin_modificar on storage.objects;
create policy spdf_admin_modificar on storage.objects for update to authenticated
  using (bucket_id = 'servicios-pdf' and public.es_admin()) with check (bucket_id = 'servicios-pdf' and public.es_admin());
drop policy if exists spdf_admin_borrar on storage.objects;
create policy spdf_admin_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'servicios-pdf' and public.es_admin());

-- 2) QR para un turno recién reservado ------------------------------------------------------------
create or replace function public.qr_pago_reserva(p_id uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select p.qr_pago
    from public.ajustes_privados p
   where p.id = 1
     and exists (select 1 from public.reservas r
                  where r.id = p_id and r.estado not in ('rechazada', 'cancelada') and r.creado > now() - interval '30 days');
$$;
revoke all on function public.qr_pago_reserva(uuid) from public;
grant execute on function public.qr_pago_reserva(uuid) to anon, authenticated;

-- 3) QR para una inscripción recién creada ----------------------------------------------------------
create or replace function public.qr_pago_inscripcion(p_id uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select p.qr_pago
    from public.ajustes_privados p
   where p.id = 1
     and exists (select 1 from public.inscripciones i
                  where i.id = p_id and i.estado <> 'cancelada' and i.creado > now() - interval '30 days');
$$;
revoke all on function public.qr_pago_inscripcion(uuid) from public;
grant execute on function public.qr_pago_inscripcion(uuid) to anon, authenticated;

-- 4) QR dentro del aula (alumna logueada con una inscripción propia) --------------------------------
create or replace function public.aula_qr_pago()
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select p.qr_pago
    from public.ajustes_privados p
   where p.id = 1
     and auth.uid() is not null
     and exists (select 1 from public.inscripciones i
                  where i.cliente_email = lower(coalesce(auth.jwt() ->> 'email', '')) and i.estado <> 'cancelada');
$$;
revoke all on function public.aula_qr_pago() from public, anon;
grant execute on function public.aula_qr_pago() to authenticated;

notify pgrst, 'reload schema';

-- Verificación
select (select public from storage.buckets where id = 'servicios-pdf') as bucket_pdf_publico,
       has_function_privilege('anon', 'public.qr_pago_reserva(uuid)', 'execute') as anon_qr_reserva,
       not has_function_privilege('anon', 'public.aula_qr_pago()', 'execute') as aula_qr_no_anon;
