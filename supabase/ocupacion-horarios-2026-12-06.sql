-- =====================================================================================================
-- Migración 2026-12-06 · Horarios ocupados por turnos Y por clases presenciales (t135u)
-- Pedido de Tania: "Si hay alumna con clase o cliente que agendé ese día y horario, ese horario debe
-- aparecer ocupado para el próximo que quiera agendarse."
--
-- Antes: horarios_del_dia / horarios_libres (y por lo tanto crear_reserva, que valida con horarios_libres)
-- solo miraban la tabla reservas. Las clases de las alumnas presenciales NO ocupaban horario.
-- Ahora:
--  1) _intervalos_ocupados(desde, hasta): turnos que bloquean (web, panel, app/agenda, importados del
--     calendario) + clases semanales de cada alumna presencial activa (inscripciones.horario, p. ej.
--     "Lunes 18:00–20:00"; varios días separados por ';'), desde su fecha de inicio, sin las suspendidas,
--     finalizadas, dadas de baja, canceladas, virtuales ni de prueba. Uso interno (no se expone).
--  2) horarios_del_dia / horarios_libres usan esos intervalos con la DURACIÓN del servicio
--     (un servicio de 2 h a las 9:00 choca con una clase a las 10:00).
--     crear_reserva ya valida con horarios_libres bajo un candado → el servidor rechaza la doble reserva.
--  3) ocupacion_horarios(desde, dias): para cualquiera (anon) devuelve SOLO intervalos [inicio, fin)
--     ocupados. Sin nombres, teléfonos, servicios ni ningún dato personal.
--  4) Tiempo real: tabla pública ocupacion_aviso (1 fila, solo una fecha/hora) que se toca cada vez que
--     cambia una reserva o una inscripción; la web la escucha y vuelve a pedir los horarios al instante.
-- Se puede ejecutar más de una vez. Pegar completo en el SQL Editor de Supabase y ejecutar.
-- =====================================================================================================

-- Día de la semana + desde/hasta de un texto de horario: "Lunes 18:00–20:00", "Mié 9:00 a 11:00", "Sábado 16:00".
-- Sin hora de fin: 2 h (duración habitual de una clase).
create or replace function public._rango_horario(p text, out dow int, out ini time, out fin time)
language plpgsql immutable set search_path to 'public', 'pg_temp' as $f$
declare m text[]; d text;
begin
  m := regexp_match(btrim(coalesce(p, '')),
    '^([A-Za-zÁÉÍÓÚáéíóú]+)\.?\s+(\d{1,2})[:.](\d{2})(?:\s*(?:hs\.?)?\s*(?:–|—|-|a|al|hasta)\s*(\d{1,2})[:.](\d{2}))?', 'i');
  if m is null then return; end if;
  d := left(lower(translate(m[1], 'ÁÉÍÓÚáéíóú', 'AEIOUaeiou')), 2);
  dow := case d when 'do' then 0 when 'lu' then 1 when 'ma' then 2 when 'mi' then 3 when 'ju' then 4 when 'vi' then 5 when 'sa' then 6 end;
  if dow is null or m[2]::int > 23 or m[3]::int > 59 then dow := null; return; end if;
  ini := make_time(m[2]::int, m[3]::int, 0);
  if m[4] is not null and m[4]::int <= 23 and m[5]::int <= 59 then fin := make_time(m[4]::int, m[5]::int, 0); end if;
  if fin is null or fin <= ini then fin := least(ini + interval '2 hours', time '23:59'); end if;
end $f$;
revoke all on function public._rango_horario(text) from public, anon, authenticated;

-- Intervalos ocupados entre dos fechas (zona del negocio). Interno: puede leer todo, pero solo devuelve horas.
create or replace function public._intervalos_ocupados(p_desde date, p_hasta date)
returns table(inicio timestamptz, fin timestamptz, tipo text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  with z as (select public._zona() as zona)
  -- a) Turnos que retienen horario (misma regla que antes: pendientes/aprobados/pagados + borradores de < 3 h)
  select r.inicio, r.fin, 'turno'::text
  from public.reservas r, z
  where r.bloquea and r.inicio is not null and r.fin is not null
    and (r.estado in ('pendiente', 'aprobada', 'pagada') or (r.estado = 'borrador' and r.creado > now() - interval '3 hours'))
    and r.inicio < ((p_hasta + 1)::timestamp at time zone z.zona) and r.fin > (p_desde::timestamp at time zone z.zona)
  union all
  -- b) Clases semanales de alumnas presenciales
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
$f$;
revoke all on function public._intervalos_ocupados(date, date) from public, anon, authenticated;

-- ¿Choca [ini, fin) con algo ocupado?
create or replace function public._horario_ocupado(p_ini timestamptz, p_fin timestamptz)
returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select exists (select 1 from public._intervalos_ocupados((p_ini at time zone public._zona())::date - 1, (p_fin at time zone public._zona())::date) o
                 where tstzrange(o.inicio, o.fin, '[)') && tstzrange(p_ini, p_fin, '[)')) $f$;
revoke all on function public._horario_ocupado(timestamptz, timestamptz) from public, anon, authenticated;

-- Lectura pública: SOLO intervalos ocupados (máx. 62 días, desde hoy).
create or replace function public.ocupacion_horarios(p_desde date default null, p_dias integer default 1)
returns table(inicio timestamptz, fin timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  with r as (select greatest(coalesce(p_desde, public._hoy_py()), public._hoy_py()) as d, least(greatest(coalesce(p_dias, 1), 1), 62) as n)
  select distinct o.inicio, o.fin from r, public._intervalos_ocupados(r.d, r.d + r.n - 1) o order by 1, 2 $f$;
revoke all on function public.ocupacion_horarios(date, integer) from public;
grant execute on function public.ocupacion_horarios(date, integer) to anon, authenticated;

-- horarios_del_dia: igual que antes, pero "libre" mira turnos + clases, con la duración del servicio.
CREATE OR REPLACE FUNCTION public.horarios_del_dia(p_fecha date, p_servicio text)
RETURNS TABLE(inicio timestamp with time zone, hora text, costo_extra boolean, libre boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare a public.ajustes; s public.servicios; v_hoy date; v_dur int; v_dow int;
begin
select * into a from public.ajustes where id = 1;
if not found then return; end if;
s := public._servicio_de(p_servicio);
if s.id is null or not s.activo or not s.usa_turno then return; end if;
v_hoy := (now() at time zone a.zona_horaria)::date;
if p_fecha is null or p_fecha < v_hoy or p_fecha > v_hoy + a.dias_reserva_max then return; end if;
if exists (select 1 from public.bloqueos b where b.fecha = p_fecha) then return; end if;
v_dur := s.duracion_min; v_dow := extract(dow from p_fecha)::int;
return query
with ventanas as (
select h.abre as desde, h.cierra as hasta, (v_dow = 0) as extra from public.horario_semanal h where h.dia = v_dow
union all
select t.inicio, t.fin, (t.costo_extra or v_dow = 0) from public.turnos_extra t where t.fecha = p_fecha
), candidatos as (
select (g.t at time zone a.zona_horaria) as ini, w.extra from ventanas w
cross join lateral generate_series(p_fecha + w.desde, p_fecha + w.hasta - make_interval(mins => v_dur), make_interval(mins => a.intervalo_min)) as g(t)
), agrupados as (select c.ini, bool_and(c.extra) as extra from candidatos c group by c.ini),
ocup as (select o.inicio as oi, o.fin as ofi from public._intervalos_ocupados(p_fecha - 1, p_fecha + 1) o)
select g.ini, to_char(g.ini at time zone a.zona_horaria, 'HH24:MI'), g.extra,
not exists (select 1 from ocup where tstzrange(ocup.oi, ocup.ofi, '[)') && tstzrange(g.ini, g.ini + make_interval(mins => v_dur), '[)'))
from agrupados g
where g.ini >= now() + make_interval(hours => a.anticipacion_horas)
order by g.ini;
end $function$;

-- horarios_libres: solo los libres (lo usa crear_reserva para validar en el servidor y dias_con_turnos).
CREATE OR REPLACE FUNCTION public.horarios_libres(p_fecha date, p_servicio text)
RETURNS TABLE(inicio timestamp with time zone, hora text, costo_extra boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
begin
return query select h.inicio, h.hora, h.costo_extra from public.horarios_del_dia(p_fecha, p_servicio) h where h.libre;
end $function$;

-- Tiempo real para la web pública: una fila que solo dice "cambió algo" (sin datos de nadie).
create table if not exists public.ocupacion_aviso (id int primary key default 1 check (id = 1), cambiado timestamptz not null default now());
insert into public.ocupacion_aviso (id) values (1) on conflict (id) do nothing;
alter table public.ocupacion_aviso enable row level security;
drop policy if exists ocupacion_aviso_leer on public.ocupacion_aviso;
create policy ocupacion_aviso_leer on public.ocupacion_aviso for select to anon, authenticated using (true);
revoke insert, update, delete on public.ocupacion_aviso from anon, authenticated;
grant select on public.ocupacion_aviso to anon, authenticated;

create or replace function public._tocar_ocupacion() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
begin
  update public.ocupacion_aviso set cambiado = now() where id = 1 and cambiado < now() - interval '1 second';
  return null;
end $f$;
drop trigger if exists ocupacion_aviso_reservas on public.reservas;
create trigger ocupacion_aviso_reservas after insert or update or delete on public.reservas
  for each statement execute function public._tocar_ocupacion();
drop trigger if exists ocupacion_aviso_inscripciones on public.inscripciones;
create trigger ocupacion_aviso_inscripciones after insert or update or delete on public.inscripciones
  for each statement execute function public._tocar_ocupacion();

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ocupacion_aviso') then
    alter publication supabase_realtime add table public.ocupacion_aviso;
  end if;
end $$;

notify pgrst, 'reload schema';

-- Comprobación rápida (opcional): horarios ocupados de los próximos 7 días (solo horas)
-- select * from public.ocupacion_horarios(current_date, 7);
