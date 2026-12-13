-- =====================================================================================================
-- 2026-12-13 - Correccion de codificacion (mojibake Latin-1) de las migraciones aplicadas hoy desde el servidor local.
-- Afectadas: migracion-perfeccionamiento-2026-12-13 y migracion-perfeccionamiento-a-coordinar-2026-12-13.
-- (migracion-album-blindado-propio-2026-12-12 solo comparaba textos ASCII: no escribio texto con acentos.)
--
-- ESTE ARCHIVO ES 100% ASCII: todos los caracteres con acento estan escritos como escapes U&'\XXXX',
-- asi que da igual con que codificacion se lea o se copie.
-- Idempotente: se puede ejecutar mas de una vez. No borra nada.
--  1) Vuelve a crear (CREATE OR REPLACE, definiciones del repositorio) las funciones cuyo cuerpo tiene acentos.
--  2) Corrige la fila del curso "perfeccionamiento-social-alta-gama-piel-blindada" con los valores exactos del repositorio,
--     solo si todavia contiene mojibake.
--  3) Repara cualquier otro valor de texto/jsonb del esquema public que contenga mojibake y que se pueda
--     deshacer sin perdida (ida y vuelta). Lo que no se pueda deshacer queda igual y aparece en el informe.
-- =====================================================================================================

-- 1) Funciones ---------------------------------------------------------------------------------------
do $fix$
begin
  execute U&'create or replace function public._servicios_perf_antes() returns trigger
language plpgsql set search_path to ''public'', ''pg_temp'' as $f$
declare
  e jsonb := coalesce(new.extra, ''{}''::jsonb);
  v_f date; v_i time; v_fin time; v_min int; v_h int; v_m int;
  v jsonb; v_ids text[] := ''{}''; v_dmin int; v_dmax int; v_d int; v_mina bigint; v_n int := 0;
begin
  if coalesce(e ->> ''tipo'', '''') <> ''perfeccionamiento'' then return new; end if;
  if new.categoria <> ''academia'' then raise exception ''Un curso de Perfeccionamiento y Actualizaci\00F3n va en la categor\00EDa Academia.'' using errcode = ''P0001''; end if;

  if coalesce(e ->> ''modo'', '''') = ''a_coordinar'' then
    -- Sin fecha fija: la alumna elige d\00EDa y hora en el calendario. Cada opci\00F3n tiene su duraci\00F3n.
    if jsonb_typeof(e -> ''variantes'') <> ''array'' or jsonb_array_length(e -> ''variantes'') = 0 then
      raise exception ''Carg\00E1 al menos una opci\00F3n (con su precio y su duraci\00F3n).'' using errcode = ''P0001''; end if;
    for v in select x from jsonb_array_elements(e -> ''variantes'') x loop
      v_n := v_n + 1;
      if coalesce(v ->> ''id'', '''') !~ ''^[a-z0-9-]+$'' then raise exception ''Cada opci\00F3n necesita un identificador v\00E1lido.'' using errcode = ''P0001''; end if;
      if (v ->> ''id'') = any (v_ids) or (v ->> ''id'') = new.id then raise exception ''Hay dos opciones con el mismo identificador.'' using errcode = ''P0001''; end if;
      v_ids := v_ids || (v ->> ''id'');
      if btrim(coalesce(v ->> ''etiqueta'', '''')) = '''' then raise exception ''Cada opci\00F3n necesita un nombre.'' using errcode = ''P0001''; end if;
      if coalesce(v ->> ''precio'', '''') !~ ''\\d'' then raise exception ''Cada opci\00F3n necesita su precio.'' using errcode = ''P0001''; end if;
      if coalesce(v ->> ''duracion_min'', '''') !~ ''^\\d{2,3}$'' or (v ->> ''duracion_min'')::int < 60 or (v ->> ''duracion_min'')::int > 600 then
        raise exception ''La duraci\00F3n de cada opci\00F3n tiene que estar entre 1 y 10 horas (lo habitual son 2 a 5).'' using errcode = ''P0001''; end if;
      v_d := (v ->> ''duracion_min'')::int;
      v_dmin := least(coalesce(v_dmin, v_d), v_d); v_dmax := greatest(coalesce(v_dmax, v_d), v_d);
      if v_n = 1 then new.duracion_min := v_d; end if;
    end loop;
    new.usa_turno := true;
    new.duracion_texto := case when v_dmin = v_dmax then (v_dmin / 60.0)::numeric(4, 1)::text || '' h''
                               else (v_dmin / 60.0)::numeric(4, 1)::text || '' a '' || (v_dmax / 60.0)::numeric(4, 1)::text || '' h'' end;
    new.duracion_texto := replace(replace(new.duracion_texto, ''.0'', ''''), ''.'', '','');
    new.extra := e || jsonb_build_object(''certificado'', true, ''modo'', ''a_coordinar'');
    return new;
  end if;

  -- Fecha fija con cupos (como antes)
  if coalesce(e ->> ''fecha'', '''') !~ ''^\\d{4}-\\d{2}-\\d{2}$'' then raise exception ''Eleg\00ED la fecha del curso.'' using errcode = ''P0001''; end if;
  if coalesce(e ->> ''hora_inicio'', '''') !~ ''^\\d{2}:\\d{2}$'' or coalesce(e ->> ''hora_fin'', '''') !~ ''^\\d{2}:\\d{2}$'' then
    raise exception ''Eleg\00ED la hora de inicio y la hora de fin del curso.'' using errcode = ''P0001''; end if;
  begin
    v_f := (e ->> ''fecha'')::date; v_i := (e ->> ''hora_inicio'')::time; v_fin := (e ->> ''hora_fin'')::time;
  exception when others then raise exception ''La fecha o la hora del curso no es v\00E1lida.'' using errcode = ''P0001''; end;
  if v_fin <= v_i then raise exception ''La hora de fin tiene que ser posterior a la de inicio.'' using errcode = ''P0001''; end if;
  v_min := (extract(epoch from (v_fin - v_i)) / 60)::int;
  if v_min < 60 or v_min > 600 then raise exception ''La duraci\00F3n del curso tiene que estar entre 1 y 10 horas (lo habitual son 2 a 5).'' using errcode = ''P0001''; end if;
  v_h := v_min / 60; v_m := v_min % 60;
  new.duracion_min := v_min;
  new.duracion_texto := case when v_m = 0 then v_h || case when v_h = 1 then '' hora'' else '' horas'' end else v_h || '' h '' || v_m || '' min'' end;
  new.usa_turno := false;
  new.extra := e || jsonb_build_object(
    ''certificado'', true, ''clases_semana'', 1,
    ''horarios'', jsonb_build_array(to_char(v_f, ''DD/MM/YYYY'') || '' '' || to_char(v_i, ''HH24:MI'') || ''\2013'' || to_char(v_fin, ''HH24:MI'')));
  if tg_op = ''UPDATE'' and (old.extra -> ''horarios'' ->> 0) is not null and (old.extra -> ''horarios'' ->> 0) <> (new.extra -> ''horarios'' ->> 0) then
    update public.inscripciones set horario = new.extra -> ''horarios'' ->> 0 where servicio_id = new.id and horario = old.extra -> ''horarios'' ->> 0;
  end if;
  return new;
end $f$;';
end $fix$;

do $fix$
begin
  execute U&'create or replace function public._inscripciones_perf_antes() returns trigger
language plpgsql security definer set search_path to ''public'', ''pg_temp'' as $f$
declare s public.servicios; hoy date := (now() at time zone public._zona())::date;
begin
  select * into s from public.servicios where id = new.servicio_id;
  if s.id is null or coalesce(s.extra ->> ''tipo'', '''') <> ''perfeccionamiento'' then return new; end if;
  if (s.extra ->> ''fecha'')::date < hoy then raise exception ''CURSO_NO_DISPONIBLE'' using errcode = ''P0001''; end if;
  if tg_op = ''INSERT'' then
    new.horario := coalesce(nullif(btrim(new.horario), ''''), s.extra -> ''horarios'' ->> 0);
    -- Texto del pago: es una reserva de cupo, no una matr\00EDcula.
    new.precio_ref := replace(replace(coalesce(new.precio_ref, ''''), ''Matr\00EDcula: '', ''Reserva de cupo: ''), ''Sin matr\00EDcula'', ''Sin pago previo'');
  end if;
  return new;
end $f$;';
end $fix$;

do $fix$
begin
  execute U&'create or replace function public._reservas_perf_antes() returns trigger
language plpgsql security definer set search_path to ''public'', ''pg_temp'' as $f$
begin
  if new.inscripcion_id is null then return new; end if;
  if not exists (select 1 from public.inscripciones i join public.servicios s on s.id = i.servicio_id
                  where i.id = new.inscripcion_id and s.extra ->> ''tipo'' = ''perfeccionamiento'') then return new; end if;
  new.precio_ref := replace(replace(coalesce(new.precio_ref, ''''), ''Matr\00EDcula: '', ''Reserva de cupo: ''), ''Sin matr\00EDcula'', ''Sin pago previo'');
  new.notas := replace(replace(coalesce(new.notas, ''''), ''matr\00EDcula'', ''reserva de cupo''), ''Matr\00EDcula'', ''Reserva de cupo'');
  return new;
end $f$;';
end $fix$;

do $fix$
begin
  execute U&'create or replace function public._intervalos_ocupados(p_desde date, p_hasta date)
returns table(inicio timestamptz, fin timestamptz, tipo text)
language sql stable security definer set search_path to ''public'', ''pg_temp'' as $f$
  with z as (select public._zona() as zona)
  select r.inicio, r.fin, ''turno''::text
  from public.reservas r, z
  where r.bloquea and r.inicio is not null and r.fin is not null
    and (r.estado in (''pendiente'', ''aprobada'', ''pagada'') or (r.estado = ''borrador'' and r.creado > now() - interval ''3 hours''))
    and r.inicio < ((p_hasta + 1)::timestamp at time zone z.zona) and r.fin > (p_desde::timestamp at time zone z.zona)
  union all
  select ((d.dia + x.ini) at time zone z.zona), ((d.dia + x.fin) at time zone z.zona), ''clase''::text
  from public.inscripciones i
  cross join z
  cross join lateral unnest(public._partes_horario(i.horario)) h(txt)
  cross join lateral public._rango_horario(h.txt) x
  cross join lateral (select g::date as dia from generate_series(greatest(p_desde, coalesce(i.fecha_inicio, p_desde))::timestamp,
                                                                 p_hasta::timestamp, interval ''1 day'') g) d
  where i.estado in (''pendiente'', ''pagada'')
    and coalesce(i.app_estado, '''') not in (''finalizada'', ''baja'', ''cancelada'')
    and coalesce(i.modalidad, ''presencial'') = ''presencial''
    and not coalesce(i.es_prueba, false)
    and i.horario is not null and x.dow is not null
    and extract(dow from d.dia)::int = x.dow
    and (i.suspendida_desde is null or d.dia < i.suspendida_desde)
  union all
  -- Cursos de un d\00EDa (Perfeccionamiento y Actualizaci\00F3n): ocupan su fecha y horas aunque todav\00EDa no haya inscriptas
  select ((c.dia + c.ini) at time zone z.zona), ((c.dia + c.fin) at time zone z.zona), ''curso''::text
  from public._cursos_un_dia(p_desde, p_hasta) c, z
$f$;';
end $fix$;

do $fix$
begin
  execute U&'CREATE OR REPLACE FUNCTION public.horarios_del_dia(p_fecha date, p_servicio text)
RETURNS TABLE(inicio timestamp with time zone, hora text, costo_extra boolean, libre boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''public'', ''pg_temp''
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
if exists (select 1 from public.bloqueos b where b.fecha = p_fecha) then return; end if;   -- d\00EDa cerrado por Tania
-- Cada opci\00F3n (variante) puede tener su propia duraci\00F3n (cursos de un d\00EDa "a coordinar": 3 h solo demostraci\00F3n, 5 h demostraci\00F3n + pr\00E1ctica).
select v into v_var from jsonb_array_elements(case when jsonb_typeof(s.extra -> ''variantes'') = ''array'' then s.extra -> ''variantes'' else ''[]''::jsonb end) v where v ->> ''id'' = p_servicio;
v_dur := case when v_var ->> ''duracion_min'' ~ ''^\\d{2,3}$'' then (v_var ->> ''duracion_min'')::int else s.duracion_min end; v_dow := extract(dow from p_fecha)::int;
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
select c.ini, to_char(c.ini at time zone a.zona_horaria, ''HH24:MI''),
not exists (select 1 from normales n
            where (c.ini at time zone a.zona_horaria)::time >= n.desde
              and ((c.ini + make_interval(mins => v_dur)) at time zone a.zona_horaria)::time <= n.hasta
              and ((c.ini + make_interval(mins => v_dur)) at time zone a.zona_horaria)::date = p_fecha),
not exists (select 1 from ocup where tstzrange(ocup.oi, ocup.ofi, ''[)'') && tstzrange(c.ini, c.ini + make_interval(mins => v_dur), ''[)''))
from candidatos c
where c.ini >= now() + make_interval(hours => a.anticipacion_horas)
order by c.ini;
end $function$;';
end $fix$;

do $fix$
begin
  execute U&'CREATE OR REPLACE FUNCTION public._crear_reserva(p_servicio text, p_nombre text, p_telefono text, p_inicio timestamp with time zone DEFAULT NULL::timestamp with time zone, p_fecha_preferida date DEFAULT NULL::date, p_hora_preferida text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_notas text DEFAULT NULL::text, p_pago text DEFAULT ''sena''::text, p_personas integer DEFAULT NULL::integer, p_borrador boolean DEFAULT false, p_ondas boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''public'', ''pg_temp''
AS $function$
declare
s public.servicios;
a public.ajustes;
v_var jsonb;
v_nombre text := btrim(coalesce(p_nombre, ''''));
v_tel text := btrim(coalesce(p_telefono, ''''));
v_dig text := regexp_replace(coalesce(p_telefono, ''''), ''\\D'', '''', ''g'');
v_email text := nullif(lower(btrim(coalesce(p_email, ''''))), '''');
v_notas text := nullif(btrim(coalesce(p_notas, '''')), '''');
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
if length(v_nombre) < 3 or length(v_nombre) > 120 then raise exception ''NOMBRE_INVALIDO'' using errcode = ''P0001''; end if;
if length(v_dig) < 8 or length(v_dig) > 15 then raise exception ''TELEFONO_INVALIDO'' using errcode = ''P0001''; end if;
if v_email is not null and (length(v_email) > 160 or v_email !~ ''^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$'') then raise exception ''EMAIL_INVALIDO'' using errcode = ''P0001''; end if;
if v_notas is not null and length(v_notas) > 1000 then raise exception ''NOTAS_DEMASIADO_LARGAS'' using errcode = ''P0001''; end if;
if p_pago not in (''sena'', ''total'') then raise exception ''PAGO_INVALIDO'' using errcode = ''P0001''; end if;
if p_personas is not null and (p_personas < 1 or p_personas > 500) then raise exception ''PERSONAS_INVALIDO'' using errcode = ''P0001''; end if;
if p_hora_preferida is not null and length(p_hora_preferida) > 20 then raise exception ''HORA_INVALIDA'' using errcode = ''P0001''; end if;
perform public._limpiar_borradores();
perform pg_advisory_xact_lock(hashtext(''crear_reserva''));
if (select count(*) from public.reservas r
where r.origen = ''web'' and r.estado = ''pendiente'' and r.creado > now() - interval ''1 day''
and right(regexp_replace(r.cliente_telefono, ''\\D'', '''', ''g''), 9) = right(v_dig, 9)) >= 10 then
raise exception ''DEMASIADAS_SOLICITUDES'' using errcode = ''P0001'';
end if;
if (select count(*) from public.reservas r where r.origen = ''web'' and r.creado > now() - interval ''10 minutes'') >= 30 then
raise exception ''DEMASIADAS_SOLICITUDES'' using errcode = ''P0001'';
end if;
select * into a from public.ajustes where id = 1;
if p_servicio = ''consulta'' then
v_servicio_nombre := ''Consulta general'';
else
s := public._servicio_de(p_servicio);
if s.id is null or not s.activo then raise exception ''SERVICIO_NO_DISPONIBLE'' using errcode = ''P0001''; end if;
select v into v_var from jsonb_array_elements(coalesce(s.extra -> ''variantes'', ''[]''::jsonb)) v where v ->> ''id'' = p_servicio;
v_dur := case when v_var ->> ''duracion_min'' ~ ''^\\d{2,3}$'' then (v_var ->> ''duracion_min'')::int end;
v_servicio_nombre := coalesce(v_var ->> ''nombreReserva'', s.extra ->> ''nombreReserva'', s.nombre);
v_precio := coalesce(v_var ->> ''precioReserva'', v_var ->> ''precio'', s.precio_reserva_texto, s.precio_texto);
v_sena := case
when v_var is not null then nullif(v_var ->> ''sena'', '''')
when s.sena_gs is not null then ''Gs. '' || replace(to_char(s.sena_gs, ''FM999G999G999''), '','', ''.'')
end;
v_base := case when v_var is null then s.precio_gs
  else nullif(regexp_replace(coalesce(substring(coalesce(v_precio, '''') from ''(\\d{1,3}(?:\\.\\d{3})+|\\d{4,})''), ''''), ''\\D'', '''', ''g''), '''')::bigint end;
end if;
if p_inicio is not null and p_inicio < now() then raise exception ''FECHA_PASADA'' using errcode = ''P0001''; end if;
if s.id is not null and s.usa_turno and p_inicio is not null then
select h.costo_extra into v_extra
from public.horarios_libres((p_inicio at time zone v_zona)::date, p_servicio) h
where h.inicio = p_inicio;
if not found then raise exception ''HORARIO_NO_DISPONIBLE'' using errcode = ''P0001''; end if;
v_bloquea := true;
v_fin := p_inicio + make_interval(mins => coalesce(v_dur, s.duracion_min));
else
-- Eventos u "horario a coordinar": no ocupa agenda hasta que Tania la confirme.
if p_inicio is not null then
v_fin := p_inicio + make_interval(mins => coalesce(v_dur, s.duracion_min, 60));
v_extra := public._fuera_de_horario(p_inicio, v_fin);
elsif p_fecha_preferida is not null then
-- A coordinar: se sabe el recargo solo si el d\00EDa es domingo o feriado (si no, lo define Tania al confirmar la hora).
v_extra := extract(dow from p_fecha_preferida) = 0 or public._es_feriado(p_fecha_preferida);
end if;
end if;
-- Recargo y adicional: siempre calculados ac\00E1 (el navegador solo informa si quiere el peinado).
if s.id is not null and (s.categoria <> ''academia'' or s.extra ->> ''modo'' = ''a_coordinar'') then
v_recargo := case when coalesce(v_extra, false) then coalesce(a.recargo_fuera_horario_gs, 50000) else 0 end;
v_ondas := case when coalesce(p_ondas, false) and s.categoria <> ''academia'' then coalesce(a.adicional_ondas_gs, 130000) else 0 end;
end if;
v_total := case when v_base is not null then v_base + v_recargo + v_ondas end;
v_fecha := coalesce(p_fecha_preferida, (p_inicio at time zone v_zona)::date);
begin
insert into public.reservas (servicio_id, variante_id, servicio_nombre, precio_ref, sena_ref, inicio, fin,
fecha_preferida, hora_preferida, bloquea, costo_extra, cliente_nombre, cliente_telefono,
cliente_email, personas, notas, pago, estado, origen, recargo_gs, adicional_ondas_gs, total_gs)
values (s.id, case when v_var is not null then p_servicio end, v_servicio_nombre, v_precio, v_sena, p_inicio, v_fin,
v_fecha, p_hora_preferida, v_bloquea, coalesce(v_extra, false),
v_nombre, v_tel, v_email, p_personas, v_notas, p_pago, case when coalesce(p_borrador, false) then ''borrador'' else ''pendiente'' end, ''web'',
v_recargo, v_ondas, v_total)
returning id into v_id;
exception when exclusion_violation then
raise exception ''HORARIO_NO_DISPONIBLE'' using errcode = ''P0001'';
end;
return jsonb_build_object(''ok'', true, ''id'', v_id, ''estado'', case when coalesce(p_borrador, false) then ''borrador'' else ''pendiente'' end,
''costo_extra'', coalesce(v_extra, false), ''recargo_gs'', v_recargo, ''adicional_ondas_gs'', v_ondas, ''total_gs'', v_total);
end $function$;';
end $fix$;

-- 2) Fila del curso (valores exactos del repositorio; solo si hay mojibake) -------------------------------
update public.servicios set
  nombre = U&'Perfeccionamiento de un d\00EDa: Maquillaje Social Alta Gama Piel Blindada',
  descripcion = U&'Curso de perfeccionamiento de un solo d\00EDa: Maquillaje Social Alta Gama Piel Blindada. Eleg\00ED entre solo demostraci\00F3n o demostraci\00F3n con pr\00E1ctica, y coordin\00E1s el d\00EDa y la hora que mejor te quede. Incluye certificado.',
  precio_texto = 'Desde Gs. 500.000',
  extra = jsonb_build_object(
    'tipo', 'perfeccionamiento', 'modo', 'a_coordinar', 'certificado', true,
    'cta', 'Reservar mi fecha', 'accion', U&'reservar mi fecha para el perfeccionamiento de un d\00EDa',
    'subtitulo', U&'Curso de un d\00EDa \00B7 Fecha a coordinar',
    'tituloDetalle', U&'Perfeccionamiento de un d\00EDa: Maquillaje Social Alta Gama Piel Blindada',
    'detallesTitulo', U&'Qu\00E9 incluye',
    'detalles', jsonb_build_array(
      jsonb_build_object('icono', 'calendar-check', 'etiqueta', 'Fecha', 'texto', U&'A coordinar: eleg\00EDs el d\00EDa y la hora que prefer\00EDs en el calendario.'),
      jsonb_build_object('icono', 'check', 'etiqueta', U&'Solo demostraci\00F3n', 'texto', 'Modelo incluida.'),
      jsonb_build_object('icono', 'check', 'etiqueta', U&'Demostraci\00F3n + Pr\00E1ctica', 'texto', U&'Incluye los materiales y la modelo para la pr\00E1ctica.'),
      jsonb_build_object('icono', 'hand-holding-dollar', 'etiqueta', U&'Se\00F1a', 'texto', U&'Se reserva con una se\00F1a de Gs. 100.000, para cualquiera de las dos opciones.'),
      jsonb_build_object('icono', 'graduation-cap', 'etiqueta', 'Certificado', 'texto', 'Incluye certificado.')),
    'variantes', jsonb_build_array(
      jsonb_build_object('id', 'perfeccionamiento-piel-blindada-demostracion', 'etiqueta', U&'Solo demostraci\00F3n', 'precio', 'Gs. 500.000', 'sena', 'Gs. 100.000',
        'duracion_min', 180, 'incluye', 'Modelo incluida', 'accion', U&'reservar mi fecha para el perfeccionamiento (solo demostraci\00F3n)',
        'nombreReserva', U&'Perfeccionamiento de un d\00EDa: Maquillaje Social Alta Gama Piel Blindada \00B7 Solo demostraci\00F3n'),
      jsonb_build_object('id', 'perfeccionamiento-piel-blindada-practica', 'etiqueta', U&'Demostraci\00F3n + Pr\00E1ctica', 'precio', 'Gs. 850.000', 'sena', 'Gs. 100.000',
        'duracion_min', 300, 'incluye', U&'Incluye los materiales y la modelo para la pr\00E1ctica', 'accion', U&'reservar mi fecha para el perfeccionamiento (demostraci\00F3n + pr\00E1ctica)',
        'nombreReserva', U&'Perfeccionamiento de un d\00EDa: Maquillaje Social Alta Gama Piel Blindada \00B7 Demostraci\00F3n + Pr\00E1ctica')))
where id = 'perfeccionamiento-social-alta-gama-piel-blindada'
  and (nombre || ' ' || coalesce(descripcion,'') || ' ' || coalesce(extra::text,'')) ~ (chr(195) || '|' || chr(194));

-- 3) Resto del esquema public: deshacer mojibake donde sea reversible ---------------------------------------
create or replace function pg_temp.desmojibake(t text) returns text language plpgsql as $fx$
declare r text := t; n text; i int := 0;
begin
  if t is null then return null; end if;
  while i < 3 and r ~ (chr(195) || '|' || chr(194)) loop
    begin
      n := convert_from(convert_to(r, 'LATIN1'), 'UTF8');
    exception when others then return r; end;
    -- solo si es reversible (no se pierde ningun caracter) y realmente cambia algo
    if n = r or convert_from(convert_to(n, 'UTF8'), 'LATIN1') <> r then return r; end if;
    r := n; i := i + 1;
  end loop;
  return r;
end $fx$;

create temp table if not exists fix_cod_informe (tabla text, columna text, tipo text, filas_con_mojibake int, filas_corregidas int, filas_sin_corregir int);
truncate fix_cod_informe;
do $scan$
declare c record; n_bad int; n_fix int; n_left int; pat text := chr(195) || '|' || chr(194);
begin
  for c in
    select cl.relname as t, a.attname as col, format_type(a.atttypid, a.atttypmod) as ty
    from pg_attribute a join pg_class cl on cl.oid = a.attrelid join pg_namespace ns on ns.oid = cl.relnamespace
    where ns.nspname = 'public' and cl.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
      and a.atttypid in ('text'::regtype, 'varchar'::regtype, 'jsonb'::regtype, 'json'::regtype, 'bpchar'::regtype)
      and a.attgenerated = ''
    order by 1, 2
  loop
    execute format('select count(*) from public.%I where %I::text ~ %L', c.t, c.col, pat) into n_bad;
    if n_bad > 0 then
      begin
        if c.ty in ('jsonb', 'json') then
          execute format('update public.%I set %I = pg_temp.desmojibake(%I::text)::%s where %I::text ~ %L and pg_temp.desmojibake(%I::text) <> %I::text', c.t, c.col, c.col, c.ty, c.col, pat, c.col, c.col);
        else
          execute format('update public.%I set %I = pg_temp.desmojibake(%I) where %I::text ~ %L and pg_temp.desmojibake(%I) <> %I', c.t, c.col, c.col, c.col, pat, c.col, c.col);
        end if;
        get diagnostics n_fix = row_count;
      exception when others then n_fix := -1;   -- p. ej. un trigger o una restriccion lo impidio
      end;
      execute format('select count(*) from public.%I where %I::text ~ %L', c.t, c.col, pat) into n_left;
      insert into fix_cod_informe values (c.t, c.col, c.ty, n_bad, n_fix, n_left);
    end if;
  end loop;
end $scan$;

-- Informe: columnas que tenian mojibake, cuantas filas se corrigieron y cuantas quedan.
-- Esperado: ninguna fila, o solo filas con filas_sin_corregir = 0. Si aparece algo con filas_sin_corregir > 0, avisame antes de tocar nada.
select * from fix_cod_informe order by tabla, columna;

notify pgrst, 'reload schema';

-- Verificacion final. Esperado:
--   curso_nombre = 'Perfeccionamiento de un dia: Maquillaje Social Alta Gama Piel Blindada' bien escrito (con acento en "dia"),
--   curso_con_mojibake = 0, servicios_con_mojibake = 0, reservas_con_mojibake = 0, inscripciones_con_mojibake = 0,
--   certificados_con_mojibake = 0, funciones_con_mojibake = 0
select
  (select nombre from public.servicios where id = 'perfeccionamiento-social-alta-gama-piel-blindada') as curso_nombre,
  (select count(*) from public.servicios s where s.id = 'perfeccionamiento-social-alta-gama-piel-blindada' and to_jsonb(s)::text ~ (chr(195) || '|' || chr(194))) as curso_con_mojibake,
  (select count(*) from public.servicios s where to_jsonb(s)::text ~ (chr(195) || '|' || chr(194))) as servicios_con_mojibake,
  (select count(*) from public.reservas r where to_jsonb(r)::text ~ (chr(195) || '|' || chr(194))) as reservas_con_mojibake,
  (select count(*) from public.inscripciones i where to_jsonb(i)::text ~ (chr(195) || '|' || chr(194))) as inscripciones_con_mojibake,
  (select count(*) from public.aula_certificados c where to_jsonb(c)::text ~ (chr(195) || '|' || chr(194))) as certificados_con_mojibake,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosrc ~ (chr(195) || '|' || chr(194))) as funciones_con_mojibake;
