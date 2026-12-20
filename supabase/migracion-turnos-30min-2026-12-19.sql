-- =====================================================================================================
-- Migracion 2026-12-19 · Turnos de maquillaje cada 30 minutos (t191u)
-- Pedido de Harold: "Si Tania agenda un turno media hora antes del siguiente turno. Eso es valido.
-- Ya que Tania es capaz de maquillar todo en media hora."
--
-- Antes: cada turno ocupaba la duracion del servicio (Maquillaje Social 60 min, Alta Gama 90, Novias 150...),
-- asi que un turno a las 14:30 despues de uno a las 14:00 chocaba (alerta en la agenda, y en la base quedaba
-- guardado SIN bloquear la agenda). Ademas la grilla publica iba de hora en hora (intervalo 60).
-- Ahora:
--  1) reservas.fin_bloqueo: hasta cuando el turno ocupa la agenda. Para servicios de MAQUILLAJE es como mucho
--     inicio + 30 min. La duracion guardada (inicio/fin) NO cambia: sigue siendo la del servicio.
--     Lo calcula el trigger reservas_antes en cada alta o cambio, y tambien si cambia la categoria del servicio.
--  2) La regla "dos citas no pueden superponerse" (reservas_sin_superposicion) usa [inicio, fin_bloqueo).
--  3) _intervalos_ocupados (horarios de la web, ocupacion_horarios, pedidos de reagendar del aula) usa fin_bloqueo
--     para los turnos. Clases, cursos de un dia, recuperaciones y pedidos siguen con su duracion real.
--  4) horarios_del_dia: un servicio de maquillaje necesita solo 30 min libres (y puede empezar hasta 30 min
--     antes del cierre). Los cursos de perfeccionamiento siguen usando la duracion de cada opcion.
--  5) La grilla publica pasa a saltos de 30 min (09:00, 09:30, 10:00...).
--  6) Turnos de la app que habian quedado guardados sin bloquear por chocar con otro: si con los bloques de
--     30 min ya no chocan con nada, vuelven a bloquear su horario.
-- Los servicios de estetica/eventos y los cursos no cambian.
-- Se puede ejecutar mas de una vez. Pegar completo en el SQL Editor de Supabase y ejecutar.
-- =====================================================================================================

-- 1) Columna con el fin del bloqueo en la agenda ---------------------------------------------------------
alter table public.reservas add column if not exists fin_bloqueo timestamptz;
comment on column public.reservas.fin_bloqueo is 'Hasta cuando el turno ocupa la agenda. Maquillaje: como mucho inicio + 30 min (t191u). Lo calcula el trigger reservas_antes.';

create or replace function public._es_servicio_maquillaje(p_servicio text) returns boolean
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select exists (select 1 from public.servicios s where s.id = p_servicio and s.categoria = 'maquillaje')
$f$;
revoke all on function public._es_servicio_maquillaje(text) from public, anon, authenticated;

-- Fin del bloqueo de un turno: maquillaje = min(fin, inicio + 30 min); el resto = fin.
create or replace function public._fin_bloqueo_turno(p_servicio text, p_inicio timestamptz, p_fin timestamptz) returns timestamptz
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select case when p_inicio is null or p_fin is null then p_fin
              when public._es_servicio_maquillaje(p_servicio) then least(p_fin, p_inicio + interval '30 minutes')
              else p_fin end
$f$;
revoke all on function public._fin_bloqueo_turno(text, timestamptz, timestamptz) from public, anon, authenticated;

-- Mismo trigger de siempre (completa fin, bloquea y fecha) + fin_bloqueo.
create or replace function public._reservas_antes()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_dur int;
  v_usa boolean;
begin
  select duracion_min, usa_turno into v_dur, v_usa from public.servicios where id = new.servicio_id;
  if new.inicio is not null and new.fin is null then
    new.fin := new.inicio + make_interval(mins => coalesce(v_dur, 60));
  end if;
  if new.bloquea is null then
    new.bloquea := coalesce(v_usa, false) and new.inicio is not null;
  end if;
  if new.fecha_preferida is null and new.inicio is not null then
    new.fecha_preferida := (new.inicio at time zone public._zona())::date;
  end if;
  new.fin_bloqueo := public._fin_bloqueo_turno(new.servicio_id, new.inicio, new.fin);
  new.actualizado := now();
  return new;
end $$;

-- Si un servicio pasa a ser (o deja de ser) de maquillaje, se recalcula el bloqueo de sus turnos.
create or replace function public._servicios_recalcular_bloqueo() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
begin
  if new.categoria is distinct from old.categoria then
    update public.reservas r set fin_bloqueo = public._fin_bloqueo_turno(r.servicio_id, r.inicio, r.fin)
    where r.servicio_id = new.id and r.fin_bloqueo is distinct from public._fin_bloqueo_turno(r.servicio_id, r.inicio, r.fin);
  end if;
  return null;
end $f$;
drop trigger if exists servicios_recalcular_bloqueo on public.servicios;
create trigger servicios_recalcular_bloqueo after update of categoria on public.servicios
  for each row execute function public._servicios_recalcular_bloqueo();

-- Turnos que la app guardo sin bloquear porque chocaban con otro (antes de esta migracion).
create table if not exists public.turnos30_no_bloqueaban (id uuid primary key);
alter table public.turnos30_no_bloqueaban enable row level security;
revoke all on table public.turnos30_no_bloqueaban from public, anon, authenticated;
insert into public.turnos30_no_bloqueaban (id)
select r.id from public.reservas r
where not r.bloquea and r.origen = 'app' and r.estado in ('pendiente', 'aprobada', 'pagada')
  and r.inicio is not null and r.fin is not null
  and coalesce(r.hora_preferida, '') <> 'a coordinar'
on conflict (id) do nothing;

-- Completa fin_bloqueo en los turnos existentes (el trigger lo calcula).
update public.reservas set fin_bloqueo = fin_bloqueo
where fin_bloqueo is distinct from public._fin_bloqueo_turno(servicio_id, inicio, fin);

-- 2) Sin superposicion segun el bloqueo real ---------------------------------------------------------------
alter table public.reservas drop constraint if exists reservas_sin_superposicion;
alter table public.reservas add constraint reservas_sin_superposicion exclude using gist (tstzrange(inicio, fin_bloqueo, '[)') with &&)
  where (bloquea and estado = any (array['pendiente','aprobada','pagada','borrador']));

-- 6) Vuelven a bloquear los turnos de la app que ya no chocan con ningun turno que bloquea.
do $rb$
declare x record;
begin
  for x in select r.id from public.reservas r join public.turnos30_no_bloqueaban n on n.id = r.id
           where not r.bloquea and r.estado in ('pendiente', 'aprobada', 'pagada') and r.inicio is not null and r.fin is not null
           order by r.inicio loop
    begin
      update public.reservas r set bloquea = true
      where r.id = x.id
        and not exists (select 1 from public.reservas o where o.id <> r.id and o.bloquea
                        and o.estado in ('pendiente', 'aprobada', 'pagada', 'borrador')
                        and tstzrange(o.inicio, o.fin_bloqueo, '[)') && tstzrange(r.inicio, r.fin_bloqueo, '[)'));
    exception when exclusion_violation then null;
    end;
  end loop;
end $rb$;

-- 3) Horarios ocupados: los turnos ocupan hasta fin_bloqueo ------------------------------------------------
create or replace function public._intervalos_ocupados(p_desde date, p_hasta date)
returns table(inicio timestamptz, fin timestamptz, tipo text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  with z as (select public._zona() as zona)
  select r.inicio, coalesce(r.fin_bloqueo, r.fin), 'turno'::text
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

-- 4) Horarios del dia: maquillaje necesita 30 min libres ---------------------------------------------------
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
-- t191u: un turno de maquillaje ocupa 30 min en la agenda (Tania maquilla en media hora).
if v_var is null and s.categoria = 'maquillaje' then v_dur := least(coalesce(v_dur, 30), 30); end if;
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

-- 5) Grilla publica cada 30 min ---------------------------------------------------------------------------
update public.ajustes set intervalo_min = 30 where id = 1 and intervalo_min <> 30;

-- Verificacion ---------------------------------------------------------------------------------------------
select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'reservas' and column_name = 'fin_bloqueo') as columna_fin_bloqueo,
  (select count(*) from pg_constraint where conname = 'reservas_sin_superposicion' and pg_get_constraintdef(oid) like '%fin_bloqueo%') as regla_sin_superposicion_30,
  (select pg_get_functiondef('public._intervalos_ocupados(date,date)'::regprocedure) like '%fin_bloqueo%') as ocupados_con_30,
  (select pg_get_functiondef('public.horarios_del_dia(date,text)'::regprocedure) like '%t191u%') as horarios_maquillaje_30,
  (select pg_get_functiondef('public._reservas_antes()'::regprocedure) like '%fin_bloqueo%') as trigger_calcula_bloqueo,
  (select intervalo_min from public.ajustes where id = 1) as intervalo_grilla,
  (select count(*) from public.reservas where fin_bloqueo is distinct from public._fin_bloqueo_turno(servicio_id, inicio, fin)) as turnos_sin_recalcular;
