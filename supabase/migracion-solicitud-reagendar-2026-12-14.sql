-- =====================================================================================================
-- Migracion 2026-12-14 - La alumna pide otra fecha para UNA clase desde su aula; Tania aprueba, propone otro dia o rechaza.
--
--   * Tabla solicitudes_reagendar: una fila por pedido.
--       estado 'pendiente'  = la alumna pidio fecha_pedida / hora_pedida; espera a Tania
--       estado 'aprobada'   = Tania aprobo: se crea/actualiza la clase de recuperacion (reagendada) en ese horario
--       estado 'propuesta'  = Tania paso la clase a otro dia elegido por ella: queda reagendada en el dia de Tania
--       estado 'rechazada'  = Tania no pudo; respuesta opcional
--       estado 'cancelada'  = la alumna cancelo su pedido
--   * La alumna NO lee ni escribe la tabla: usa funciones SECURITY DEFINER que solo ven SUS inscripciones.
--   * Los horarios que se ofrecen salen del horario semanal normal (sin domingos, feriados ni horarios extendidos con recargo),
--     sin dias cerrados por Tania, y sin chocar con turnos, clases, cursos de un dia, recuperaciones ni otros pedidos pendientes.
--   * Un pedido pendiente reserva su horario (se suma a _intervalos_ocupados) y al aprobar se vuelve a comprobar que siga libre.
-- Requiere la migracion migracion-reagendar-clase-2026-12-14.sql. No borra datos. Se puede ejecutar mas de una vez.
-- =====================================================================================================

create table if not exists public.solicitudes_reagendar (
  id uuid primary key default gen_random_uuid(),
  inscripcion_id uuid not null references public.inscripciones (id) on delete cascade,
  servicio_id text,
  curso_nombre text not null default '',
  clase_nro int,
  fecha_original date not null,
  hora_original text,
  hora_original_fin text,
  fecha_pedida date not null,
  hora_pedida text not null check (hora_pedida ~ '^[0-9]{2}:[0-9]{2}$'),
  hora_fin_pedida text not null check (hora_fin_pedida ~ '^[0-9]{2}:[0-9]{2}$'),
  nota text check (nota is null or length(nota) <= 500),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'propuesta', 'rechazada', 'cancelada')),
  fecha_final date,
  hora_final text,
  hora_fin_final text,
  respuesta text check (respuesta is null or length(respuesta) <= 500),
  recuperacion_id uuid,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  resuelto timestamptz
);
create index if not exists solicitudes_reagendar_estado_idx on public.solicitudes_reagendar (estado, creado desc);
create index if not exists solicitudes_reagendar_insc_idx on public.solicitudes_reagendar (inscripcion_id, fecha_original);
create unique index if not exists solicitudes_reagendar_pendiente_unica on public.solicitudes_reagendar (inscripcion_id, fecha_original) where estado = 'pendiente';

alter table public.solicitudes_reagendar enable row level security;
drop policy if exists solicitudes_reagendar_admin on public.solicitudes_reagendar;
create policy solicitudes_reagendar_admin on public.solicitudes_reagendar for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
revoke all on public.solicitudes_reagendar from public, anon;
grant select, insert, update, delete on public.solicitudes_reagendar to authenticated;

drop trigger if exists ocupacion_aviso_solicitudes_reagendar on public.solicitudes_reagendar;
create trigger ocupacion_aviso_solicitudes_reagendar after insert or update or delete on public.solicitudes_reagendar
  for each statement execute function public._tocar_ocupacion();

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'solicitudes_reagendar') then
    alter publication supabase_realtime add table public.solicitudes_reagendar;
  end if;
end $$;

-- Horarios ocupados (igual que en migracion-reagendar-clase) + pedidos pendientes de las alumnas -------------------
create or replace function public._intervalos_ocupados(p_desde date, p_hasta date)
returns table(inicio timestamptz, fin timestamptz, tipo text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  with z as (select public._zona() as zona)
  select r.inicio, r.fin, 'turno'::text
  from public.reservas r, z
  where r.bloquea and r.inicio is not null and r.fin is not null
    and (r.estado in ('pendiente', 'aprobada', 'pagada') or (r.estado = 'borrador' and r.creado > now() - interval '3 hours'))
    and r.inicio < ((p_hasta + 1)::timestamp at time zone z.zona) and r.fin > (p_desde::timestamp at time zone z.zona)
  union all
  select ((d.dia + x.ini) at time zone z.zona), ((d.dia + x.fin) at time zone z.zona), 'clase'::text
  from public.inscripciones i
  cross join z
  cross join lateral unnest(public._partes_horario(i.horario)) h(txt)
  cross join lateral public._rango_horario(h.txt) x
  cross join lateral (select g::date as dia from generate_series(greatest(p_desde, coalesce(i.fecha_inicio, p_desde))::timestamp,
                                                                 p_hasta::timestamp, interval '1 day') g) d
  where i.estado in ('pendiente', 'pagada')
    and coalesce(i.app_estado, '') not in ('finalizada', 'baja', 'cancelada')
    and coalesce(i.modalidad, 'presencial') = 'presencial'
    and not coalesce(i.es_prueba, false)
    and i.horario is not null and x.dow is not null
    and extract(dow from d.dia)::int = x.dow
    and (i.suspendida_desde is null or d.dia < i.suspendida_desde)
    and not exists (select 1 from public.clases_recuperacion cr where cr.inscripcion_id = i.id and cr.fecha_original = d.dia)
  union all
  select ((c.dia + c.ini) at time zone z.zona), ((c.dia + c.fin) at time zone z.zona), 'curso'::text
  from public._cursos_un_dia(p_desde, p_hasta) c, z
  union all
  select ((cr.nueva_fecha + cr.nueva_hora::time) at time zone z.zona), ((cr.nueva_fecha + cr.nueva_hora_fin::time) at time zone z.zona), 'recuperacion'::text
  from public.clases_recuperacion cr
  join public.inscripciones i on i.id = cr.inscripcion_id
  cross join z
  where cr.estado in ('reagendada', 'recuperada')
    and cr.nueva_fecha between p_desde and p_hasta
    and i.estado in ('pendiente', 'pagada')
    and coalesce(i.app_estado, '') not in ('finalizada', 'baja', 'cancelada')
    and coalesce(i.modalidad, 'presencial') = 'presencial'
    and not coalesce(i.es_prueba, false)
  union all
  -- Pedidos de otra fecha hechos por alumnas y todavia pendientes: reservan ese horario hasta que Tania responda
  select ((s.fecha_pedida + s.hora_pedida::time) at time zone z.zona), ((s.fecha_pedida + s.hora_fin_pedida::time) at time zone z.zona), 'solicitud'::text
  from public.solicitudes_reagendar s, z
  where s.estado = 'pendiente' and s.fecha_pedida between p_desde and p_hasta
$f$;
revoke all on function public._intervalos_ocupados(date, date) from public, anon, authenticated;

-- Inscripciones de la alumna conectada -----------------------------------------------------------------------
create or replace function public._aula_mis_insc_ids()
returns setof uuid language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select i.id from public.inscripciones i
  where auth.uid() is not null
    and i.cliente_email = lower(coalesce(auth.jwt() ->> 'email', ''))
    and i.estado <> 'cancelada'
    and coalesce(i.app_estado, '') not in ('finalizada', 'baja', 'cancelada')
$f$;
revoke all on function public._aula_mis_insc_ids() from public, anon, authenticated;

-- Fechas de clase de una inscripcion (horario semanal desde el inicio; cursos de un dia con fecha en el horario) ---
create or replace function public._clases_de_inscripcion(p_id uuid, p_desde date, p_hasta date)
returns table(fecha date, hora text, hora_fin text, nro int)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $f$
declare i public.inscripciones; m text[]; n int := 0; d date; h text; x record; hasta date;
begin
  select * into i from public.inscripciones where id = p_id;
  if i.id is null then return; end if;
  m := regexp_match(btrim(coalesce(i.horario, '')), '^(\d{2})/(\d{2})/(\d{4})\s+(\d{2}:\d{2})(?:\s*(?:–|—|-)\s*(\d{2}:\d{2}))?');
  if m is not null then
    d := make_date(m[3]::int, m[2]::int, m[1]::int);
    if d between p_desde and p_hasta then fecha := d; hora := m[4]; hora_fin := coalesce(m[5], to_char(m[4]::time + interval '2 hours', 'HH24:MI')); nro := 1; return next; end if;
    return;
  end if;
  if i.fecha_inicio is null then return; end if;
  hasta := least(p_hasta, (i.fecha_inicio + interval '36 months')::date);
  for d in select g::date from generate_series(i.fecha_inicio::timestamp, hasta::timestamp, interval '1 day') g loop
    if i.suspendida_desde is not null and d >= i.suspendida_desde then exit; end if;
    for h in select unnest(public._partes_horario(i.horario)) loop
      select * into x from public._rango_horario(h);
      if x.dow is not null and extract(dow from d)::int = x.dow then
        n := n + 1;
        if d between p_desde and p_hasta then
          fecha := d; hora := to_char(x.ini, 'HH24:MI'); hora_fin := to_char(x.fin, 'HH24:MI'); nro := n; return next;
        end if;
      end if;
    end loop;
  end loop;
end $f$;
revoke all on function public._clases_de_inscripcion(uuid, date, date) from public, anon, authenticated;

-- Horarios libres de un dia para una clase de duracion dada (solo horario normal) ---------------------------------
create or replace function public._horarios_libres_normales(p_dia date, p_dur int, p_ignorar_solicitud uuid default null)
returns table(hora text, hora_fin text)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $f$
declare a public.ajustes; v_dow int; z text := public._zona();
begin
  select * into a from public.ajustes where id = 1;
  if not found or p_dia is null then return; end if;
  if p_dia < public._hoy_py() or p_dia > public._hoy_py() + greatest(coalesce(a.dias_reserva_max, 60), 30) then return; end if;
  if exists (select 1 from public.bloqueos b where b.fecha = p_dia) then return; end if;
  v_dow := extract(dow from p_dia)::int;
  if v_dow = 0 or public._es_feriado(p_dia) then return; end if;   -- solo horario normal
  return query
  with ventanas as (
    select h.abre as desde, h.cierra as hasta from public.horario_semanal h where h.dia = v_dow
    union all
    select t.inicio, t.fin from public.turnos_extra t where t.fecha = p_dia and not t.costo_extra
  ), cand as (
    select distinct ((p_dia + w.desde) at time zone z) + (g.k * make_interval(mins => coalesce(a.intervalo_min, 30))) as ini, w.hasta
    from ventanas w cross join lateral generate_series(0, 200) g(k)
  ), ok as (
    select c.ini from cand c
    where ((c.ini + make_interval(mins => p_dur)) at time zone z)::date = p_dia
      and ((c.ini + make_interval(mins => p_dur)) at time zone z)::time <= c.hasta
      and ((c.ini + make_interval(mins => p_dur)) at time zone z)::time > (c.ini at time zone z)::time
  )
  select to_char(o.ini at time zone z, 'HH24:MI'), to_char((o.ini + make_interval(mins => p_dur)) at time zone z, 'HH24:MI')
  from ok o
  where o.ini >= now() + make_interval(hours => coalesce(a.anticipacion_horas, 2))
    and not exists (select 1 from public._intervalos_ocupados(p_dia - 1, p_dia + 1) oc
                    where tstzrange(oc.inicio, oc.fin, '[)') && tstzrange(o.ini, o.ini + make_interval(mins => p_dur), '[)')
                      and not (p_ignorar_solicitud is not null and oc.tipo = 'solicitud' and oc.inicio = (select ((s.fecha_pedida + s.hora_pedida::time) at time zone z) from public.solicitudes_reagendar s where s.id = p_ignorar_solicitud)
                               and oc.fin = (select ((s.fecha_pedida + s.hora_fin_pedida::time) at time zone z) from public.solicitudes_reagendar s where s.id = p_ignorar_solicitud)))
  order by o.ini;
end $f$;
revoke all on function public._horarios_libres_normales(date, int, uuid) from public, anon, authenticated;

-- Duracion de la clase original (minutos)
create or replace function public._dur_clase(p_ini text, p_fin text) returns int language sql immutable as $f$
  select case when p_ini ~ '^[0-9]{2}:[0-9]{2}$' and p_fin ~ '^[0-9]{2}:[0-9]{2}$' and p_fin::time > p_ini::time
              then (extract(epoch from (p_fin::time - p_ini::time)) / 60)::int else 120 end $f$;

-- AULA: clases de la alumna que puede pedir cambiar (desde hace 30 dias hasta 60 dias adelante) -------------------
create or replace function public.aula_mis_clases_para_pedido()
returns table(inscripcion_id uuid, servicio_id text, curso_nombre text, fecha date, hora text, hora_fin text, clase_nro int,
              recup_estado text, recup_fecha date, recup_hora text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select i.id, i.servicio_id, coalesce(i.curso_nombre, ''), c.fecha, c.hora, c.hora_fin, c.nro,
         cr.estado, cr.nueva_fecha, cr.nueva_hora
  from public.inscripciones i
  cross join lateral public._clases_de_inscripcion(i.id, public._hoy_py() - 30, public._hoy_py() + 60) c
  left join public.clases_recuperacion cr on cr.inscripcion_id = i.id and cr.fecha_original = c.fecha
  where i.id in (select public._aula_mis_insc_ids())
    and coalesce(cr.estado, '') <> 'recuperada'
  order by c.fecha, c.hora;
$f$;
revoke all on function public.aula_mis_clases_para_pedido() from public, anon;
grant execute on function public.aula_mis_clases_para_pedido() to authenticated;

-- AULA: dias con al menos un horario libre (para elegir fecha) ----------------------------------------------------
create or replace function public.aula_dias_libres_pedido(p_inscripcion uuid, p_fecha_original date)
returns table(dia date, libres int)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $f$
declare c record; dur int; d date;
begin
  if p_inscripcion not in (select public._aula_mis_insc_ids()) then raise exception 'NO_ES_TUYA' using errcode = 'P0001'; end if;
  select * into c from public._clases_de_inscripcion(p_inscripcion, p_fecha_original, p_fecha_original) limit 1;
  if c.fecha is null then raise exception 'CLASE_NO_EXISTE' using errcode = 'P0001'; end if;
  dur := public._dur_clase(c.hora, c.hora_fin);
  for d in select g::date from generate_series(public._hoy_py()::timestamp, (public._hoy_py() + 45)::timestamp, interval '1 day') g loop
    dia := d; select count(*) into libres from public._horarios_libres_normales(d, dur, null);
    if libres > 0 then return next; end if;
  end loop;
end $f$;
revoke all on function public.aula_dias_libres_pedido(uuid, date) from public, anon;
grant execute on function public.aula_dias_libres_pedido(uuid, date) to authenticated;

-- AULA: horarios libres de un dia ---------------------------------------------------------------------------------
create or replace function public.aula_horarios_libres_pedido(p_inscripcion uuid, p_fecha_original date, p_dia date)
returns table(hora text, hora_fin text)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $f$
declare c record;
begin
  if p_inscripcion not in (select public._aula_mis_insc_ids()) then raise exception 'NO_ES_TUYA' using errcode = 'P0001'; end if;
  select * into c from public._clases_de_inscripcion(p_inscripcion, p_fecha_original, p_fecha_original) limit 1;
  if c.fecha is null then raise exception 'CLASE_NO_EXISTE' using errcode = 'P0001'; end if;
  return query select * from public._horarios_libres_normales(p_dia, public._dur_clase(c.hora, c.hora_fin), null);
end $f$;
revoke all on function public.aula_horarios_libres_pedido(uuid, date, date) from public, anon;
grant execute on function public.aula_horarios_libres_pedido(uuid, date, date) to authenticated;

-- AULA: crear el pedido ------------------------------------------------------------------------------------------
create or replace function public.aula_pedir_reagendar(p_inscripcion uuid, p_fecha_original date, p_dia date, p_hora text, p_nota text default null)
returns uuid language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
declare c record; v_fin text; v_id uuid; i public.inscripciones;
begin
  if p_inscripcion not in (select public._aula_mis_insc_ids()) then raise exception 'NO_ES_TUYA' using errcode = 'P0001'; end if;
  select * into c from public._clases_de_inscripcion(p_inscripcion, p_fecha_original, p_fecha_original) limit 1;
  if c.fecha is null then raise exception 'CLASE_NO_EXISTE' using errcode = 'P0001'; end if;
  if exists (select 1 from public.clases_recuperacion cr where cr.inscripcion_id = p_inscripcion and cr.fecha_original = p_fecha_original and cr.estado = 'recuperada') then
    raise exception 'CLASE_YA_RECUPERADA' using errcode = 'P0001'; end if;
  if exists (select 1 from public.solicitudes_reagendar s where s.inscripcion_id = p_inscripcion and s.fecha_original = p_fecha_original and s.estado = 'pendiente') then
    raise exception 'YA_HAY_PEDIDO' using errcode = 'P0001'; end if;
  if (select count(*) from public.solicitudes_reagendar s where s.inscripcion_id = p_inscripcion and s.estado = 'pendiente') >= 3 then
    raise exception 'DEMASIADOS_PEDIDOS' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('solicitudes_reagendar'));
  select h.hora_fin into v_fin from public._horarios_libres_normales(p_dia, public._dur_clase(c.hora, c.hora_fin), null) h where h.hora = p_hora;
  if v_fin is null then raise exception 'HORARIO_NO_DISPONIBLE' using errcode = 'P0001'; end if;
  select * into i from public.inscripciones where id = p_inscripcion;
  insert into public.solicitudes_reagendar (inscripcion_id, servicio_id, curso_nombre, clase_nro, fecha_original, hora_original, hora_original_fin,
      fecha_pedida, hora_pedida, hora_fin_pedida, nota)
  values (p_inscripcion, i.servicio_id, coalesce(i.curso_nombre, ''), c.nro, p_fecha_original, c.hora, c.hora_fin,
      p_dia, p_hora, v_fin, nullif(btrim(left(coalesce(p_nota, ''), 500)), ''))
  returning id into v_id;
  return v_id;
end $f$;
revoke all on function public.aula_pedir_reagendar(uuid, date, date, text, text) from public, anon;
grant execute on function public.aula_pedir_reagendar(uuid, date, date, text, text) to authenticated;

-- AULA: sus pedidos y respuestas ---------------------------------------------------------------------------------
create or replace function public.aula_mis_solicitudes()
returns table(id uuid, inscripcion_id uuid, curso_nombre text, clase_nro int, fecha_original date, hora_original text,
              fecha_pedida date, hora_pedida text, hora_fin_pedida text, nota text, estado text,
              fecha_final date, hora_final text, hora_fin_final text, respuesta text, creado timestamptz, resuelto timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select s.id, s.inscripcion_id, s.curso_nombre, s.clase_nro, s.fecha_original, s.hora_original,
         s.fecha_pedida, s.hora_pedida, s.hora_fin_pedida, s.nota, s.estado,
         s.fecha_final, s.hora_final, s.hora_fin_final, s.respuesta, s.creado, s.resuelto
  from public.solicitudes_reagendar s
  where s.inscripcion_id in (select public._aula_mis_insc_ids())
    and (s.estado = 'pendiente' or coalesce(s.resuelto, s.creado) >= now() - interval '30 days')
  order by s.creado desc limit 50;
$f$;
revoke all on function public.aula_mis_solicitudes() from public, anon;
grant execute on function public.aula_mis_solicitudes() to authenticated;

create or replace function public.aula_cancelar_solicitud(p_id uuid)
returns void language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
begin
  update public.solicitudes_reagendar set estado = 'cancelada', actualizado = now(), resuelto = now()
  where id = p_id and estado = 'pendiente' and inscripcion_id in (select public._aula_mis_insc_ids());
  if not found then raise exception 'PEDIDO_NO_EXISTE' using errcode = 'P0001'; end if;
end $f$;
revoke all on function public.aula_cancelar_solicitud(uuid) from public, anon;
grant execute on function public.aula_cancelar_solicitud(uuid) to authenticated;

-- AGENDA (Tania): lista de pedidos ------------------------------------------------------------------------------
create or replace function public.admin_solicitudes_reagendar()
returns table(id uuid, inscripcion_id uuid, alumna text, telefono text, curso_nombre text, clase_nro int, fecha_original date, hora_original text, hora_original_fin text,
              fecha_pedida date, hora_pedida text, hora_fin_pedida text, nota text, estado text,
              fecha_final date, hora_final text, hora_fin_final text, respuesta text, creado timestamptz, resuelto timestamptz, libre boolean)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $f$
begin
  if not public.es_admin() then raise exception 'NO_ADMIN' using errcode = 'P0001'; end if;
  return query
  select s.id, s.inscripcion_id, coalesce(i.cliente_nombre, ''), coalesce(i.cliente_telefono, ''), s.curso_nombre, s.clase_nro, s.fecha_original, s.hora_original, s.hora_original_fin,
         s.fecha_pedida, s.hora_pedida, s.hora_fin_pedida, s.nota, s.estado,
         s.fecha_final, s.hora_final, s.hora_fin_final, s.respuesta, s.creado, s.resuelto,
         case when s.estado = 'pendiente' then exists (select 1 from public._horarios_libres_normales(s.fecha_pedida, public._dur_clase(s.hora_pedida, s.hora_fin_pedida), s.id) h where h.hora = s.hora_pedida) else null end
  from public.solicitudes_reagendar s join public.inscripciones i on i.id = s.inscripcion_id
  where s.estado = 'pendiente' or coalesce(s.resuelto, s.creado) >= now() - interval '14 days'
  order by (s.estado = 'pendiente') desc, s.creado desc limit 200;
end $f$;
revoke all on function public.admin_solicitudes_reagendar() from public, anon;
grant execute on function public.admin_solicitudes_reagendar() to authenticated;

-- AGENDA: horarios libres para "Pasar a otro dia" ------------------------------------------------------------------
create or replace function public.admin_horarios_libres_solicitud(p_id uuid, p_dia date)
returns table(hora text, hora_fin text)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $f$
declare s public.solicitudes_reagendar;
begin
  if not public.es_admin() then raise exception 'NO_ADMIN' using errcode = 'P0001'; end if;
  select * into s from public.solicitudes_reagendar where id = p_id;
  if s.id is null then raise exception 'PEDIDO_NO_EXISTE' using errcode = 'P0001'; end if;
  return query select * from public._horarios_libres_normales(p_dia, public._dur_clase(s.hora_pedida, s.hora_fin_pedida), s.id);
end $f$;
revoke all on function public.admin_horarios_libres_solicitud(uuid, date) from public, anon;
grant execute on function public.admin_horarios_libres_solicitud(uuid, date) to authenticated;

-- AGENDA: aprobar / pasar a otro dia / rechazar -------------------------------------------------------------------
create or replace function public.admin_resolver_solicitud(p_id uuid, p_accion text, p_dia date default null, p_hora text default null, p_respuesta text default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
declare s public.solicitudes_reagendar; v_dia date; v_hora text; v_fin text; v_rc uuid; v_dur int;
begin
  if not public.es_admin() then raise exception 'NO_ADMIN' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('solicitudes_reagendar'));
  select * into s from public.solicitudes_reagendar where id = p_id for update;
  if s.id is null then raise exception 'PEDIDO_NO_EXISTE' using errcode = 'P0001'; end if;
  if s.estado <> 'pendiente' then raise exception 'PEDIDO_YA_RESUELTO' using errcode = 'P0001'; end if;
  if p_accion = 'rechazar' then
    update public.solicitudes_reagendar set estado = 'rechazada', respuesta = nullif(btrim(left(coalesce(p_respuesta, ''), 500)), ''), actualizado = now(), resuelto = now() where id = p_id;
    return jsonb_build_object('ok', true, 'estado', 'rechazada');
  end if;
  v_dur := public._dur_clase(s.hora_pedida, s.hora_fin_pedida);
  if p_accion = 'aprobar' then v_dia := s.fecha_pedida; v_hora := s.hora_pedida;
  elsif p_accion = 'proponer' then
    if p_dia is null or p_hora is null then raise exception 'FALTA_FECHA' using errcode = 'P0001'; end if;
    v_dia := p_dia; v_hora := p_hora;
  else raise exception 'ACCION_INVALIDA' using errcode = 'P0001';
  end if;
  -- Se vuelve a comprobar que el horario siga libre (sin contar la reserva del propio pedido)
  select h.hora_fin into v_fin from public._horarios_libres_normales(v_dia, v_dur, s.id) h where h.hora = v_hora;
  if v_fin is null then raise exception 'HORARIO_NO_DISPONIBLE' using errcode = 'P0001'; end if;
  insert into public.clases_recuperacion (inscripcion_id, clase_nro, fecha_original, hora_original, estado, nueva_fecha, nueva_hora, nueva_hora_fin, nota)
  values (s.inscripcion_id, s.clase_nro, s.fecha_original, s.hora_original, 'reagendada', v_dia, v_hora, v_fin,
          case when p_accion = 'aprobar' then 'Pedido de la alumna aprobado' else 'Pedido de la alumna: Tania propuso otro día' end
          || coalesce(' · ' || s.nota, ''))
  on conflict (inscripcion_id, fecha_original) do update
    set estado = 'reagendada', nueva_fecha = excluded.nueva_fecha, nueva_hora = excluded.nueva_hora, nueva_hora_fin = excluded.nueva_hora_fin,
        clase_nro = coalesce(public.clases_recuperacion.clase_nro, excluded.clase_nro), nota = excluded.nota
    where public.clases_recuperacion.estado <> 'recuperada'
  returning id into v_rc;
  if v_rc is null then raise exception 'CLASE_YA_RECUPERADA' using errcode = 'P0001'; end if;
  update public.solicitudes_reagendar set estado = case when p_accion = 'aprobar' then 'aprobada' else 'propuesta' end,
    fecha_final = v_dia, hora_final = v_hora, hora_fin_final = v_fin, recuperacion_id = v_rc,
    respuesta = nullif(btrim(left(coalesce(p_respuesta, ''), 500)), ''), actualizado = now(), resuelto = now()
  where id = p_id;
  return jsonb_build_object('ok', true, 'estado', case when p_accion = 'aprobar' then 'aprobada' else 'propuesta' end, 'recuperacion_id', v_rc,
                            'fecha', v_dia, 'hora', v_hora, 'hora_fin', v_fin);
end $f$;
revoke all on function public.admin_resolver_solicitud(uuid, text, date, text, text) from public, anon;
grant execute on function public.admin_resolver_solicitud(uuid, text, date, text, text) to authenticated;

notify pgrst, 'reload schema';

-- Verificacion (esperado: tabla=1, rls=true, politica=1, funciones=8, ocupados_con_solicitudes=true, indice_pendiente=1)
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'solicitudes_reagendar') as tabla,
  (select relrowsecurity from pg_class where oid = 'public.solicitudes_reagendar'::regclass) as rls,
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'solicitudes_reagendar') as politica,
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('aula_mis_clases_para_pedido','aula_dias_libres_pedido','aula_horarios_libres_pedido','aula_pedir_reagendar','aula_mis_solicitudes','aula_cancelar_solicitud','admin_solicitudes_reagendar','admin_resolver_solicitud')) as funciones,
  (select position('solicitudes_reagendar' in pg_get_functiondef('public._intervalos_ocupados(date, date)'::regprocedure)) > 0) as ocupados_con_solicitudes,
  (select count(*) from pg_indexes where schemaname = 'public' and indexname = 'solicitudes_reagendar_pendiente_unica') as indice_pendiente;
