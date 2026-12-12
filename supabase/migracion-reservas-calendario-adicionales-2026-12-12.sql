-- =====================================================================================================
-- 2026-12-12 · Reservas: domingos/feriados reservables, recargo fijo fuera de horario, peinado en ondas.
-- Ejecutar DESPUÉS de migracion-textos-maquillaje-2026-12-12.sql. Idempotente: se puede ejecutar más de una vez.
--  1) ajustes: rango ampliado de horarios (06:00–22:00), recargo (Gs. 50.000) y peinado en ondas (Gs. 130.000).
--  2) feriados: tabla editable con los feriados de Paraguay 2026–2027 (lectura pública: solo fecha y nombre).
--     Los días de "bloqueos" (vacaciones/días cerrados que carga Tania) siguen SIN poder reservarse.
--  3) horarios_del_dia: todos los días (domingos y feriados incluidos) muestran el rango ampliado; costo_extra = domingo,
--     feriado o fuera del horario semanal (el turno debe empezar y terminar dentro del horario habitual).
--  4) reservas: recargo_gs, adicional_ondas_gs y total_gs calculados en el SERVIDOR (no se confía en el navegador).
--  5) crear_reserva: nuevo parámetro p_ondas (default false; los navegadores viejos siguen funcionando).
--  6) calendario_reservas(servicio, desde, dias): estado de cada día para el calendario del mes.
-- =====================================================================================================

-- 1) Ajustes
alter table public.ajustes add column if not exists hora_extendida_desde time not null default '06:00';
alter table public.ajustes add column if not exists hora_extendida_hasta time not null default '22:00';
alter table public.ajustes add column if not exists recargo_fuera_horario_gs bigint not null default 50000;
alter table public.ajustes add column if not exists adicional_ondas_gs bigint not null default 130000;

-- 2) Feriados
create table if not exists public.feriados (fecha date primary key, nombre text not null default '');
alter table public.feriados enable row level security;
drop policy if exists feriados_leer on public.feriados;
create policy feriados_leer on public.feriados for select to anon, authenticated using (true);
drop policy if exists feriados_admin on public.feriados;
create policy feriados_admin on public.feriados for all to authenticated using (public.es_admin()) with check (public.es_admin());
grant select on public.feriados to anon, authenticated;
grant insert, update, delete on public.feriados to authenticated;
-- Fechas de ley. Si un decreto traslada un feriado, se edita acá (update public.feriados set fecha = ... where fecha = ...).
insert into public.feriados (fecha, nombre) values
 ('2026-01-01','Año Nuevo'),('2026-03-01','Día de los Héroes'),('2026-04-02','Jueves Santo'),('2026-04-03','Viernes Santo'),
 ('2026-05-01','Día del Trabajador'),('2026-05-14','Independencia Nacional'),('2026-05-15','Independencia Nacional'),
 ('2026-06-12','Paz del Chaco'),('2026-08-15','Fundación de Asunción'),('2026-09-29','Victoria de Boquerón'),
 ('2026-12-08','Virgen de Caacupé'),('2026-12-25','Navidad'),
 ('2027-01-01','Año Nuevo'),('2027-03-01','Día de los Héroes'),('2027-03-25','Jueves Santo'),('2027-03-26','Viernes Santo'),
 ('2027-05-01','Día del Trabajador'),('2027-05-14','Independencia Nacional'),('2027-05-15','Independencia Nacional'),
 ('2027-06-12','Paz del Chaco'),('2027-08-15','Fundación de Asunción'),('2027-09-29','Victoria de Boquerón'),
 ('2027-12-08','Virgen de Caacupé'),('2027-12-25','Navidad')
on conflict (fecha) do nothing;

create or replace function public._es_feriado(p_fecha date) returns boolean
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select exists (select 1 from public.feriados f where f.fecha = p_fecha) $f$;

-- Domingo, feriado o fuera del horario semanal (para eventos y horarios a mano).
create or replace function public._fuera_de_horario(p_inicio timestamptz, p_fin timestamptz)
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$
  with l as (select (p_inicio at time zone public._zona()) as i, (coalesce(p_fin, p_inicio) at time zone public._zona()) as f)
  select extract(dow from l.i) = 0 or public._es_feriado(l.i::date)
      or not exists (select 1 from public.horario_semanal h
                     where h.dia = extract(dow from l.i) and l.i::time >= h.abre and l.f::time <= h.cierra and l.f::date = l.i::date)
  from l;
$$;

-- 3) Horarios del día (misma firma y mismas columnas que antes)
CREATE OR REPLACE FUNCTION public.horarios_del_dia(p_fecha date, p_servicio text)
RETURNS TABLE(inicio timestamp with time zone, hora text, costo_extra boolean, libre boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare a public.ajustes; s public.servicios; v_hoy date; v_dur int; v_dow int; v_especial boolean;
begin
select * into a from public.ajustes where id = 1;
if not found then return; end if;
s := public._servicio_de(p_servicio);
if s.id is null or not s.activo or not s.usa_turno then return; end if;
v_hoy := (now() at time zone a.zona_horaria)::date;
if p_fecha is null or p_fecha < v_hoy or p_fecha > v_hoy + a.dias_reserva_max then return; end if;
if exists (select 1 from public.bloqueos b where b.fecha = p_fecha) then return; end if;   -- día cerrado por Tania
v_dur := s.duracion_min; v_dow := extract(dow from p_fecha)::int;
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

-- 6) Calendario del mes: un registro por día (cerrado = bloqueo de Tania; feriado = nombre o null).
create or replace function public.calendario_reservas(p_servicio text, p_desde date default null, p_dias int default 42)
returns table (fecha date, libres int, normales int, ocupados int, feriado text, cerrado boolean)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare d date; v_desde date := greatest(coalesce(p_desde, public._hoy_py()), public._hoy_py()); v_dias int := least(greatest(coalesce(p_dias, 42), 1), 62);
begin
  for i in 0 .. v_dias - 1 loop
    d := v_desde + i;
    return query
      select d, count(*) filter (where h.libre)::int, count(*) filter (where h.libre and not h.costo_extra)::int,
             count(*) filter (where not h.libre)::int,
             (select f.nombre from public.feriados f where f.fecha = d),
             exists (select 1 from public.bloqueos b where b.fecha = d)
      from public.horarios_del_dia(d, p_servicio) h;
  end loop;
end $$;
revoke all on function public.calendario_reservas(text, date, int) from public;
grant execute on function public.calendario_reservas(text, date, int) to anon, authenticated;

-- 4) Columnas nuevas de reservas
alter table public.reservas add column if not exists recargo_gs bigint not null default 0;
alter table public.reservas add column if not exists adicional_ondas_gs bigint not null default 0;

-- 5) Alta de reservas (misma lógica que la versión aplicada el 2026-12-06: tope 10 pendientes por teléfono en 24 h)
drop function if exists public.crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean);
drop function if exists public._crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean);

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
v_fin := p_inicio + make_interval(mins => s.duracion_min);
else
-- Eventos u "horario a coordinar": no ocupa agenda hasta que Tania la confirme.
if p_inicio is not null then
v_fin := p_inicio + make_interval(mins => coalesce(s.duracion_min, 60));
v_extra := public._fuera_de_horario(p_inicio, v_fin);
elsif p_fecha_preferida is not null then
-- A coordinar: se sabe el recargo solo si el día es domingo o feriado (si no, lo define Tania al confirmar la hora).
v_extra := extract(dow from p_fecha_preferida) = 0 or public._es_feriado(p_fecha_preferida);
end if;
end if;
-- Recargo y adicional: siempre calculados acá (el navegador solo informa si quiere el peinado).
if s.id is not null and s.categoria <> 'academia' then
v_recargo := case when coalesce(v_extra, false) then coalesce(a.recargo_fuera_horario_gs, 50000) else 0 end;
v_ondas := case when coalesce(p_ondas, false) then coalesce(a.adicional_ondas_gs, 130000) else 0 end;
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

CREATE OR REPLACE FUNCTION public.crear_reserva(p_servicio text, p_nombre text, p_telefono text, p_inicio timestamp with time zone DEFAULT NULL::timestamp with time zone, p_fecha_preferida date DEFAULT NULL::date, p_hora_preferida text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_notas text DEFAULT NULL::text, p_pago text DEFAULT 'sena'::text, p_personas integer DEFAULT NULL::integer, p_borrador boolean DEFAULT false, p_ondas boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
begin
return public._crear_reserva(p_servicio, p_nombre, p_telefono, p_inicio, p_fecha_preferida, p_hora_preferida,
p_email, p_notas, p_pago, p_personas, p_borrador, p_ondas);
exception when sqlstate 'P0001' then
return jsonb_build_object('ok', false, 'error', sqlerrm);
end $function$;

revoke all on function public.crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean) from public;
grant execute on function public.crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean) to anon, authenticated, service_role;

-- Monto a pagar en el paso de pago: si eligió "total", usa el total calculado (con recargo y peinado).
CREATE OR REPLACE FUNCTION public.datos_pago_reserva(p_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
declare r public.reservas; p public.ajustes_privados; v_txt text; v_monto bigint;
begin
select * into r from public.reservas where id = p_id and estado not in ('rechazada', 'cancelada') and creado > now() - interval '30 days' and (estado <> 'borrador' or creado > now() - interval '48 hours');
if r.id is null then return jsonb_build_object('ok', false, 'error', 'NO_ENCONTRADA'); end if;
select * into p from public.ajustes_privados where id = 1;
v_txt := case when r.pago = 'sena' and nullif(r.sena_ref, '') is not null then r.sena_ref
              when r.total_gs is not null and (coalesce(r.recargo_gs, 0) + coalesce(r.adicional_ondas_gs, 0)) > 0
                then 'Gs. ' || replace(to_char(r.total_gs, 'FM999G999G999'), ',', '.')
              else r.precio_ref end;
v_monto := nullif(regexp_replace(coalesce(substring(coalesce(v_txt, '') from '(\d{1,3}(?:\.\d{3})+|\d{4,})'), ''), '\D', '', 'g'), '')::bigint;
return jsonb_build_object('ok', true, 'id', r.id, 'datos_pago', coalesce(p.datos_pago, ''),
'es_sena', r.pago = 'sena' and nullif(r.sena_ref, '') is not null, 'monto_texto', v_txt, 'monto_gs', v_monto,
'servicio', r.servicio_nombre, 'comprobante_estado', r.comprobante_estado);
end $function$;

notify pgrst, 'reload schema';

-- Verificación rápida (debe listar 06:00…22:00 con costo_extra en domingo; 24 feriados):
-- select * from public.horarios_del_dia(public._hoy_py() + 1, 'maquillaje-social');
-- select count(*) from public.feriados;

-- Texto de la política de horario que se muestra en la web (Tania lo puede cambiar después en Ajustes).
update public.ajustes set politica_horario = 'Domingos, feriados y horarios fuera del horario habitual (lunes a viernes de 09:00 a 20:00, sábados de 09:00 a 16:00) tienen un costo adicional de Gs. 50.000, una sola vez por reserva.'
where id = 1 and politica_horario is distinct from 'Domingos, feriados y horarios fuera del horario habitual (lunes a viernes de 09:00 a 20:00, sábados de 09:00 a 16:00) tienen un costo adicional de Gs. 50.000, una sola vez por reserva.';
