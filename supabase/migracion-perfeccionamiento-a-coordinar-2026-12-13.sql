-- =====================================================================================================
-- Migración 2026-12-13 (2) · Perfeccionamiento y Actualización "a coordinar" (sin fecha fija) con 2 opciones de precio
--   + el primer curso real: "Perfeccionamiento de un día: Maquillaje Social Alta Gama Piel Blindada".
-- Ejecutar DESPUÉS de migracion-perfeccionamiento-2026-12-13.sql (ya aplicada). Idempotente: se puede ejecutar más de una vez.
--
-- Cómo funciona (se apoya en el sistema de turnos, no es uno paralelo):
--   · El curso es una fila de `servicios` (categoria 'academia', extra.tipo = 'perfeccionamiento', extra.modo = 'a_coordinar',
--     usa_turno = true) con `extra.variantes` = las opciones. Cada opción trae su precio, su seña y su DURACIÓN (duracion_min).
--   · La alumna elige opción + día + hora en el calendario de reservas de siempre: horarios_del_dia usa la duración de la opción,
--     los turnos/clases/cursos que se superponen salen tachados y se aplican las reglas de domingo/feriado/fuera de horario
--     con el recargo de siempre (Gs. 50.000).
--   · Queda como reserva (tabla `reservas`) con la opción, el precio, la seña (Gs. 100.000), el comprobante y la aprobación de Tania.
--     Pendiente/aprobada/pagada ocupa el horario en la agenda. Rechazar o cancelar lo libera.
--   · Certificado: reservas.asistio + aula_certificados.reserva_id (+ horas de la opción y fecha del día elegido).
-- No borra ni modifica datos existentes.
-- =====================================================================================================

-- 1) Validación del curso (cubre los dos modos: fecha fija con cupos, y "a coordinar" con opciones) -------------
create or replace function public._servicios_perf_antes() returns trigger
language plpgsql set search_path to 'public', 'pg_temp' as $f$
declare
  e jsonb := coalesce(new.extra, '{}'::jsonb);
  v_f date; v_i time; v_fin time; v_min int; v_h int; v_m int;
  v jsonb; v_ids text[] := '{}'; v_dmin int; v_dmax int; v_d int; v_mina bigint; v_n int := 0;
begin
  if coalesce(e ->> 'tipo', '') <> 'perfeccionamiento' then return new; end if;
  if new.categoria <> 'academia' then raise exception 'Un curso de Perfeccionamiento y Actualización va en la categoría Academia.' using errcode = 'P0001'; end if;

  if coalesce(e ->> 'modo', '') = 'a_coordinar' then
    -- Sin fecha fija: la alumna elige día y hora en el calendario. Cada opción tiene su duración.
    if jsonb_typeof(e -> 'variantes') <> 'array' or jsonb_array_length(e -> 'variantes') = 0 then
      raise exception 'Cargá al menos una opción (con su precio y su duración).' using errcode = 'P0001'; end if;
    for v in select x from jsonb_array_elements(e -> 'variantes') x loop
      v_n := v_n + 1;
      if coalesce(v ->> 'id', '') !~ '^[a-z0-9-]+$' then raise exception 'Cada opción necesita un identificador válido.' using errcode = 'P0001'; end if;
      if (v ->> 'id') = any (v_ids) or (v ->> 'id') = new.id then raise exception 'Hay dos opciones con el mismo identificador.' using errcode = 'P0001'; end if;
      v_ids := v_ids || (v ->> 'id');
      if btrim(coalesce(v ->> 'etiqueta', '')) = '' then raise exception 'Cada opción necesita un nombre.' using errcode = 'P0001'; end if;
      if coalesce(v ->> 'precio', '') !~ '\d' then raise exception 'Cada opción necesita su precio.' using errcode = 'P0001'; end if;
      if coalesce(v ->> 'duracion_min', '') !~ '^\d{2,3}$' or (v ->> 'duracion_min')::int < 60 or (v ->> 'duracion_min')::int > 600 then
        raise exception 'La duración de cada opción tiene que estar entre 1 y 10 horas (lo habitual son 2 a 5).' using errcode = 'P0001'; end if;
      v_d := (v ->> 'duracion_min')::int;
      v_dmin := least(coalesce(v_dmin, v_d), v_d); v_dmax := greatest(coalesce(v_dmax, v_d), v_d);
      if v_n = 1 then new.duracion_min := v_d; end if;
    end loop;
    new.usa_turno := true;
    new.duracion_texto := case when v_dmin = v_dmax then (v_dmin / 60.0)::numeric(4, 1)::text || ' h'
                               else (v_dmin / 60.0)::numeric(4, 1)::text || ' a ' || (v_dmax / 60.0)::numeric(4, 1)::text || ' h' end;
    new.duracion_texto := replace(replace(new.duracion_texto, '.0', ''), '.', ',');
    new.extra := e || jsonb_build_object('certificado', true, 'modo', 'a_coordinar');
    return new;
  end if;

  -- Fecha fija con cupos (como antes)
  if coalesce(e ->> 'fecha', '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Elegí la fecha del curso.' using errcode = 'P0001'; end if;
  if coalesce(e ->> 'hora_inicio', '') !~ '^\d{2}:\d{2}$' or coalesce(e ->> 'hora_fin', '') !~ '^\d{2}:\d{2}$' then
    raise exception 'Elegí la hora de inicio y la hora de fin del curso.' using errcode = 'P0001'; end if;
  begin
    v_f := (e ->> 'fecha')::date; v_i := (e ->> 'hora_inicio')::time; v_fin := (e ->> 'hora_fin')::time;
  exception when others then raise exception 'La fecha o la hora del curso no es válida.' using errcode = 'P0001'; end;
  if v_fin <= v_i then raise exception 'La hora de fin tiene que ser posterior a la de inicio.' using errcode = 'P0001'; end if;
  v_min := (extract(epoch from (v_fin - v_i)) / 60)::int;
  if v_min < 60 or v_min > 600 then raise exception 'La duración del curso tiene que estar entre 1 y 10 horas (lo habitual son 2 a 5).' using errcode = 'P0001'; end if;
  v_h := v_min / 60; v_m := v_min % 60;
  new.duracion_min := v_min;
  new.duracion_texto := case when v_m = 0 then v_h || case when v_h = 1 then ' hora' else ' horas' end else v_h || ' h ' || v_m || ' min' end;
  new.usa_turno := false;
  new.extra := e || jsonb_build_object(
    'certificado', true, 'clases_semana', 1,
    'horarios', jsonb_build_array(to_char(v_f, 'DD/MM/YYYY') || ' ' || to_char(v_i, 'HH24:MI') || '–' || to_char(v_fin, 'HH24:MI')));
  if tg_op = 'UPDATE' and (old.extra -> 'horarios' ->> 0) is not null and (old.extra -> 'horarios' ->> 0) <> (new.extra -> 'horarios' ->> 0) then
    update public.inscripciones set horario = new.extra -> 'horarios' ->> 0 where servicio_id = new.id and horario = old.extra -> 'horarios' ->> 0;
  end if;
  return new;
end $f$;
drop trigger if exists servicios_perf_antes on public.servicios;
create trigger servicios_perf_antes before insert or update on public.servicios
  for each row execute function public._servicios_perf_antes();

-- 2) Horarios del día: cada opción usa SU duración (si no tiene, la del servicio, como siempre) ---------------------
CREATE OR REPLACE FUNCTION public.horarios_del_dia(p_fecha date, p_servicio text)
RETURNS TABLE(inicio timestamp with time zone, hora text, costo_extra boolean, libre boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare a public.ajustes; s public.servicios; v_hoy date; v_dur int; v_dow int; v_especial boolean; v_var jsonb;
begin
select * into a from public.ajustes where id = 1;
if not found then return; end if;
s := public._servicio_de(p_servicio);
if s.id is null or not s.activo or not s.usa_turno then return; end if;
v_hoy := (now() at time zone a.zona_horaria)::date;
if p_fecha is null or p_fecha < v_hoy or p_fecha > v_hoy + a.dias_reserva_max then return; end if;
if exists (select 1 from public.bloqueos b where b.fecha = p_fecha) then return; end if;   -- día cerrado por Tania
-- Cada opción (variante) puede tener su propia duración (cursos de un día "a coordinar": 3 h solo demostración, 5 h demostración + práctica).
select v into v_var from jsonb_array_elements(case when jsonb_typeof(s.extra -> 'variantes') = 'array' then s.extra -> 'variantes' else '[]'::jsonb end) v where v ->> 'id' = p_servicio;
v_dur := case when v_var ->> 'duracion_min' ~ '^\d{2,3}$' then (v_var ->> 'duracion_min')::int else s.duracion_min end; v_dow := extract(dow from p_fecha)::int;
v_especial := v_dow = 0 or public._es_feriado(p_fecha);
return query
with normales as (   -- ventanas SIN recargo
select h.abre as desde, h.cierra as hasta from public.horario_semanal h where h.dia = v_dow and not v_especial
union all
select t.inicio, t.fin from public.turnos_extra t where t.fecha = p_fecha and not t.costo_extra and not v_especial
), ventanas as (
select a.hora_extendida_desde as desde, a.hora_extendida_hasta as hasta
union all
select t.inicio, t.fin from public.turnos_extra t where t.fecha = p_fecha
), candidatos as (
select distinct (g.t at time zone a.zona_horaria) as ini from ventanas w
cross join lateral generate_series(p_fecha + w.desde, p_fecha + w.hasta - make_interval(mins => v_dur), make_interval(mins => a.intervalo_min)) as g(t)
), ocup as (select o.inicio as oi, o.fin as ofi from public._intervalos_ocupados(p_fecha - 1, p_fecha + 1) o)
select c.ini, to_char(c.ini at time zone a.zona_horaria, 'HH24:MI'),
not exists (select 1 from normales n
            where (c.ini at time zone a.zona_horaria)::time >= n.desde
              and ((c.ini + make_interval(mins => v_dur)) at time zone a.zona_horaria)::time <= n.hasta
              and ((c.ini + make_interval(mins => v_dur)) at time zone a.zona_horaria)::date = p_fecha),
not exists (select 1 from ocup where tstzrange(ocup.oi, ocup.ofi, '[)') && tstzrange(c.ini, c.ini + make_interval(mins => v_dur), '[)'))
from candidatos c
where c.ini >= now() + make_interval(hours => a.anticipacion_horas)
order by c.ini;
end $function$;

-- 3) Alta de la reserva: el fin del turno usa la duración de la opción; los cursos a coordinar también llevan el recargo
--    de domingo/feriado/fuera de horario (el peinado en ondas no aplica a cursos).
CREATE OR REPLACE FUNCTION public._crear_reserva(p_servicio text, p_nombre text, p_telefono text, p_inicio timestamp with time zone DEFAULT NULL::timestamp with time zone, p_fecha_preferida date DEFAULT NULL::date, p_hora_preferida text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_notas text DEFAULT NULL::text, p_pago text DEFAULT 'sena'::text, p_personas integer DEFAULT NULL::integer, p_borrador boolean DEFAULT false, p_ondas boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
declare
s public.servicios;
a public.ajustes;
v_var jsonb;
v_nombre text := btrim(coalesce(p_nombre, ''));
v_tel text := btrim(coalesce(p_telefono, ''));
v_dig text := regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g');
v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
v_notas text := nullif(btrim(coalesce(p_notas, '')), '');
v_servicio_nombre text;
v_precio text;
v_sena text;
v_base bigint;
v_extra boolean := false;
v_bloquea boolean := false;
v_fin timestamptz;
v_id uuid;
v_zona text := public._zona();
v_recargo bigint := 0;
v_ondas bigint := 0;
v_total bigint;
v_fecha date;
v_dur int;
begin
if length(v_nombre) < 3 or length(v_nombre) > 120 then raise exception 'NOMBRE_INVALIDO' using errcode = 'P0001'; end if;
if length(v_dig) < 8 or length(v_dig) > 15 then raise exception 'TELEFONO_INVALIDO' using errcode = 'P0001'; end if;
if v_email is not null and (length(v_email) > 160 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'EMAIL_INVALIDO' using errcode = 'P0001'; end if;
if v_notas is not null and length(v_notas) > 1000 then raise exception 'NOTAS_DEMASIADO_LARGAS' using errcode = 'P0001'; end if;
if p_pago not in ('sena', 'total') then raise exception 'PAGO_INVALIDO' using errcode = 'P0001'; end if;
if p_personas is not null and (p_personas < 1 or p_personas > 500) then raise exception 'PERSONAS_INVALIDO' using errcode = 'P0001'; end if;
if p_hora_preferida is not null and length(p_hora_preferida) > 20 then raise exception 'HORA_INVALIDA' using errcode = 'P0001'; end if;
perform public._limpiar_borradores();
perform pg_advisory_xact_lock(hashtext('crear_reserva'));
if (select count(*) from public.reservas r
where r.origen = 'web' and r.estado = 'pendiente' and r.creado > now() - interval '1 day'
and right(regexp_replace(r.cliente_telefono, '\D', '', 'g'), 9) = right(v_dig, 9)) >= 10 then
raise exception 'DEMASIADAS_SOLICITUDES' using errcode = 'P0001';
end if;
if (select count(*) from public.reservas r where r.origen = 'web' and r.creado > now() - interval '10 minutes') >= 30 then
raise exception 'DEMASIADAS_SOLICITUDES' using errcode = 'P0001';
end if;
select * into a from public.ajustes where id = 1;
if p_servicio = 'consulta' then
v_servicio_nombre := 'Consulta general';
else
s := public._servicio_de(p_servicio);
if s.id is null or not s.activo then raise exception 'SERVICIO_NO_DISPONIBLE' using errcode = 'P0001'; end if;
select v into v_var from jsonb_array_elements(coalesce(s.extra -> 'variantes', '[]'::jsonb)) v where v ->> 'id' = p_servicio;
v_dur := case when v_var ->> 'duracion_min' ~ '^\d{2,3}$' then (v_var ->> 'duracion_min')::int end;
v_servicio_nombre := coalesce(v_var ->> 'nombreReserva', s.extra ->> 'nombreReserva', s.nombre);
v_precio := coalesce(v_var ->> 'precioReserva', v_var ->> 'precio', s.precio_reserva_texto, s.precio_texto);
v_sena := case
when v_var is not null then nullif(v_var ->> 'sena', '')
when s.sena_gs is not null then 'Gs. ' || replace(to_char(s.sena_gs, 'FM999G999G999'), ',', '.')
end;
v_base := case when v_var is null then s.precio_gs
  else nullif(regexp_replace(coalesce(substring(coalesce(v_precio, '') from '(\d{1,3}(?:\.\d{3})+|\d{4,})'), ''), '\D', '', 'g'), '')::bigint end;
end if;
if p_inicio is not null and p_inicio < now() then raise exception 'FECHA_PASADA' using errcode = 'P0001'; end if;
if s.id is not null and s.usa_turno and p_inicio is not null then
select h.costo_extra into v_extra
from public.horarios_libres((p_inicio at time zone v_zona)::date, p_servicio) h
where h.inicio = p_inicio;
if not found then raise exception 'HORARIO_NO_DISPONIBLE' using errcode = 'P0001'; end if;
v_bloquea := true;
v_fin := p_inicio + make_interval(mins => coalesce(v_dur, s.duracion_min));
else
-- Eventos u "horario a coordinar": no ocupa agenda hasta que Tania la confirme.
if p_inicio is not null then
v_fin := p_inicio + make_interval(mins => coalesce(v_dur, s.duracion_min, 60));
v_extra := public._fuera_de_horario(p_inicio, v_fin);
elsif p_fecha_preferida is not null then
-- A coordinar: se sabe el recargo solo si el día es domingo o feriado (si no, lo define Tania al confirmar la hora).
v_extra := extract(dow from p_fecha_preferida) = 0 or public._es_feriado(p_fecha_preferida);
end if;
end if;
-- Recargo y adicional: siempre calculados acá (el navegador solo informa si quiere el peinado).
if s.id is not null and (s.categoria <> 'academia' or s.extra ->> 'modo' = 'a_coordinar') then
v_recargo := case when coalesce(v_extra, false) then coalesce(a.recargo_fuera_horario_gs, 50000) else 0 end;
v_ondas := case when coalesce(p_ondas, false) and s.categoria <> 'academia' then coalesce(a.adicional_ondas_gs, 130000) else 0 end;
end if;
v_total := case when v_base is not null then v_base + v_recargo + v_ondas end;
v_fecha := coalesce(p_fecha_preferida, (p_inicio at time zone v_zona)::date);
begin
insert into public.reservas (servicio_id, variante_id, servicio_nombre, precio_ref, sena_ref, inicio, fin,
fecha_preferida, hora_preferida, bloquea, costo_extra, cliente_nombre, cliente_telefono,
cliente_email, personas, notas, pago, estado, origen, recargo_gs, adicional_ondas_gs, total_gs)
values (s.id, case when v_var is not null then p_servicio end, v_servicio_nombre, v_precio, v_sena, p_inicio, v_fin,
v_fecha, p_hora_preferida, v_bloquea, coalesce(v_extra, false),
v_nombre, v_tel, v_email, p_personas, v_notas, p_pago, case when coalesce(p_borrador, false) then 'borrador' else 'pendiente' end, 'web',
v_recargo, v_ondas, v_total)
returning id into v_id;
exception when exclusion_violation then
raise exception 'HORARIO_NO_DISPONIBLE' using errcode = 'P0001';
end;
return jsonb_build_object('ok', true, 'id', v_id, 'estado', case when coalesce(p_borrador, false) then 'borrador' else 'pendiente' end,
'costo_extra', coalesce(v_extra, false), 'recargo_gs', v_recargo, 'adicional_ondas_gs', v_ondas, 'total_gs', v_total);
end $function$;

revoke all on function public._crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean) from public, anon, authenticated;
grant execute on function public._crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean) to service_role;

-- 4) Asistencia y certificado de los cursos a coordinar (la inscripta es una reserva) ----------------------------
alter table public.reservas add column if not exists asistio boolean;
alter table public.aula_certificados alter column inscripcion_id drop not null;
alter table public.aula_certificados add column if not exists reserva_id uuid unique references public.reservas (id) on delete cascade;

-- Emite (o devuelve) el certificado de una alumna de un curso a coordinar: día elegido y horas de SU opción. Solo Tania (admin).
create or replace function public.admin_emitir_certificado_perf_reserva(p_reserva uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare r public.reservas; s public.servicios; v jsonb; v_cod text; v_f date; v_h numeric(4, 1); v_op text; v_curso text;
begin
  if not public.es_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  select * into r from public.reservas where id = p_reserva;
  if r.id is null then return jsonb_build_object('ok', false, 'error', 'RESERVA_NO_EXISTE'); end if;
  select * into s from public.servicios where id = r.servicio_id;
  if s.id is null or coalesce(s.extra ->> 'tipo', '') <> 'perfeccionamiento' then return jsonb_build_object('ok', false, 'error', 'NO_ES_CURSO_DE_UN_DIA'); end if;
  if r.estado in ('cancelada', 'rechazada', 'borrador') then return jsonb_build_object('ok', false, 'error', 'RESERVA_NO_CONFIRMADA'); end if;
  if r.inicio is null or r.fin is null then return jsonb_build_object('ok', false, 'error', 'SIN_FECHA'); end if;
  v_f := (r.inicio at time zone public._zona())::date;
  v_h := round(extract(epoch from (r.fin - r.inicio)) / 3600.0, 1);
  select x into v from jsonb_array_elements(case when jsonb_typeof(s.extra -> 'variantes') = 'array' then s.extra -> 'variantes' else '[]'::jsonb end) x where x ->> 'id' = r.variante_id;
  v_op := nullif(btrim(coalesce(v ->> 'etiqueta', '')), '');
  v_curso := s.nombre || coalesce(' (' || v_op || ')', '');
  select codigo into v_cod from public.aula_certificados where reserva_id = p_reserva;
  if v_cod is null then
    loop
      v_cod := 'TS-' || public._aleatorio(4) || '-' || public._aleatorio(4);
      exit when not exists (select 1 from public.aula_certificados where codigo = v_cod);
    end loop;
    insert into public.aula_certificados (codigo, inscripcion_id, reserva_id, user_id, nombre, curso, fecha, fecha_curso, horas)
    values (v_cod, null, p_reserva, null, r.cliente_nombre, v_curso, v_f, v_f, v_h);
  else
    update public.aula_certificados set nombre = r.cliente_nombre, curso = v_curso, fecha = v_f, fecha_curso = v_f, horas = v_h where codigo = v_cod;
  end if;
  update public.reservas set asistio = true where id = p_reserva and asistio is distinct from true;
  return jsonb_build_object('ok', true, 'codigo', v_cod, 'nombre', r.cliente_nombre, 'curso', v_curso, 'opcion', v_op, 'fecha', v_f, 'horas', v_h,
                            'inicio', to_char(r.inicio at time zone public._zona(), 'HH24:MI'), 'fin', to_char(r.fin at time zone public._zona(), 'HH24:MI'));
end $$;
revoke all on function public.admin_emitir_certificado_perf_reserva(uuid) from public, anon;
grant execute on function public.admin_emitir_certificado_perf_reserva(uuid) to authenticated;

-- 5) El primer curso: Perfeccionamiento de un día: Maquillaje Social Alta Gama Piel Blindada ---------------------
-- Si ya existe (la ejecutaste antes, o Tania lo editó en el panel) NO se pisa.
insert into public.servicios (id, categoria, nombre, descripcion, precio_texto, precio_gs, sena_gs, duracion_min, usa_turno, activo, orden, extra)
values (
  'perfeccionamiento-social-alta-gama-piel-blindada', 'academia',
  'Perfeccionamiento de un día: Maquillaje Social Alta Gama Piel Blindada',
  'Curso de perfeccionamiento de un solo día: Maquillaje Social Alta Gama Piel Blindada. Elegí entre solo demostración o demostración con práctica, y coordinás el día y la hora que mejor te quede. Incluye certificado.',
  'Desde Gs. 500.000', 500000, 100000, 180, true, true, 195,
  jsonb_build_object(
    'tipo', 'perfeccionamiento', 'modo', 'a_coordinar', 'certificado', true,
    'cta', 'Reservar mi fecha', 'accion', 'reservar mi fecha para el perfeccionamiento de un día',
    'subtitulo', 'Curso de un día · Fecha a coordinar',
    'tituloDetalle', 'Perfeccionamiento de un día: Maquillaje Social Alta Gama Piel Blindada',
    'detallesTitulo', 'Qué incluye',
    'detalles', jsonb_build_array(
      jsonb_build_object('icono', 'calendar-check', 'etiqueta', 'Fecha', 'texto', 'A coordinar: elegís el día y la hora que preferís en el calendario.'),
      jsonb_build_object('icono', 'check', 'etiqueta', 'Solo demostración', 'texto', 'Modelo incluida.'),
      jsonb_build_object('icono', 'check', 'etiqueta', 'Demostración + Práctica', 'texto', 'Incluye los materiales y la modelo para la práctica.'),
      jsonb_build_object('icono', 'hand-holding-dollar', 'etiqueta', 'Seña', 'texto', 'Se reserva con una seña de Gs. 100.000, para cualquiera de las dos opciones.'),
      jsonb_build_object('icono', 'graduation-cap', 'etiqueta', 'Certificado', 'texto', 'Incluye certificado.')),
    'variantes', jsonb_build_array(
      jsonb_build_object('id', 'perfeccionamiento-piel-blindada-demostracion', 'etiqueta', 'Solo demostración', 'precio', 'Gs. 500.000', 'sena', 'Gs. 100.000',
        'duracion_min', 180, 'incluye', 'Modelo incluida', 'accion', 'reservar mi fecha para el perfeccionamiento (solo demostración)',
        'nombreReserva', 'Perfeccionamiento de un día: Maquillaje Social Alta Gama Piel Blindada · Solo demostración'),
      jsonb_build_object('id', 'perfeccionamiento-piel-blindada-practica', 'etiqueta', 'Demostración + Práctica', 'precio', 'Gs. 850.000', 'sena', 'Gs. 100.000',
        'duracion_min', 300, 'incluye', 'Incluye los materiales y la modelo para la práctica', 'accion', 'reservar mi fecha para el perfeccionamiento (demostración + práctica)',
        'nombreReserva', 'Perfeccionamiento de un día: Maquillaje Social Alta Gama Piel Blindada · Demostración + Práctica'))))
on conflict (id) do nothing;

notify pgrst, 'reload schema';

-- Verificación. Resultado esperado: curso_cargado = 1, opciones = 2, duraciones_min = 180,300, senas = Gs. 100.000,Gs. 100.000,
-- col_reservas_asistio = 1, col_cert_reserva = 1, funcion_cert_reserva = 1, horarios_con_duracion_propia = true, reserva_con_recargo_cursos = true
select
  (select count(*) from public.servicios where id = 'perfeccionamiento-social-alta-gama-piel-blindada') as curso_cargado,
  (select jsonb_array_length(extra -> 'variantes') from public.servicios where id = 'perfeccionamiento-social-alta-gama-piel-blindada') as opciones,
  (select string_agg(v ->> 'duracion_min', ',' order by v ->> 'duracion_min') from public.servicios s, jsonb_array_elements(s.extra -> 'variantes') v where s.id = 'perfeccionamiento-social-alta-gama-piel-blindada') as duraciones_min,
  (select string_agg(v ->> 'sena', ',') from public.servicios s, jsonb_array_elements(s.extra -> 'variantes') v where s.id = 'perfeccionamiento-social-alta-gama-piel-blindada') as senas,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'reservas' and column_name = 'asistio') as col_reservas_asistio,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'aula_certificados' and column_name = 'reserva_id') as col_cert_reserva,
  (select count(*) from pg_proc where proname = 'admin_emitir_certificado_perf_reserva') as funcion_cert_reserva,
  (select pg_get_functiondef('public.horarios_del_dia(date,text)'::regprocedure) like '%duracion_min%') as horarios_con_duracion_propia,
  (select pg_get_functiondef('public._crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean)'::regprocedure) like '%a_coordinar%') as reserva_con_recargo_cursos;
