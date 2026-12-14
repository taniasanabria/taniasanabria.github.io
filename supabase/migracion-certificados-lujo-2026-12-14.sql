-- Migración 2026-12-14 · Certificados de lujo (un diseño por categoría) editables desde la agenda/panel
--   · aula_certificados: duracion (texto libre: "3 horas", "7 meses"), diseno (inicial, avanzado, automaquillaje, artistico,
--     fotografia, perfeccionamiento, general) y editado (Tania cambió nombre/curso/fecha/duración a mano).
--   · admin_guardar_certificado: guarda lo que Tania edita antes de descargar, así /verificar/ muestra exactamente lo mismo.
--   · Las funciones que emiten certificados de cursos de un día ya no pisan un certificado editado a mano.
--   · verificar_certificado devuelve también la duración.
-- Se puede ejecutar más de una vez.

alter table public.aula_certificados add column if not exists duracion text;
alter table public.aula_certificados add column if not exists diseno text;
alter table public.aula_certificados add column if not exists editado boolean not null default false;
alter table public.aula_certificados add column if not exists fecha_curso date;
alter table public.aula_certificados add column if not exists horas numeric(4, 1);

create or replace function public.verificar_certificado(p_codigo text)
returns jsonb language sql stable security definer set search_path = public, pg_temp
as $$
  select coalesce((select jsonb_build_object('ok', true, 'nombre', c.nombre, 'curso', c.curso, 'fecha', coalesce(c.fecha_curso, c.fecha),
                                             'codigo', c.codigo, 'horas', c.horas, 'duracion', c.duracion)
                     from public.aula_certificados c where c.codigo = upper(btrim(coalesce(p_codigo, '')))), jsonb_build_object('ok', false));
$$;
revoke all on function public.verificar_certificado(text) from public;
grant execute on function public.verificar_certificado(text) to anon, authenticated;

-- Guarda los datos editados de un certificado (solo Tania).
create or replace function public.admin_guardar_certificado(p_codigo text, p_nombre text, p_curso text, p_fecha date, p_duracion text, p_diseno text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare v_h numeric(4, 1); m text[];
begin
  if not public.es_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  if nullif(btrim(coalesce(p_nombre, '')), '') is null then return jsonb_build_object('ok', false, 'error', 'SIN_NOMBRE'); end if;
  m := regexp_match(lower(coalesce(p_duracion, '')), '^\s*(\d+(?:[.,]\d+)?)\s*(h|hs|hora|horas)\b');
  if m is not null then v_h := round(replace(m[1], ',', '.')::numeric, 1); end if;
  update public.aula_certificados set
    nombre = left(btrim(p_nombre), 120),
    curso = coalesce(nullif(left(btrim(coalesce(p_curso, '')), 200), ''), curso),
    fecha_curso = coalesce(p_fecha, fecha_curso),
    fecha = coalesce(p_fecha, fecha),
    duracion = nullif(left(btrim(coalesce(p_duracion, '')), 60), ''),
    horas = v_h,
    diseno = nullif(btrim(coalesce(p_diseno, '')), ''),
    editado = true
  where codigo = upper(btrim(coalesce(p_codigo, '')));
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_EXISTE'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_guardar_certificado(text, text, text, date, text, text) from public, anon;
grant execute on function public.admin_guardar_certificado(text, text, text, date, text, text) to authenticated;

-- Curso de un día (inscripción): igual que antes, pero si Tania ya lo editó no se pisa; devuelve lo guardado.
create or replace function public.admin_emitir_certificado_perf(p_insc uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare i public.inscripciones; s public.servicios; v text; v_f date; v_h numeric(4, 1); c public.aula_certificados;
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
    values (v, p_insc, null, i.cliente_nombre, s.nombre, coalesce(v_f, (now() at time zone 'America/Asuncion')::date), v_f, v_h);
  else
    update public.aula_certificados set nombre = i.cliente_nombre, curso = s.nombre, fecha = coalesce(v_f, fecha), fecha_curso = v_f, horas = v_h
     where codigo = v and not editado;
  end if;
  update public.inscripciones set asistio = true where id = p_insc and asistio is distinct from true;
  select * into c from public.aula_certificados where codigo = v;
  return jsonb_build_object('ok', true, 'codigo', v, 'nombre', c.nombre, 'curso', c.curso, 'fecha', coalesce(c.fecha_curso, c.fecha), 'horas', c.horas,
                            'duracion', c.duracion, 'diseno', c.diseno, 'editado', c.editado, 'servicio_id', s.id,
                            'inicio', s.extra ->> 'hora_inicio', 'fin', s.extra ->> 'hora_fin');
end $$;
revoke all on function public.admin_emitir_certificado_perf(uuid) from public, anon;
grant execute on function public.admin_emitir_certificado_perf(uuid) to authenticated;

-- Curso de un día "a coordinar" (reserva): igual, sin pisar lo editado.
create or replace function public.admin_emitir_certificado_perf_reserva(p_reserva uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare r public.reservas; s public.servicios; v jsonb; v_cod text; v_f date; v_h numeric(4, 1); v_op text; v_curso text; c public.aula_certificados;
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
    update public.aula_certificados set nombre = r.cliente_nombre, curso = v_curso, fecha = v_f, fecha_curso = v_f, horas = v_h
     where codigo = v_cod and not editado;
  end if;
  update public.reservas set asistio = true where id = p_reserva and asistio is distinct from true;
  select * into c from public.aula_certificados where codigo = v_cod;
  return jsonb_build_object('ok', true, 'codigo', v_cod, 'nombre', c.nombre, 'curso', c.curso, 'opcion', v_op, 'fecha', coalesce(c.fecha_curso, c.fecha), 'horas', c.horas,
                            'duracion', c.duracion, 'diseno', c.diseno, 'editado', c.editado, 'servicio_id', s.id,
                            'inicio', to_char(r.inicio at time zone public._zona(), 'HH24:MI'), 'fin', to_char(r.fin at time zone public._zona(), 'HH24:MI'));
end $$;
revoke all on function public.admin_emitir_certificado_perf_reserva(uuid) from public, anon;
grant execute on function public.admin_emitir_certificado_perf_reserva(uuid) to authenticated;

notify pgrst, 'reload schema';

-- Verificación (esperado: cols = 3, funcion_guardar = 1)
select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'aula_certificados' and column_name in ('duracion', 'diseno', 'editado')) as cols,
  (select count(*) from pg_proc where proname = 'admin_guardar_certificado') as funcion_guardar;
