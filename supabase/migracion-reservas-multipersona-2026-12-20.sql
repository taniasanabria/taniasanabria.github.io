-- =====================================================================================================
-- Migracion 2026-12-20 - Reservas multipersona: precio, peinado y duracion por persona (t197u, t198u)
--
-- Pedidos de Harold:
--  1) Si una reserva tiene 2 o mas personas, suma el precio de todas (nunca deja el precio de 1).
--     Cada persona puede elegir su propio servicio de maquillaje y si incluye peinado en ondas (+Gs. 130.000).
--     El recargo por domingo/feriado/fuera de horario (+Gs. 50.000) se cobra una sola vez por reserva.
--  2) Duracion y bloqueo continuo en agenda y base de datos:
--     - 30 min por cada persona de maquillaje sin peinado.
--     - 60 min (1 hora) por cada persona de maquillaje con peinado.
--     - El tiempo total bloqueado es la suma de todas las personas de la reserva.
--     - Estetica, eventos y cursos de perfeccionamiento mantienen su propia duracion real.
--  3) Sincronizacion completa con la agenda (/agenda/): al crear o editar una reserva y agregar/quitar
--     personas, se guardan detalle_personas, personas, adicional_ondas_gs, recargo_gs, total_gs y fin_bloqueo.
--
-- Idempotente: se puede ejecutar mas de una vez en el SQL Editor de Supabase.
-- =====================================================================================================

-- 1) Columna detalle_personas en reservas -------------------------------------------------------------
alter table public.reservas add column if not exists detalle_personas jsonb;
comment on column public.reservas.detalle_personas is 'Desglose por persona/grupo: [{servicio_id, nombre, cantidad, ondas, precio_unit, sena_unit, ondas_gs, dur_min}] (t197u/t198u).';

-- 2) Calculo de duracion de bloqueo real (t197u/t198u) ------------------------------------------------
create or replace function public._duracion_bloqueo_reserva(
  p_servicio text,
  p_inicio timestamptz,
  p_fin timestamptz,
  p_personas int default 1,
  p_ondas_gs bigint default 0,
  p_detalle jsonb default null
) returns int
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $f$
declare
  v_total int := 0;
  v_elem jsonb;
  v_sid text;
  v_cant int;
  v_ondas boolean;
  v_dur_unit int;
  v_s_dur int;
begin
  -- Caso 1: desglose explicito por persona / grupo
  if p_detalle is not null and jsonb_typeof(p_detalle) = 'array' and jsonb_array_length(p_detalle) > 0 then
    for v_elem in select * from jsonb_array_elements(p_detalle) loop
      v_sid := coalesce(nullif(btrim(v_elem ->> 'servicio_id'), ''), p_servicio);
      v_cant := least(greatest(coalesce(nullif(v_elem ->> 'cantidad', '')::numeric, 1)::int, 1), 500);
      v_ondas := coalesce((v_elem ->> 'ondas')::boolean, false);
      if public._es_servicio_maquillaje(v_sid) then
        v_dur_unit := case when v_ondas then 60 else 30 end;
      else
        select s.duracion_min into v_s_dur from public.servicios s where s.id = v_sid;
        v_dur_unit := coalesce(v_s_dur, 60) + case when v_ondas then 30 else 0 end;
      end if;
      v_total := v_total + (v_cant * v_dur_unit);
    end loop;
    return greatest(v_total, 30);
  end if;

  -- Caso 2: servicio de maquillaje sin desglose (1 persona o N personas iguales)
  if public._es_servicio_maquillaje(p_servicio) then
    v_cant := least(greatest(coalesce(p_personas, 1), 1), 500);
    v_ondas := coalesce(p_ondas_gs, 0) > 0;
    return v_cant * (case when v_ondas then 60 else 30 end);
  end if;

  -- Caso 3: estetica, eventos, cursos de perfeccionamiento -> su duracion real
  if p_inicio is not null and p_fin is not null and p_fin > p_inicio then
    return greatest(1, round(extract(epoch from (p_fin - p_inicio)) / 60.0)::int);
  end if;
  select s.duracion_min into v_s_dur from public.servicios s where s.id = p_servicio;
  return coalesce(v_s_dur, 60);
end $f$;
revoke all on function public._duracion_bloqueo_reserva(text, timestamptz, timestamptz, int, bigint, jsonb) from public, anon, authenticated;

-- Fin del bloqueo de un turno (sobrecarga de 6 args; se mantiene la de 3 args por compatibilidad)
create or replace function public._fin_bloqueo_turno(
  p_servicio text,
  p_inicio timestamptz,
  p_fin timestamptz,
  p_personas int,
  p_ondas_gs bigint,
  p_detalle jsonb
) returns timestamptz
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select case
    when p_inicio is null then p_fin
    else p_inicio + make_interval(mins => public._duracion_bloqueo_reserva(p_servicio, p_inicio, p_fin, p_personas, p_ondas_gs, p_detalle))
  end
$f$;
revoke all on function public._fin_bloqueo_turno(text, timestamptz, timestamptz, int, bigint, jsonb) from public, anon, authenticated;

-- Trigger reservas_antes: calcula fin (si falta) y fin_bloqueo segun detalle_personas / personas / peinado.
create or replace function public._reservas_antes()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_dur int;
  v_usa boolean;
  v_dur_bloq int;
begin
  select duracion_min, usa_turno into v_dur, v_usa from public.servicios where id = new.servicio_id;
  v_dur_bloq := public._duracion_bloqueo_reserva(new.servicio_id, new.inicio, new.fin, new.personas, new.adicional_ondas_gs, new.detalle_personas);
  if new.inicio is not null and new.fin is null then
    new.fin := new.inicio + make_interval(mins => coalesce(v_dur_bloq, v_dur, 60));
  elsif new.inicio is not null and new.fin is not null and (
    (new.detalle_personas is not null and jsonb_typeof(new.detalle_personas) = 'array' and jsonb_array_length(new.detalle_personas) > 0)
    or (public._es_servicio_maquillaje(new.servicio_id) and (coalesce(new.personas, 1) > 1 or coalesce(new.adicional_ondas_gs, 0) > 0))
  ) then
    if new.fin < new.inicio + make_interval(mins => v_dur_bloq) then
      new.fin := new.inicio + make_interval(mins => v_dur_bloq);
    end if;
  end if;
  if new.bloquea is null then
    new.bloquea := coalesce(v_usa, false) and new.inicio is not null;
  end if;
  if new.fecha_preferida is null and new.inicio is not null then
    new.fecha_preferida := (new.inicio at time zone public._zona())::date;
  end if;
  new.fin_bloqueo := public._fin_bloqueo_turno(new.servicio_id, new.inicio, new.fin, new.personas, new.adicional_ondas_gs, new.detalle_personas);
  new.actualizado := now();
  return new;
end $$;

-- Si cambia la categoria de un servicio, recalcular fin_bloqueo con la nueva firma.
create or replace function public._servicios_recalcular_bloqueo() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
begin
  if new.categoria is distinct from old.categoria then
    update public.reservas r
    set fin_bloqueo = public._fin_bloqueo_turno(r.servicio_id, r.inicio, r.fin, r.personas, r.adicional_ondas_gs, r.detalle_personas)
    where r.servicio_id = new.id
      and r.fin_bloqueo is distinct from public._fin_bloqueo_turno(r.servicio_id, r.inicio, r.fin, r.personas, r.adicional_ondas_gs, r.detalle_personas);
  end if;
  return null;
end $f$;

-- Recalcula fin_bloqueo en reservas existentes (sin romper turnos ya guardados que puedan solaparse)
do $rec$
declare x record;
begin
  for x in
    select r.id,
           public._fin_bloqueo_turno(r.servicio_id, r.inicio, r.fin, r.personas, r.adicional_ondas_gs, r.detalle_personas) as nuevo_fb
    from public.reservas r
    where r.inicio is not null
      and r.fin_bloqueo is distinct from public._fin_bloqueo_turno(r.servicio_id, r.inicio, r.fin, r.personas, r.adicional_ondas_gs, r.detalle_personas)
    order by r.inicio
  loop
    begin
      update public.reservas set fin_bloqueo = x.nuevo_fb where id = x.id;
    exception when exclusion_violation then
      update public.reservas set bloquea = false, fin_bloqueo = x.nuevo_fb where id = x.id;
    end;
  end loop;
end $rec$;

-- 3) horarios_del_dia, horarios_libres y calendario_reservas con p_duracion_min opcional --------------
drop function if exists public.calendario_reservas(text, date, int);
drop function if exists public.calendario_reservas(text, date, int, int);
drop function if exists public.horarios_libres(date, text);
drop function if exists public.horarios_libres(date, text, int);
drop function if exists public.horarios_del_dia(date, text);
drop function if exists public.horarios_del_dia(date, text, int);

create or replace function public.horarios_del_dia(
  p_fecha date,
  p_servicio text,
  p_duracion_min int default null
)
returns table(inicio timestamp with time zone, hora text, costo_extra boolean, libre boolean)
language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
#variable_conflict use_column
declare a public.ajustes; s public.servicios; v_hoy date; v_dur int; v_dow int; v_especial boolean; v_var jsonb;
begin
  select * into a from public.ajustes where id = 1;
  if not found then return; end if;
  s := public._servicio_de(p_servicio);
  if s.id is null or not s.activo or not s.usa_turno then return; end if;
  v_hoy := (now() at time zone a.zona_horaria)::date;
  if p_fecha is null or p_fecha < v_hoy or p_fecha > v_hoy + a.dias_reserva_max then return; end if;
  if exists (select 1 from public.bloqueos b where b.fecha = p_fecha) then return; end if;

  select v into v_var
  from jsonb_array_elements(case when jsonb_typeof(s.extra -> 'variantes') = 'array' then s.extra -> 'variantes' else '[]'::jsonb end) v
  where v ->> 'id' = p_servicio;

  v_dur := case when v_var ->> 'duracion_min' ~ '^\d{2,3}$' then (v_var ->> 'duracion_min')::int else s.duracion_min end;
  -- t191u + t197u: maquillaje 1 persona sin peinado = 30 min; si llega p_duracion_min (peinado o multipersona), se usa ese bloque continuo.
  if p_duracion_min is not null and p_duracion_min > 0 then
    v_dur := least(greatest(p_duracion_min, 30), 1440);
  elsif v_var is null and s.categoria = 'maquillaje' then
    v_dur := least(coalesce(v_dur, 30), 30);
  end if;

  v_dow := extract(dow from p_fecha)::int;
  v_especial := v_dow = 0 or public._es_feriado(p_fecha);

  return query
  with normales as (
    select h.abre as desde, h.cierra as hasta from public.horario_semanal h where h.dia = v_dow and not v_especial
    union all
    select t.inicio, t.fin from public.turnos_extra t where t.fecha = p_fecha and not t.costo_extra and not v_especial
  ), ventanas as (
    select a.hora_extendida_desde as desde, a.hora_extendida_hasta as hasta
    union all
    select t.inicio, t.fin from public.turnos_extra t where t.fecha = p_fecha
  ), candidatos as (
    select distinct (g.t at time zone a.zona_horaria) as ini from ventanas w
    cross join lateral generate_series(
      p_fecha + w.desde,
      p_fecha + w.hasta - make_interval(mins => v_dur),
      make_interval(mins => a.intervalo_min)
    ) as g(t)
    where p_fecha + w.hasta - make_interval(mins => v_dur) >= p_fecha + w.desde
  ), ocup as (
    select o.inicio as oi, o.fin as ofi from public._intervalos_ocupados(p_fecha - 1, p_fecha + 1) o
  )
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

revoke all on function public.horarios_del_dia(date, text, int) from public;
grant execute on function public.horarios_del_dia(date, text, int) to anon, authenticated, service_role;

create or replace function public.horarios_libres(
  p_fecha date,
  p_servicio text,
  p_duracion_min int default null
)
returns table(inicio timestamp with time zone, hora text, costo_extra boolean)
language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  return query
    select h.inicio, h.hora, h.costo_extra
    from public.horarios_del_dia(p_fecha, p_servicio, p_duracion_min) h
    where h.libre;
end $function$;

revoke all on function public.horarios_libres(date, text, int) from public;
grant execute on function public.horarios_libres(date, text, int) to anon, authenticated, service_role;

create or replace function public.calendario_reservas(
  p_servicio text,
  p_desde date default null,
  p_dias int default 42,
  p_duracion_min int default null
)
returns table (fecha date, libres int, normales int, ocupados int, feriado text, cerrado boolean)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  d date;
  v_desde date := greatest(coalesce(p_desde, public._hoy_py()), public._hoy_py());
  v_dias int := least(greatest(coalesce(p_dias, 42), 1), 62);
begin
  for i in 0 .. v_dias - 1 loop
    d := v_desde + i;
    return query
      select d, count(*) filter (where h.libre)::int, count(*) filter (where h.libre and not h.costo_extra)::int,
             count(*) filter (where not h.libre)::int,
             (select f.nombre from public.feriados f where f.fecha = d),
             exists (select 1 from public.bloqueos b where b.fecha = d)
      from public.horarios_del_dia(d, p_servicio, p_duracion_min) h;
  end loop;
end $$;

revoke all on function public.calendario_reservas(text, date, int, int) from public;
grant execute on function public.calendario_reservas(text, date, int, int) to anon, authenticated, service_role;

-- 4) _crear_reserva y crear_reserva con soporte multipersona (p_detalle_personas) ---------------------
drop function if exists public.crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean);
drop function if exists public._crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean);
drop function if exists public.crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean,jsonb);
drop function if exists public._crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean,jsonb);

create or replace function public._crear_reserva(
  p_servicio text,
  p_nombre text,
  p_telefono text,
  p_inicio timestamp with time zone default null,
  p_fecha_preferida date default null,
  p_hora_preferida text default null,
  p_email text default null,
  p_notas text default null,
  p_pago text default 'sena',
  p_personas integer default null,
  p_borrador boolean default false,
  p_ondas boolean default false,
  p_detalle_personas jsonb default null
)
returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare
  s public.servicios;
  s_it public.servicios;
  a public.ajustes;
  v_var jsonb;
  v_var_it jsonb;
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_tel text := btrim(coalesce(p_telefono, ''));
  v_dig text := regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g');
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_notas text := nullif(btrim(coalesce(p_notas, '')), '');
  v_servicio_nombre text;
  v_precio text;
  v_sena text;
  v_base bigint;
  v_sena_gs bigint;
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
  v_dur_bloqueo int;
  v_personas int := p_personas;
  v_detalle_norm jsonb := null;
  v_elem jsonb;
  v_sid text;
  v_cant int;
  v_con_ondas boolean;
  v_p_unit bigint;
  v_s_unit bigint;
  v_o_unit bigint;
  v_d_unit int;
  v_nom_it text;
  v_prec_txt text;
  v_sena_txt text;
  v_sum_personas int := 0;
  v_sum_base bigint := 0;
  v_sum_ondas bigint := 0;
  v_sum_sena bigint := 0;
  v_sum_dur int := 0;
  v_partes text[] := array[]::text[];
  v_ondas_tarifa bigint;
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
  v_ondas_tarifa := coalesce(a.adicional_ondas_gs, 130000);

  if p_servicio = 'consulta' then
    v_servicio_nombre := 'Consulta general';
  else
    s := public._servicio_de(p_servicio);
    if s.id is null or not s.activo then raise exception 'SERVICIO_NO_DISPONIBLE' using errcode = 'P0001'; end if;
    select v into v_var
    from jsonb_array_elements(case when jsonb_typeof(s.extra -> 'variantes') = 'array' then s.extra -> 'variantes' else '[]'::jsonb end) v
    where v ->> 'id' = p_servicio;
    v_dur := case when v_var ->> 'duracion_min' ~ '^\d{2,3}$' then (v_var ->> 'duracion_min')::int end;
    v_servicio_nombre := coalesce(v_var ->> 'nombreReserva', s.extra ->> 'nombreReserva', s.nombre);
    v_precio := coalesce(v_var ->> 'precioReserva', v_var ->> 'precio', s.precio_reserva_texto, s.precio_texto);
    v_sena := case
      when v_var is not null then nullif(v_var ->> 'sena', '')
      when s.sena_gs is not null then 'Gs. ' || replace(to_char(s.sena_gs, 'FM999G999G999'), ',', '.')
    end;
    v_base := case when v_var is null then s.precio_gs
      else nullif(regexp_replace(coalesce(substring(coalesce(v_precio, '') from '(\d{1,3}(?:\.\d{3})+|\d{4,})'), ''), '\D', '', 'g'), '')::bigint end;
    v_sena_gs := case when v_var is null then s.sena_gs
      else nullif(regexp_replace(coalesce(substring(coalesce(v_sena, '') from '(\d{1,3}(?:\.\d{3})+|\d{4,})'), ''), '\D', '', 'g'), '')::bigint end;
  end if;

  -- Desglose multipersona (t197u/t198u): el servidor recalcula precios, peinado, sena y duracion
  if p_detalle_personas is not null and jsonb_typeof(p_detalle_personas) = 'array' and jsonb_array_length(p_detalle_personas) > 0 then
    if jsonb_array_length(p_detalle_personas) > 50 then raise exception 'PERSONAS_INVALIDO' using errcode = 'P0001'; end if;
    v_detalle_norm := '[]'::jsonb;
    for v_elem in select * from jsonb_array_elements(p_detalle_personas) loop
      v_sid := coalesce(nullif(btrim(v_elem ->> 'servicio_id'), ''), p_servicio);
      s_it := public._servicio_de(v_sid);
      if s_it.id is null or not s_it.activo then raise exception 'SERVICIO_NO_DISPONIBLE' using errcode = 'P0001'; end if;
      select v into v_var_it
      from jsonb_array_elements(case when jsonb_typeof(s_it.extra -> 'variantes') = 'array' then s_it.extra -> 'variantes' else '[]'::jsonb end) v
      where v ->> 'id' = v_sid;
      v_cant := coalesce(nullif(v_elem ->> 'cantidad', '')::numeric, 1)::int;
      if v_cant < 1 or v_cant > 500 then raise exception 'PERSONAS_INVALIDO' using errcode = 'P0001'; end if;
      v_con_ondas := coalesce((v_elem ->> 'ondas')::boolean, false) and s_it.categoria <> 'academia';
      v_nom_it := coalesce(v_var_it ->> 'nombreReserva', s_it.extra ->> 'nombreReserva', s_it.nombre);
      v_prec_txt := coalesce(v_var_it ->> 'precioReserva', v_var_it ->> 'precio', s_it.precio_reserva_texto, s_it.precio_texto);
      v_sena_txt := case when v_var_it is not null then nullif(v_var_it ->> 'sena', '') end;
      v_p_unit := coalesce(
        case when v_var_it is null then s_it.precio_gs
             else nullif(regexp_replace(coalesce(substring(coalesce(v_prec_txt, '') from '(\d{1,3}(?:\.\d{3})+|\d{4,})'), ''), '\D', '', 'g'), '')::bigint end,
        0
      );
      v_s_unit := coalesce(
        case when v_var_it is null then s_it.sena_gs
             else nullif(regexp_replace(coalesce(substring(coalesce(v_sena_txt, '') from '(\d{1,3}(?:\.\d{3})+|\d{4,})'), ''), '\D', '', 'g'), '')::bigint end,
        0
      );
      v_o_unit := case when v_con_ondas then v_ondas_tarifa else 0 end;
      if s_it.categoria = 'maquillaje' then
        v_d_unit := case when v_con_ondas then 60 else 30 end;
      else
        v_d_unit := coalesce(
          case when v_var_it ->> 'duracion_min' ~ '^\d{2,3}$' then (v_var_it ->> 'duracion_min')::int end,
          s_it.duracion_min, 60
        ) + case when v_con_ondas then 30 else 0 end;
      end if;

      v_sum_personas := v_sum_personas + v_cant;
      v_sum_base := v_sum_base + (v_cant * v_p_unit);
      v_sum_ondas := v_sum_ondas + (v_cant * v_o_unit);
      v_sum_sena := v_sum_sena + (v_cant * v_s_unit);
      v_sum_dur := v_sum_dur + (v_cant * v_d_unit);

      v_partes := array_append(v_partes, (case when v_cant > 1 then v_cant || 'x ' else '' end) || v_nom_it || (case when v_con_ondas then ' + peinado' else '' end));
      v_detalle_norm := v_detalle_norm || jsonb_build_array(jsonb_build_object(
        'servicio_id', s_it.id,
        'nombre', v_nom_it,
        'cantidad', v_cant,
        'ondas', v_con_ondas,
        'precio_unit', v_p_unit,
        'sena_unit', v_s_unit,
        'ondas_gs', v_o_unit,
        'dur_min', v_d_unit
      ));
    end loop;

    if v_sum_personas < 1 or v_sum_personas > 500 then raise exception 'PERSONAS_INVALIDO' using errcode = 'P0001'; end if;
    v_personas := v_sum_personas;
    v_base := v_sum_base;
    v_ondas := v_sum_ondas;
    v_dur_bloqueo := v_sum_dur;
    v_precio := 'Gs. ' || replace(to_char(v_sum_base, 'FM999G999G999'), ',', '.');
    if v_sum_sena > 0 then
      v_sena := 'Gs. ' || replace(to_char(v_sum_sena, 'FM999G999G999'), ',', '.');
    end if;
    if v_sum_personas > 1 or jsonb_array_length(v_detalle_norm) > 1 then
      v_servicio_nombre := left(v_sum_personas || ' personas: ' || array_to_string(v_partes, ' + '), 200);
    end if;
  else
    -- Sin desglose: si es maquillaje con N personas, multiplicar precio, peinado, sena y duracion
    if s.id is not null and s.categoria = 'maquillaje' then
      v_cant := greatest(coalesce(v_personas, 1), 1);
      v_con_ondas := coalesce(p_ondas, false);
      v_dur_bloqueo := v_cant * (case when v_con_ondas then 60 else 30 end);
      if v_cant > 1 then
        if v_base is not null then
          v_base := v_base * v_cant;
          v_precio := 'Gs. ' || replace(to_char(v_base, 'FM999G999G999'), ',', '.');
        end if;
        if v_sena_gs is not null and v_sena_gs > 0 then
          v_sena := 'Gs. ' || replace(to_char(v_sena_gs * v_cant, 'FM999G999G999'), ',', '.');
        end if;
      end if;
      v_ondas := case when v_con_ondas then v_ondas_tarifa * v_cant else 0 end;
    else
      v_dur_bloqueo := coalesce(v_dur, s.duracion_min, 60) + case when coalesce(p_ondas, false) and s.categoria <> 'academia' then 30 else 0 end;
      if s.id is not null and s.categoria <> 'academia' then
        v_ondas := case when coalesce(p_ondas, false) then v_ondas_tarifa else 0 end;
      end if;
    end if;
  end if;

  if p_inicio is not null and p_inicio < now() then raise exception 'FECHA_PASADA' using errcode = 'P0001'; end if;

  if s.id is not null and s.usa_turno and p_inicio is not null then
    select h.costo_extra into v_extra
    from public.horarios_libres((p_inicio at time zone v_zona)::date, p_servicio, v_dur_bloqueo) h
    where h.inicio = p_inicio;
    if not found then raise exception 'HORARIO_NO_DISPONIBLE' using errcode = 'P0001'; end if;
    v_bloquea := true;
    v_fin := p_inicio + make_interval(mins => v_dur_bloqueo);
  else
    if p_inicio is not null then
      v_fin := p_inicio + make_interval(mins => coalesce(v_dur_bloqueo, v_dur, s.duracion_min, 60));
      v_extra := public._fuera_de_horario(p_inicio, v_fin);
    elsif p_fecha_preferida is not null then
      v_extra := extract(dow from p_fecha_preferida) = 0 or public._es_feriado(p_fecha_preferida);
    end if;
  end if;

  -- Recargo fuera de horario / domingo / feriado: una sola vez por reserva
  if s.id is not null and (s.categoria <> 'academia' or s.extra ->> 'modo' = 'a_coordinar') then
    v_recargo := case when coalesce(v_extra, false) then coalesce(a.recargo_fuera_horario_gs, 50000) else 0 end;
  end if;

  v_total := case when v_base is not null then v_base + v_recargo + v_ondas end;
  v_fecha := coalesce(p_fecha_preferida, (p_inicio at time zone v_zona)::date);

  begin
    insert into public.reservas (
      servicio_id, variante_id, servicio_nombre, precio_ref, sena_ref, inicio, fin,
      fecha_preferida, hora_preferida, bloquea, costo_extra, cliente_nombre, cliente_telefono,
      cliente_email, personas, notas, pago, estado, origen, recargo_gs, adicional_ondas_gs, total_gs, detalle_personas
    ) values (
      s.id, case when v_var is not null then p_servicio end, v_servicio_nombre, v_precio, v_sena, p_inicio, v_fin,
      v_fecha, p_hora_preferida, v_bloquea, coalesce(v_extra, false),
      v_nombre, v_tel, v_email, coalesce(v_personas, 1), v_notas, p_pago,
      case when coalesce(p_borrador, false) then 'borrador' else 'pendiente' end, 'web',
      v_recargo, v_ondas, v_total, v_detalle_norm
    ) returning id into v_id;
  exception when exclusion_violation then
    raise exception 'HORARIO_NO_DISPONIBLE' using errcode = 'P0001';
  end;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'estado', case when coalesce(p_borrador, false) then 'borrador' else 'pendiente' end,
    'costo_extra', coalesce(v_extra, false),
    'recargo_gs', v_recargo,
    'adicional_ondas_gs', v_ondas,
    'total_gs', v_total,
    'personas', coalesce(v_personas, 1),
    'duracion_min', v_dur_bloqueo
  );
end $function$;

revoke all on function public._crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean,jsonb) from public, anon, authenticated;
grant execute on function public._crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean,jsonb) to service_role;

create or replace function public.crear_reserva(
  p_servicio text,
  p_nombre text,
  p_telefono text,
  p_inicio timestamp with time zone default null,
  p_fecha_preferida date default null,
  p_hora_preferida text default null,
  p_email text default null,
  p_notas text default null,
  p_pago text default 'sena',
  p_personas integer default null,
  p_borrador boolean default false,
  p_ondas boolean default false,
  p_detalle_personas jsonb default null
)
returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  return public._crear_reserva(
    p_servicio, p_nombre, p_telefono, p_inicio, p_fecha_preferida, p_hora_preferida,
    p_email, p_notas, p_pago, p_personas, p_borrador, p_ondas, p_detalle_personas
  );
exception when sqlstate 'P0001' then
  return jsonb_build_object('ok', false, 'error', sqlerrm);
end $function$;

revoke all on function public.crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean,jsonb) from public;
grant execute on function public.crear_reserva(text,text,text,timestamptz,date,text,text,text,text,integer,boolean,boolean,jsonb) to anon, authenticated, service_role;

-- 5) datos_pago_reserva: usar siempre total_gs cuando pago = 'total' y total_gs esta calculado --------
create or replace function public.datos_pago_reserva(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r public.reservas; p public.ajustes_privados; v_txt text; v_monto bigint;
begin
  select * into r from public.reservas
  where id = p_id and estado not in ('rechazada', 'cancelada')
    and creado > now() - interval '30 days'
    and (estado <> 'borrador' or creado > now() - interval '48 hours');
  if r.id is null then return jsonb_build_object('ok', false, 'error', 'NO_ENCONTRADA'); end if;
  select * into p from public.ajustes_privados where id = 1;
  v_txt := case
    when r.pago = 'sena' and nullif(r.sena_ref, '') is not null then r.sena_ref
    when r.total_gs is not null and r.total_gs > 0
      then 'Gs. ' || replace(to_char(r.total_gs, 'FM999G999G999'), ',', '.')
    else r.precio_ref
  end;
  v_monto := nullif(regexp_replace(coalesce(substring(coalesce(v_txt, '') from '(\d{1,3}(?:\.\d{3})+|\d{4,})'), ''), '\D', '', 'g'), '')::bigint;
  return jsonb_build_object(
    'ok', true, 'id', r.id, 'datos_pago', coalesce(p.datos_pago, ''),
    'es_sena', r.pago = 'sena' and nullif(r.sena_ref, '') is not null,
    'monto_texto', v_txt, 'monto_gs', v_monto,
    'servicio', r.servicio_nombre, 'comprobante_estado', r.comprobante_estado
  );
end $function$;

-- 6) _app_reserva: sincroniza detalle_personas, ondas, recargo, duracion extendida y servicio ---------
create or replace function public._app_reserva(it jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  d jsonb := coalesce(it -> 'd', '{}'::jsonb);
  v_app text := public._txt(it, 'app_id', 64);
  v_web uuid := case when coalesce(it ->> 'web_id', '') ~ '^[0-9a-f-]{36}$' then (it ->> 'web_id')::uuid end;
  v_mod timestamptz := to_timestamp(coalesce(nullif(it ->> 'mod', '')::numeric, 0) / 1000.0);
  r public.reservas; s public.servicios;
  v_est_app text := coalesce(public._txt(d, 'estado', 20), 'pendiente');
  v_est text; v_ini timestamptz; v_fin timestamptz; v_fecha date; v_hora text; v_dur int; v_coord boolean;
  v_nombre text; v_tel text; v_email text; v_bloq boolean; v_existe boolean;
  v_det jsonb; v_ondas bigint; v_recargo bigint; v_personas int; v_srv_nom text; v_notas text;
begin
  if v_app is null and v_web is null then raise exception 'SIN_ID' using errcode = '22023'; end if;
  perform set_config('tania.desde_app', '1', true);
  if v_web is not null then select * into r from public.reservas where id = v_web for update; end if;
  if r.id is null and v_app is not null then select * into r from public.reservas where app_id = v_app for update; end if;
  v_existe := r.id is not null;

  if coalesce((it ->> 'borrado')::boolean, false) then
    if not v_existe then return jsonb_build_object('ok', true, 'resultado', 'no_existe'); end if;
    if r.inscripcion_id is not null then
      update public.inscripciones set estado = 'cancelada' where id = r.inscripcion_id and estado <> 'cancelada';
    elsif r.estado not in ('cancelada', 'rechazada') then
      update public.reservas set estado = 'cancelada', app_estado = 'cancelada' where id = r.id;
    end if;
    select * into r from public.reservas where id = r.id;
    return jsonb_build_object('ok', true, 'resultado', 'borrado', 'fila', to_jsonb(r));
  end if;

  if v_existe and r.web_mod is not null and r.web_mod > v_mod then
    return jsonb_build_object('ok', true, 'resultado', 'conflicto', 'fila', to_jsonb(r));
  end if;

  v_est := case v_est_app when 'confirmada' then 'aprobada' when 'realizada' then 'pagada' when 'cancelada' then 'cancelada' else 'pendiente' end;
  v_fecha := case when coalesce(d ->> 'fecha', '') ~ '^\d{4}-\d{2}-\d{2}$' then (d ->> 'fecha')::date end;
  v_hora := case when coalesce(d ->> 'hora', '') ~ '^\d{1,2}:\d{2}$' then lpad(d ->> 'hora', 5, '0') end;
  v_coord := coalesce((d ->> 'a_coordinar')::boolean, false);
  v_dur := least(greatest(coalesce(nullif(d ->> 'dur', '')::numeric, 60)::int, 10), 15000);
  if v_fecha is not null and v_hora is not null and not v_coord then
    v_ini := (v_fecha + v_hora::time) at time zone public._zona();
    v_fin := v_ini + make_interval(mins => v_dur);
  end if;
  v_nombre := coalesce(public._txt(d, 'nombre', 120), 'Sin nombre');
  if length(v_nombre) < 2 then v_nombre := v_nombre || '.'; end if;
  v_tel := public._txt(d, 'tel', 30); if v_tel is null or length(v_tel) < 6 then v_tel := U&'sin tel\00E9fono'; end if;
  v_email := lower(public._txt(d, 'email', 160));
  v_bloq := v_ini is not null and v_est in ('pendiente', 'aprobada', 'pagada');
  v_det := case when jsonb_typeof(d -> 'detalle_personas') = 'array' and jsonb_array_length(d -> 'detalle_personas') > 0 then d -> 'detalle_personas' else null end;
  v_ondas := coalesce(public._big(d, 'ondas'), 0);
  v_recargo := coalesce(public._big(d, 'recargo'), 0);
  v_personas := least(greatest(coalesce(nullif(d ->> 'personas', '')::numeric, 1)::int, 1), 500);
  v_srv_nom := public._txt(d, 'servicio_nombre', 200);
  v_notas := public._txt(d, 'notas', 2000);

  if not v_existe then
    s := public._servicio_de(public._txt(d, 'servicio', 80));
    begin
      insert into public.reservas (
        servicio_id, servicio_nombre, inicio, fin, fecha_preferida, hora_preferida, bloquea,
        cliente_nombre, cliente_telefono, cliente_email, personas, notas, pago, estado, origen,
        app_id, app_estado, total_gs, pagado_gs, adicional_ondas_gs, recargo_gs, detalle_personas
      ) values (
        s.id, coalesce(v_srv_nom, s.nombre, 'Turno'), v_ini, v_fin, v_fecha,
        case when v_coord then 'a coordinar' else v_hora end, v_bloq, v_nombre, v_tel, v_email,
        v_personas, v_notas, 'sena', v_est, 'app',
        v_app, v_est_app, public._big(d, 'precio'), public._big(d, 'pagado'), v_ondas, v_recargo, v_det
      ) returning * into r;
    exception when exclusion_violation then
      insert into public.reservas (
        servicio_id, servicio_nombre, inicio, fin, fecha_preferida, hora_preferida, bloquea,
        cliente_nombre, cliente_telefono, cliente_email, personas, notas, pago, estado, origen,
        app_id, app_estado, total_gs, pagado_gs, adicional_ondas_gs, recargo_gs, detalle_personas
      ) values (
        s.id, coalesce(v_srv_nom, s.nombre, 'Turno'), v_ini, v_fin, v_fecha,
        case when v_coord then 'a coordinar' else v_hora end, false, v_nombre, v_tel, v_email,
        v_personas, v_notas, 'sena', v_est, 'app',
        v_app, v_est_app, public._big(d, 'precio'), public._big(d, 'pagado'), v_ondas, v_recargo, v_det
      ) returning * into r;
    end;
    return jsonb_build_object('ok', true, 'resultado', 'creada', 'fila', to_jsonb(r));
  end if;

  if r.inscripcion_id is not null then
    return jsonb_build_object('ok', true, 'resultado', 'sin_cambios', 'fila', to_jsonb(r));
  end if;

  s := public._servicio_de(public._txt(d, 'servicio', 80));
  begin
    update public.reservas set
      servicio_id = coalesce(s.id, r.servicio_id),
      servicio_nombre = coalesce(v_srv_nom, r.servicio_nombre),
      estado = case when r.estado = 'rechazada' and v_est = 'cancelada' then r.estado else v_est end,
      app_estado = v_est_app,
      inicio = case when v_coord then null else coalesce(v_ini, r.inicio) end,
      fin = case when v_coord then null else coalesce(v_fin, r.fin) end,
      fecha_preferida = coalesce(v_fecha, r.fecha_preferida),
      hora_preferida = case when v_coord then coalesce(r.hora_preferida, 'a coordinar') when v_hora is not null then v_hora else r.hora_preferida end,
      bloquea = (case when v_coord then false else coalesce(v_ini, r.inicio) is not null end) and v_est in ('pendiente', 'aprobada', 'pagada')
                and (r.origen = 'app' or coalesce(r.bloquea, false) or v_ini is not null),
      cliente_nombre = v_nombre,
      cliente_telefono = case when v_tel = U&'sin tel\00E9fono' then r.cliente_telefono else v_tel end,
      cliente_email = coalesce(v_email, r.cliente_email),
      personas = v_personas,
      notas = coalesce(v_notas, r.notas),
      total_gs = coalesce(public._big(d, 'precio'), r.total_gs),
      pagado_gs = coalesce(public._big(d, 'pagado'), r.pagado_gs),
      adicional_ondas_gs = case when d ? 'ondas' then v_ondas else r.adicional_ondas_gs end,
      recargo_gs = case when d ? 'recargo' then v_recargo else r.recargo_gs end,
      detalle_personas = case when d ? 'detalle_personas' then v_det else r.detalle_personas end,
      app_id = coalesce(r.app_id, v_app)
    where id = r.id returning * into r;
  exception when exclusion_violation then
    update public.reservas set
      servicio_id = coalesce(s.id, r.servicio_id),
      servicio_nombre = coalesce(v_srv_nom, r.servicio_nombre),
      estado = v_est, app_estado = v_est_app, inicio = v_ini, fin = v_fin, bloquea = false,
      fecha_preferida = coalesce(v_fecha, r.fecha_preferida),
      hora_preferida = coalesce(v_hora, r.hora_preferida),
      personas = v_personas,
      notas = coalesce(v_notas, r.notas),
      total_gs = coalesce(public._big(d, 'precio'), r.total_gs),
      pagado_gs = coalesce(public._big(d, 'pagado'), r.pagado_gs),
      adicional_ondas_gs = case when d ? 'ondas' then v_ondas else r.adicional_ondas_gs end,
      recargo_gs = case when d ? 'recargo' then v_recargo else r.recargo_gs end,
      detalle_personas = case when d ? 'detalle_personas' then v_det else r.detalle_personas end
    where id = r.id returning * into r;
  end;
  return jsonb_build_object('ok', true, 'resultado', 'actualizada', 'fila', to_jsonb(r));
end $$;

notify pgrst, 'reload schema';

-- Verificacion ----------------------------------------------------------------------------------------
select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'reservas' and column_name = 'detalle_personas') as col_detalle_personas,
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = '_duracion_bloqueo_reserva') as fn_duracion_bloqueo,
  (select pg_get_functiondef('public.horarios_del_dia(date,text,integer)'::regprocedure) like '%p_duracion_min%') as horarios_con_duracion,
  (select pg_get_functiondef('public.calendario_reservas(text,date,integer,integer)'::regprocedure) like '%p_duracion_min%') as calendario_con_duracion,
  (select pg_get_functiondef('public.crear_reserva(text,text,text,timestamp with time zone,date,text,text,text,text,integer,boolean,boolean,jsonb)'::regprocedure) like '%p_detalle_personas%') as crear_con_multipersona,
  (select pg_get_functiondef('public._app_reserva(jsonb)'::regprocedure) like '%detalle_personas%') as sync_app_con_multipersona,
  (select count(*) from public.reservas where inicio is not null and fin_bloqueo is distinct from public._fin_bloqueo_turno(servicio_id, inicio, fin, personas, adicional_ondas_gs, detalle_personas)) as sin_recalcular;
