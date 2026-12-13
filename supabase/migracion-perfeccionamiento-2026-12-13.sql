-- =====================================================================================================
-- Migración 2026-12-13 · Cursos de "Perfeccionamiento y Actualización" (un solo día, 2 a 5 horas, con certificado)
--
-- Se apoyan en lo que ya existe (no es un sistema paralelo):
--   · Cada curso es una fila de `servicios` con categoria = 'academia' y extra.tipo = 'perfeccionamiento'.
--     extra: fecha (AAAA-MM-DD), hora_inicio / hora_fin (HH:MM), cupo_max, modalidad, certificado = true.
--   · Las inscripciones usan crear_inscripcion / cupos / comprobante / efectivo / lista de espera de siempre.
--   · Se reserva el cupo pagando `sena_gs` (si está cargada) o el precio completo; no hay "saldo": el curso es de un día.
--   · El día y las horas del curso ocupan la agenda: los turnos que se superponen salen tachados en la web.
--   · Certificado: reutiliza aula_certificados / verificar_certificado (página /verificar/) y suma horas y fecha del curso.
-- No borra ni modifica datos existentes. Se puede ejecutar más de una vez. Pegar completo en el SQL Editor.
-- =====================================================================================================

-- 1) Validación y datos derivados del curso de un día ---------------------------------------------------
create or replace function public._servicios_perf_antes() returns trigger
language plpgsql set search_path to 'public', 'pg_temp' as $f$
declare
  e jsonb := coalesce(new.extra, '{}'::jsonb);
  v_f date; v_i time; v_fin time; v_min int; v_h int; v_m int;
begin
  if coalesce(e ->> 'tipo', '') <> 'perfeccionamiento' then return new; end if;
  if new.categoria <> 'academia' then raise exception 'Un curso de Perfeccionamiento y Actualización va en la categoría Academia.' using errcode = 'P0001'; end if;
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
  -- Si Tania cambia el día u hora, las inscripciones ya hechas siguen el nuevo horario (y no se pierden de los cupos).
  if tg_op = 'UPDATE' and (old.extra -> 'horarios' ->> 0) is not null and (old.extra -> 'horarios' ->> 0) <> (new.extra -> 'horarios' ->> 0) then
    update public.inscripciones set horario = new.extra -> 'horarios' ->> 0 where servicio_id = new.id and horario = old.extra -> 'horarios' ->> 0;
  end if;
  return new;
end $f$;
drop trigger if exists servicios_perf_antes on public.servicios;
create trigger servicios_perf_antes before insert or update on public.servicios
  for each row execute function public._servicios_perf_antes();

-- 2) Al inscribirse: cupo siempre con el horario del curso y no a cursos que ya pasaron ----------------------
create or replace function public._inscripciones_perf_antes() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
declare s public.servicios; hoy date := (now() at time zone public._zona())::date;
begin
  select * into s from public.servicios where id = new.servicio_id;
  if s.id is null or coalesce(s.extra ->> 'tipo', '') <> 'perfeccionamiento' then return new; end if;
  if (s.extra ->> 'fecha')::date < hoy then raise exception 'CURSO_NO_DISPONIBLE' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' then
    new.horario := coalesce(nullif(btrim(new.horario), ''), s.extra -> 'horarios' ->> 0);
    -- Texto del pago: es una reserva de cupo, no una matrícula.
    new.precio_ref := replace(replace(coalesce(new.precio_ref, ''), 'Matrícula: ', 'Reserva de cupo: '), 'Sin matrícula', 'Sin pago previo');
  end if;
  return new;
end $f$;
drop trigger if exists inscripciones_perf_antes on public.inscripciones;
create trigger inscripciones_perf_antes before insert on public.inscripciones
  for each row execute function public._inscripciones_perf_antes();

-- La reserva espejo (aviso en la agenda) también habla de "reserva de cupo".
create or replace function public._reservas_perf_antes() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
begin
  if new.inscripcion_id is null then return new; end if;
  if not exists (select 1 from public.inscripciones i join public.servicios s on s.id = i.servicio_id
                  where i.id = new.inscripcion_id and s.extra ->> 'tipo' = 'perfeccionamiento') then return new; end if;
  new.precio_ref := replace(replace(coalesce(new.precio_ref, ''), 'Matrícula: ', 'Reserva de cupo: '), 'Sin matrícula', 'Sin pago previo');
  new.notas := replace(replace(coalesce(new.notas, ''), 'matrícula', 'reserva de cupo'), 'Matrícula', 'Reserva de cupo');
  return new;
end $f$;
drop trigger if exists reservas_perf_antes on public.reservas;
create trigger reservas_perf_antes before insert on public.reservas
  for each row execute function public._reservas_perf_antes();

-- 3) Cuánto se paga al reservar el cupo: la seña si hay, si no el precio del curso ---------------------------
create or replace function public._matricula_de(s public.servicios, v jsonb)
returns bigint language plpgsql immutable set search_path = public, pg_temp
as $$
begin
  if v is not null then
    if jsonb_typeof(v -> 'matricula') = 'number' then return nullif(greatest((v ->> 'matricula')::numeric, 0)::bigint, 0); end if;
    return nullif(replace((regexp_match(coalesce(v ->> 'sena', ''), '(\d{1,3}(?:\.\d{3})+|\d+)'))[1], '.', '')::bigint, 0);
  end if;
  if s.categoria = 'academia' and s.extra ->> 'tipo' = 'perfeccionamiento' then
    return coalesce(nullif(s.sena_gs, 0), nullif(s.precio_gs, 0));
  end if;
  return nullif(s.sena_gs, 0);
end $$;

-- 4) La fecha y las horas del curso ocupan la agenda (se ven tachadas en la web para reservar turnos) ---------
create or replace function public._cursos_un_dia(p_desde date, p_hasta date)
returns table(servicio_id text, dia date, ini time, fin time)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $f$
declare r record;
begin
  for r in select s.id, s.extra from public.servicios s where s.activo and s.categoria = 'academia' and s.extra ->> 'tipo' = 'perfeccionamiento' loop
    begin
      servicio_id := r.id; dia := (r.extra ->> 'fecha')::date; ini := (r.extra ->> 'hora_inicio')::time; fin := (r.extra ->> 'hora_fin')::time;
      if dia between p_desde and p_hasta and fin > ini then return next; end if;
    exception when others then continue; end;
  end loop;
end $f$;
revoke all on function public._cursos_un_dia(date, date) from public, anon, authenticated;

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
  union all
  -- Cursos de un día (Perfeccionamiento y Actualización): ocupan su fecha y horas aunque todavía no haya inscriptas
  select ((c.dia + c.ini) at time zone z.zona), ((c.dia + c.fin) at time zone z.zona), 'curso'::text
  from public._cursos_un_dia(p_desde, p_hasta) c, z
$f$;
revoke all on function public._intervalos_ocupados(date, date) from public, anon, authenticated;

-- 5) Tiempo real: cualquier cambio en los servicios avisa a la web abierta (curso nuevo, activado, con otra fecha) -
drop trigger if exists ocupacion_aviso_servicios on public.servicios;
create trigger ocupacion_aviso_servicios after insert or update or delete on public.servicios
  for each statement execute function public._tocar_ocupacion();

-- 6) Asistencia y certificado ------------------------------------------------------------------------------
alter table public.inscripciones add column if not exists asistio boolean;
alter table public.aula_certificados add column if not exists horas numeric(4, 1);
alter table public.aula_certificados add column if not exists fecha_curso date;

-- La verificación pública suma horas (el resto igual que antes)
create or replace function public.verificar_certificado(p_codigo text)
returns jsonb language sql stable security definer set search_path = public, pg_temp
as $$
  select coalesce((select jsonb_build_object('ok', true, 'nombre', c.nombre, 'curso', c.curso, 'fecha', coalesce(c.fecha_curso, c.fecha), 'codigo', c.codigo, 'horas', c.horas)
                     from public.aula_certificados c where c.codigo = upper(btrim(coalesce(p_codigo, '')))), jsonb_build_object('ok', false));
$$;
grant execute on function public.verificar_certificado(text) to anon, authenticated;

-- Emite (o devuelve) el certificado de una inscripta a un curso de un día; marca que asistió. Solo Tania (admin).
create or replace function public.admin_emitir_certificado_perf(p_insc uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare i public.inscripciones; s public.servicios; v text; v_f date; v_h numeric(4, 1);
begin
  if not public.es_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  select * into i from public.inscripciones where id = p_insc;
  if i.id is null then return jsonb_build_object('ok', false, 'error', 'INSCRIPCION_NO_EXISTE'); end if;
  select * into s from public.servicios where id = i.servicio_id;
  if s.id is null or coalesce(s.extra ->> 'tipo', '') <> 'perfeccionamiento' then return jsonb_build_object('ok', false, 'error', 'NO_ES_CURSO_DE_UN_DIA'); end if;
  if i.estado = 'cancelada' then return jsonb_build_object('ok', false, 'error', 'INSCRIPCION_CANCELADA'); end if;
  v_f := (s.extra ->> 'fecha')::date; v_h := round(coalesce(s.duracion_min, 0) / 60.0, 1);
  select codigo into v from public.aula_certificados where inscripcion_id = p_insc;
  if v is null then
    loop
      v := 'TS-' || public._aleatorio(4) || '-' || public._aleatorio(4);
      exit when not exists (select 1 from public.aula_certificados where codigo = v);
    end loop;
    insert into public.aula_certificados (codigo, inscripcion_id, user_id, nombre, curso, fecha, fecha_curso, horas)
    values (v, p_insc, null, i.cliente_nombre, s.nombre, v_f, v_f, v_h);
  else
    update public.aula_certificados set nombre = i.cliente_nombre, curso = s.nombre, fecha = v_f, fecha_curso = v_f, horas = v_h where codigo = v;
  end if;
  update public.inscripciones set asistio = true where id = p_insc and asistio is distinct from true;
  return jsonb_build_object('ok', true, 'codigo', v, 'nombre', i.cliente_nombre, 'curso', s.nombre, 'fecha', v_f, 'horas', v_h,
                            'inicio', s.extra ->> 'hora_inicio', 'fin', s.extra ->> 'hora_fin');
end $$;
revoke all on function public.admin_emitir_certificado_perf(uuid) from public, anon;
grant execute on function public.admin_emitir_certificado_perf(uuid) to authenticated;

notify pgrst, 'reload schema';

-- Verificación (resultado esperado: triggers_nuevos_esperado_4 = 4, col_asistio = 1, cols_cert = 2, funcion_cert = 1, cursos_de_un_dia = 0 mientras no cargues ninguno)
select
  (select count(*) from pg_trigger where not tgisinternal and tgname in ('servicios_perf_antes', 'inscripciones_perf_antes', 'reservas_perf_antes', 'ocupacion_aviso_servicios')) as triggers_nuevos_esperado_4,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'inscripciones' and column_name = 'asistio') as col_asistio,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'aula_certificados' and column_name in ('horas', 'fecha_curso')) as cols_cert,
  (select count(*) from pg_proc where proname = 'admin_emitir_certificado_perf') as funcion_cert,
  (select count(*) from public.servicios where extra ->> 'tipo' = 'perfeccionamiento') as cursos_de_un_dia;
