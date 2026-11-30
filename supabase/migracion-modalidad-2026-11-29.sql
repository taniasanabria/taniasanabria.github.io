-- =====================================================================
-- 2026-11-29 · Modalidad por inscripción: PRESENCIAL vs VIRTUAL (Aula)
--  · presencial: el aula abre los meses YA PAGADOS (cuotas de la agenda o pago confirmado en el aula),
--    sin mérito ni semanas; el examen es presencial (la profe carga el resultado).
--  · virtual: sin cambios (mérito + semanas + examen por videollamada).
--  · Cuotas: recordatorio push diario (Web Push, VAPID de avisar-reserva) para alumnas con cuota próxima/vencida.
-- Idempotente. Backup previo: /workspace/backups/modalidad-2026-11-29/
-- =====================================================================

-- 1) Columna + clasificación de las existentes -------------------------
alter table public.inscripciones add column if not exists modalidad text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'inscripciones_modalidad_chk') then
    alter table public.inscripciones add constraint inscripciones_modalidad_chk check (modalidad in ('presencial', 'virtual'));
  end if;
end $$;
-- meses_habilitados puede ser 0: una presencial sin ninguna cuota paga todavía no ve meses.
alter table public.inscripciones drop constraint if exists inscripciones_meses_hab_chk;
alter table public.inscripciones add constraint inscripciones_meses_hab_chk check (meses_habilitados between 0 and 36);

-- Meses que corresponden a una presencial: cuotas pagadas (agenda) o el mayor mes con pago confirmado en el aula.
-- Sin plan de cuotas cargado todavía → 1 mes (Tania le dio acceso y no hay nada que pagar aún).
create or replace function public._meses_presencial(i public.inscripciones)
returns int language sql stable security definer set search_path = public, pg_temp as $$
  select least(36, greatest(
    case when coalesce(i.cuotas_total, 0) = 0 then 1 else 0 end,
    coalesce(i.cuotas_pagadas, 0),
    coalesce((select max(p.mes) from public.aula_pagos p where p.inscripcion_id = i.id and p.estado = 'confirmado'), 0)))::int;
$$;
revoke all on function public._meses_presencial(public.inscripciones) from public, anon, authenticated;

create or replace function public._inscripcion_modalidad()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.modalidad is null then
    new.modalidad := coalesce(nullif(current_setting('tania.modalidad', true), ''),
                              case when new.origen = 'web' and coalesce(new.notas, '') ilike '%Aula Virtual%' then 'virtual' else 'presencial' end);
  end if;
  if new.modalidad = 'presencial' then new.meses_habilitados := public._meses_presencial(new); end if;
  return new;
end $$;
drop trigger if exists inscripciones_modalidad on public.inscripciones;
create trigger inscripciones_modalidad before insert or update on public.inscripciones
  for each row execute function public._inscripcion_modalidad();

-- Clasificación inicial (sin tocar web_mod: se marca como cambio "de la app" para no generar conflictos con los celulares)
do $$ begin
  perform set_config('tania.desde_app', '1', true);
  update public.inscripciones set modalidad = case
      when es_prueba then 'virtual'
      when origen = 'web' and coalesce(notas, '') ilike '%Aula Virtual%' then 'virtual'
      else 'presencial' end
   where modalidad is null;
  perform set_config('tania.desde_app', '', true);
end $$;
alter table public.inscripciones alter column modalidad set not null;

-- Recalcular una presencial sin marcar web_mod (lo usan los pagos confirmados del aula)
create or replace function public._presencial_recalcular(p_insc uuid)
returns int language plpgsql security definer set search_path = public, pg_temp as $$
declare v int; prev text := coalesce(current_setting('tania.desde_app', true), '');
begin
  perform set_config('tania.desde_app', '1', true);
  update public.inscripciones set meses_habilitados = meses_habilitados where id = p_insc and modalidad = 'presencial' returning meses_habilitados into v;
  perform set_config('tania.desde_app', prev, true);
  return v;
end $$;
revoke all on function public._presencial_recalcular(uuid) from public, anon, authenticated;

-- Pago confirmado en el aula → la cuota de ese mes queda "pagada" también en la agenda del celular (y en el panel).
create or replace function public._cuota_pagada_en_agenda(p_insc uuid, p_mes int)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare i public.inscripciones; d public.app_docs; k int := p_mes - 1; prev text := coalesce(current_setting('tania.desde_app', true), ''); pag int;
begin
  select * into i from public.inscripciones where id = p_insc; if i.id is null or p_mes is null or p_mes < 1 then return; end if;
  select * into d from public.app_docs x where x.tipo = 'i' and not x.borrado and (x.web_id = i.id or (i.app_id is not null and x.uuid = i.app_id))
   order by x.rev desc limit 1;
  if d.uuid is null or jsonb_typeof(d.data -> 'cuotas' -> k) <> 'object' or coalesce((d.data -> 'cuotas' -> k ->> 'pagado')::boolean, false) then return; end if;
  update public.app_docs x set data = jsonb_set(x.data, array['cuotas', k::text],
           (x.data -> 'cuotas' -> k) || jsonb_build_object('pagado', true, 'fp', to_char(public._hoy_py(), 'YYYY-MM-DD'), 'metodo', 'transferencia')),
         rev = nextval('public.app_docs_rev'), actualizado = clock_timestamp(),
         por = coalesce(nullif(lower(coalesce(auth.jwt() ->> 'email', '')), ''), 'aula')
   where x.tipo = d.tipo and x.uuid = d.uuid returning (select count(*)::int from jsonb_array_elements(x.data -> 'cuotas') q where coalesce((q ->> 'pagado')::boolean, false)) into pag;
  perform set_config('tania.desde_app', '1', true);
  update public.inscripciones set cuotas_pagadas = greatest(coalesce(cuotas_pagadas, 0), pag) where id = i.id;
  perform set_config('tania.desde_app', prev, true);
end $$;
revoke all on function public._cuota_pagada_en_agenda(uuid, int) from public, anon, authenticated;

-- 2) Funciones existentes ajustadas (texto original + cambios marcados 2026-11-29) ----
CREATE OR REPLACE FUNCTION public._app_inscripcion(it jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
d jsonb := coalesce(it -> 'd', '{}'::jsonb);
v_app text := public._txt(it, 'app_id', 64);
v_web uuid := case when coalesce(it ->> 'web_id', '') ~ '^[0-9a-f-]{36}$' then (it ->> 'web_id')::uuid end;
v_mod timestamptz := to_timestamp(coalesce(nullif(it ->> 'mod', '')::numeric, 0) / 1000.0);
i public.inscripciones; s public.servicios; v_var jsonb;
v_est_app text := coalesce(public._txt(d, 'estado', 20), 'activa');
v_est text; v_mod_d text; v_nombre text; v_tel text; v_email text; v_curso text; v_mat bigint; v_cuota bigint; v_existe boolean;
begin
if v_app is null and v_web is null then raise exception 'SIN_ID' using errcode = '22023'; end if;
perform set_config('tania.desde_app', '1', true);
if v_web is not null then select * into i from public.inscripciones where id = v_web for update; end if;
if i.id is null and v_app is not null then select * into i from public.inscripciones where app_id = v_app for update; end if;
v_existe := i.id is not null;
if coalesce((it ->> 'borrado')::boolean, false) then
if not v_existe then return jsonb_build_object('ok', true, 'resultado', 'no_existe'); end if;
if i.estado <> 'cancelada' then update public.inscripciones set estado = 'cancelada', app_estado = 'baja' where id = i.id returning * into i; end if;
return jsonb_build_object('ok', true, 'resultado', 'borrado', 'fila', to_jsonb(i));
end if;
if v_existe and i.web_mod is not null and i.web_mod > v_mod then
return jsonb_build_object('ok', true, 'resultado', 'conflicto', 'fila', to_jsonb(i));
end if;
v_est := case v_est_app when 'baja' then 'cancelada' when 'pendiente' then 'pendiente' else 'pagada' end;
v_nombre := coalesce(public._txt(d, 'nombre', 120), 'Sin nombre');
if length(v_nombre) < 2 then v_nombre := v_nombre || '.'; end if;
v_tel := public._txt(d, 'tel', 30); if v_tel is null or length(v_tel) < 6 then v_tel := 'sin teléfono'; end if;
v_email := lower(public._txt(d, 'email', 160));
if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then v_email := null; end if;
v_mod_d := case when d ->> 'modalidad' in ('presencial', 'virtual') then d ->> 'modalidad' end;   -- 2026-11-29: agenda 1.14.0
v_mat := public._big(d, 'matricula'); v_cuota := public._big(d, 'cuota');
if not v_existe then
s := public._servicio_de(public._txt(d, 'curso', 80));
if s.id is not null then
select v into v_var from jsonb_array_elements(coalesce(s.extra -> 'variantes', '[]'::jsonb)) v where v ->> 'id' = d ->> 'curso';
end if;
v_curso := coalesce(public._txt(d, 'curso_nombre', 200), v_var ->> 'nombreReserva', s.extra ->> 'nombreReserva', s.nombre, 'Curso');
if length(v_curso) < 2 then v_curso := 'Curso'; end if;
insert into public.inscripciones (servicio_id, variante_id, curso_nombre, precio_ref, monto_gs, cliente_nombre, cliente_telefono,
cliente_email, notas, estado, origen, app_id, app_estado, horario, fecha_inicio, cuota_gs, cuotas_total, cuotas_pagadas,
deuda_gs, proximo_venc, pagado_en, suspendida_desde, pausa_dias, modalidad)
values (s.id, case when v_var is not null then d ->> 'curso' end, v_curso,
left(concat_ws(' · ', case when v_cuota is not null then 'Curso: ' || public._gs(v_cuota) || case when coalesce((d ->> 'mensual')::boolean, false) then ' / mes' else '' end end,
case when coalesce(v_mat, 0) > 0 then 'Matrícula: ' || public._gs(v_mat) else 'Sin matrícula' end), 300),
coalesce(v_mat, 0), v_nombre, v_tel, v_email, public._txt(d, 'notas', 1000), v_est, 'app', v_app, v_est_app,
public._txt(d, 'horario', 80), case when coalesce(d ->> 'inicio', '') ~ '^\d{4}-\d{2}-\d{2}$' then (d ->> 'inicio')::date end,
v_cuota, nullif(d ->> 'cuotas_total', '')::numeric::int, nullif(d ->> 'cuotas_pagadas', '')::numeric::int, public._big(d, 'deuda'),
case when coalesce(d ->> 'proximo_venc', '') ~ '^\d{4}-\d{2}-\d{2}$' then (d ->> 'proximo_venc')::date end,
case when coalesce((d ->> 'mat_pagada')::boolean, false) and v_est = 'pagada' then now() end,
case when coalesce(d ->> 'susp', '') ~ '^\d{4}-\d{2}-\d{2}$' then (d ->> 'susp')::date end,
greatest(0, coalesce(nullif(d ->> 'pausaDias', '')::numeric::int, 0)), coalesce(v_mod_d, 'presencial'))
returning * into i;
return jsonb_build_object('ok', true, 'resultado', 'creada', 'fila', to_jsonb(i));
end if;
update public.inscripciones set
estado = v_est, app_estado = v_est_app,
cliente_nombre = v_nombre,
cliente_telefono = case when v_tel = 'sin teléfono' then cliente_telefono else v_tel end,
cliente_email = coalesce(v_email, cliente_email),
horario = public._txt(d, 'horario', 80),
fecha_inicio = coalesce(case when coalesce(d ->> 'inicio', '') ~ '^\d{4}-\d{2}-\d{2}$' then (d ->> 'inicio')::date end, fecha_inicio),
cuota_gs = coalesce(v_cuota, cuota_gs),
monto_gs = case when origen = 'app' then coalesce(v_mat, monto_gs) else monto_gs end,
cuotas_total = nullif(d ->> 'cuotas_total', '')::numeric::int,
cuotas_pagadas = nullif(d ->> 'cuotas_pagadas', '')::numeric::int,
deuda_gs = public._big(d, 'deuda'),
proximo_venc = case when coalesce(d ->> 'proximo_venc', '') ~ '^\d{4}-\d{2}-\d{2}$' then (d ->> 'proximo_venc')::date end,
notas = case when origen = 'app' then public._txt(d, 'notas', 1000) else notas end,
app_id = coalesce(app_id, v_app),
suspendida_desde = case when coalesce(d ->> 'susp', '') ~ '^\d{4}-\d{2}-\d{2}$' then (d ->> 'susp')::date else null end,
pausa_dias = greatest(0, coalesce(nullif(d ->> 'pausaDias', '')::numeric::int, pausa_dias)),
modalidad = coalesce(v_mod_d, modalidad)
where id = i.id returning * into i;
return jsonb_build_object('ok', true, 'resultado', 'actualizada', 'fila', to_jsonb(i));
end $function$;

CREATE OR REPLACE FUNCTION public._semana_abierta(p_curso text, p_variante text, p_semana integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select public.es_admin() or p_semana is null or exists (
    select 1 from public.alumnos a join public.inscripciones i on i.cliente_email = a.email
    where auth.uid() is not null and a.user_id = auth.uid() and a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and i.servicio_id = p_curso and i.acceso and i.estado not in ('cancelada', 'borrador')
      and (p_variante is null or i.variante_id = p_variante)
      and (i.modalidad = 'presencial' or coalesce(i.fecha_inicio, (coalesce(i.acceso_desde, i.creado) at time zone 'America/Asuncion')::date) + 7 * (greatest(p_semana, 1) - 1) + coalesce(i.pausa_dias, 0)
          <= coalesce(i.suspendida_desde, public._hoy_py())));
$function$;

CREATE OR REPLACE FUNCTION public._inscripcion_datos_a_agenda()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare cambio jsonb := '{}'::jsonb;
begin
  if new.acceso and new.cliente_email is not null and new.estado <> 'cancelada'
     and (new.cliente_email is distinct from old.cliente_email or not coalesce(old.acceso, false)) then
    perform public._asegurar_alumno(new.cliente_email);
  end if;
  if coalesce(current_setting('tania.desde_app', true), '') = '1' then return null; end if;   -- vino de la app: la app ya tiene el dato
  if new.cliente_email is distinct from old.cliente_email and new.cliente_email is not null then cambio := cambio || jsonb_build_object('email', new.cliente_email); end if;
  if new.cliente_telefono is distinct from old.cliente_telefono and new.cliente_telefono is not null and new.cliente_telefono <> 'sin teléfono' then cambio := cambio || jsonb_build_object('tel', new.cliente_telefono); end if;
  if new.cliente_nombre is distinct from old.cliente_nombre and new.cliente_nombre is not null then cambio := cambio || jsonb_build_object('nombre', new.cliente_nombre); end if;
  if new.modalidad is distinct from old.modalidad and new.modalidad is not null then cambio := cambio || jsonb_build_object('modalidad', new.modalidad); end if;
  if cambio = '{}'::jsonb then return null; end if;
  update public.app_docs d set data = d.data || cambio, rev = nextval('public.app_docs_rev'), actualizado = clock_timestamp(),
         por = coalesce(nullif(lower(coalesce(auth.jwt() ->> 'email', '')), ''), 'panel')
   where d.tipo = 'i' and not d.borrado and (d.web_id = new.id or (new.app_id is not null and d.uuid = new.app_id))
     and (d.data || cambio) is distinct from d.data;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public._aula_intentar_abrir(p_insc uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare i public.inscripciones; u uuid := public._aula_uid_de(p_insc); aprob boolean;
begin
  select * into i from public.inscripciones where id = p_insc; if i.id is null then return null; end if;
  if i.modalidad = 'presencial' then return public._presencial_recalcular(p_insc); end if;   -- 2026-11-29: presencial = meses pagados
  aprob := exists (select 1 from public.aula_examenes x where x.user_id = u and x.servicio_id = i.servicio_id and x.mes = i.meses_habilitados and x.estado = 'aprobado');
  if aprob and i.meses_habilitados >= public._aula_meses_total(p_insc) then perform public._aula_emitir_cert(p_insc); return i.meses_habilitados; end if;
  if aprob and public._aula_mes_completo(p_insc, i.meses_habilitados)
     and exists (select 1 from public.aula_pagos p where p.inscripcion_id = p_insc and p.mes = i.meses_habilitados + 1 and p.estado = 'confirmado') then
    update public.inscripciones set meses_habilitados = meses_habilitados + 1 where id = p_insc returning meses_habilitados into i.meses_habilitados;
  end if;
  return i.meses_habilitados;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_revisar_pago_aula(p_id uuid, p_ok boolean, p_respuesta text DEFAULT NULL::text)
 RETURNS aula_pagos
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r public.aula_pagos;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  update public.aula_pagos set estado = case when p_ok then 'confirmado' else 'rechazado' end,
         respuesta = nullif(btrim(coalesce(p_respuesta, '')), ''), revisado_en = now()
   where id = p_id returning * into r;
  if r.id is null then raise exception 'PAGO_NO_EXISTE' using errcode = 'P0001'; end if;
  if p_ok then perform public._cuota_pagada_en_agenda(r.inscripcion_id, r.mes); perform public._aula_intentar_abrir(r.inscripcion_id); end if;
  return r;
end $function$;

CREATE OR REPLACE FUNCTION public.aula_inscribirme(p_curso text, p_notas text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare pf public.perfiles; v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  select * into pf from public.perfiles where user_id = auth.uid();
  if pf.user_id is null or length(regexp_replace(pf.telefono, '\D', '', 'g')) < 8 then raise exception 'COMPLETA_TU_PERFIL' using errcode = 'P0001'; end if;
  if exists (select 1 from public.inscripciones i where i.cliente_email = v_email and i.estado <> 'cancelada'
             and coalesce(i.variante_id, i.servicio_id) = p_curso) then raise exception 'YA_INSCRIPTA' using errcode = 'P0001'; end if;
  perform set_config('tania.modalidad', 'virtual', true);   -- 2026-11-29
  return public._crear_inscripcion(p_curso, pf.nombre, pf.telefono, v_email, p_notas);
end $function$;

CREATE OR REPLACE FUNCTION public._cuotas_alumna(p_user uuid, p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare i public.inscripciones; doc jsonb; res jsonb := '[]'::jsonb; hoy date := public._hoy_py();
  cuotas jsonb; k int; corr int; v date; base date; m date;
begin
  if p_user is null then return '[]'::jsonb; end if;
  for i in
    select ins.* from public.alumnos a join public.inscripciones ins on ins.cliente_email = a.email
    where a.user_id = p_user and a.email = lower(coalesce(p_email, '')) and (ins.acceso or (ins.estado = 'pendiente' and ins.pago_metodo = 'efectivo')) and ins.estado not in ('cancelada', 'borrador')
    order by ins.creado
  loop
    select d.data into doc from public.app_docs d where d.tipo = 'i' and not d.borrado and (d.web_id = i.id or (i.app_id is not null and d.uuid = i.app_id))
      order by d.rev desc limit 1;
    cuotas := '[]'::jsonb;
    if doc is not null and jsonb_typeof(doc -> 'cuotas') = 'array' and jsonb_array_length(doc -> 'cuotas') > 0 then
      cuotas := doc -> 'cuotas';
    elsif coalesce(i.cuotas_total, 0) > 0 and i.cuota_gs is not null then
      base := coalesce(i.fecha_inicio, (i.creado at time zone 'America/Asuncion')::date);
      for k in 0 .. i.cuotas_total - 1 loop
        m := (date_trunc('month', base) + make_interval(months => k))::date;
        v := least(make_date(extract(year from m)::int, extract(month from m)::int, 1) + (extract(day from base)::int - 1),
                   (date_trunc('month', m) + interval '1 month - 1 day')::date);
        cuotas := cuotas || jsonb_build_array(jsonb_build_object('mes', to_char(m, 'YYYY-MM'), 'venc', v, 'monto', i.cuota_gs, 'pagado', k < coalesce(i.cuotas_pagadas, 0)));
      end loop;
    end if;
    -- días de pausa que la agenda todavía no corrió en las fechas de las cuotas
    corr := greatest(0, coalesce(i.pausa_dias, 0) - coalesce(nullif(doc ->> 'pausaDias', '')::numeric::int, 0));
    res := res || jsonb_build_array(jsonb_build_object(
      'inscripcion_id', i.id, 'servicio_id', i.servicio_id, 'modalidad', i.modalidad, 'meses_habilitados', i.meses_habilitados, 'curso', i.curso_nombre, 'referencia', i.referencia,
      'pausada', i.suspendida_desde is not null, 'suspendida_desde', i.suspendida_desde, 'pausa_dias', coalesce(i.pausa_dias, 0), 'hoy', hoy,
      'matricula', case when coalesce(i.monto_gs, 0) > 0 then jsonb_build_object('monto', i.monto_gs, 'pagada', i.estado = 'pagada', 'fecha', i.pagado_en, 'metodo', i.pago_metodo, 'efectivo_inicio', i.estado = 'pendiente' and i.pago_metodo = 'efectivo') end,
      'cuotas', coalesce((select jsonb_agg(c order by (c ->> 'n')::int) from (
        select jsonb_build_object('n', x.ord, 'mes', x.q ->> 'mes',
          'venc', case when coalesce((x.q ->> 'pagado')::boolean, false) or (x.q ->> 'venc') is null then x.q ->> 'venc' else ((x.q ->> 'venc')::date + corr)::text end,
          'monto', coalesce(nullif(x.q ->> 'monto', '')::numeric, 0)::bigint,
          'pagado', coalesce((x.q ->> 'pagado')::boolean, false), 'fecha_pago', nullif(x.q ->> 'fp', ''),
          'estado', case when coalesce((x.q ->> 'pagado')::boolean, false) then 'pagada'
                         when i.suspendida_desde is not null then 'en_suspension'
                         when (x.q ->> 'venc') is not null and (x.q ->> 'venc')::date + corr < hoy then 'vencida'
                         else 'pendiente' end,
          'comprobante', (select p.estado from public.aula_pagos p where p.inscripcion_id = i.id and p.mes = x.ord order by p.creado desc limit 1)) c
        from jsonb_array_elements(cuotas) with ordinality as x(q, ord)) y), '[]'::jsonb)));
  end loop;
  return res;
end $function$;

create or replace function public.aula_mis_cuotas()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  return public._cuotas_alumna(auth.uid(), lower(coalesce(auth.jwt() ->> 'email', '')));
end $$;
revoke all on function public._cuotas_alumna(uuid, text) from public, anon, authenticated;

drop trigger if exists inscripciones_datos_a_agenda on public.inscripciones;
create trigger inscripciones_datos_a_agenda after update of cliente_email, cliente_telefono, cliente_nombre, acceso, modalidad on public.inscripciones
  for each row execute function public._inscripcion_datos_a_agenda();

-- 3) Cambiar la modalidad (panel web y panel de la profesora) ----------------
create or replace function public.admin_modalidad(p_id uuid, p_modalidad text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare i public.inscripciones;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  if p_modalidad not in ('presencial', 'virtual') then raise exception 'MODALIDAD_INVALIDA' using errcode = 'P0001'; end if;
  update public.inscripciones set modalidad = p_modalidad where id = p_id returning * into i;
  if not found then raise exception 'INSCRIPCION_NO_EXISTE' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'id', i.id, 'modalidad', i.modalidad, 'meses_habilitados', i.meses_habilitados);
end $$;
revoke all on function public.admin_modalidad(uuid, text) from public, anon;
grant execute on function public.admin_modalidad(uuid, text) to authenticated;

drop function if exists public.admin_alumnas();
create function public.admin_alumnas()
returns table(inscripcion_id uuid, referencia text, email text, nombre text, telefono text, servicio_id text, curso text, estado text, acceso boolean,
              tiene_cuenta boolean, entregas integer, pendientes integer, promedio numeric, creado timestamptz,
              modalidad text, meses_habilitados integer, cuotas_total integer, cuotas_pagadas integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
if not public.es_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
return query select i.id, i.referencia, i.cliente_email, coalesce(p.nombre, i.cliente_nombre), coalesce(nullif(p.telefono, ''), i.cliente_telefono),
i.servicio_id, i.curso_nombre, i.estado, i.acceso, u.id is not null,
(select count(*)::int from public.entregas e where e.email = i.cliente_email and e.servicio_id = i.servicio_id),
(select count(*)::int from public.entregas e where e.email = i.cliente_email and e.servicio_id = i.servicio_id and e.estado = 'enviada'),
(select round(avg(e.calificacion), 1) from public.entregas e where e.email = i.cliente_email and e.servicio_id = i.servicio_id and e.calificacion is not null),
i.creado, i.modalidad, i.meses_habilitados, i.cuotas_total, i.cuotas_pagadas
from public.inscripciones i
left join auth.users u on lower(u.email) = i.cliente_email
left join public.perfiles p on p.user_id = u.id
where i.estado not in ('cancelada', 'borrador') and not i.es_prueba
order by i.acceso, i.creado desc limit 1000;
end $$;
revoke all on function public.admin_alumnas() from public, anon;
grant execute on function public.admin_alumnas() to authenticated;

-- Lo que la alumna necesita saber de su modalidad
create or replace function public.aula_mi_modalidad()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('inscripcion_id', i.id, 'servicio_id', i.servicio_id, 'modalidad', i.modalidad,
           'meses_habilitados', i.meses_habilitados, 'meses_curso', greatest(public._aula_meses_total(i.id), 1),
           'cuotas_total', i.cuotas_total, 'cuotas_pagadas', i.cuotas_pagadas) order by i.creado), '[]'::jsonb)
    from public.alumnos a join public.inscripciones i on i.cliente_email = a.email
   where auth.uid() is not null and a.user_id = auth.uid() and a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
     and i.acceso and i.estado not in ('cancelada', 'borrador');
$$;
revoke all on function public.aula_mi_modalidad() from public, anon;
grant execute on function public.aula_mi_modalidad() to authenticated;

-- 4) Exámenes presenciales (la profe carga el resultado) ------------------
create table if not exists public.aula_examenes_presenciales (
  id uuid primary key default gen_random_uuid(),
  inscripcion_id uuid not null references public.inscripciones(id) on delete cascade,
  mes int not null check (mes between 1 and 36),
  estado text not null default 'agendado' check (estado in ('agendado', 'aprobado', 'desaprobado')),
  fecha date,
  nota numeric(3,1) check (nota is null or (nota >= 1 and nota <= 10)),
  comentario text check (comentario is null or length(comentario) <= 1000),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  unique (inscripcion_id, mes));
alter table public.aula_examenes_presenciales enable row level security;
drop policy if exists exp_admin on public.aula_examenes_presenciales;
create policy exp_admin on public.aula_examenes_presenciales for all using (public.es_admin()) with check (public.es_admin());
drop policy if exists exp_alumna on public.aula_examenes_presenciales;
create policy exp_alumna on public.aula_examenes_presenciales for select using (exists (
  select 1 from public.alumnos a join public.inscripciones i on i.cliente_email = a.email
   where i.id = inscripcion_id and auth.uid() is not null and a.user_id = auth.uid() and a.email = lower(coalesce(auth.jwt() ->> 'email', ''))));
grant select on public.aula_examenes_presenciales to authenticated;
grant insert, update, delete on public.aula_examenes_presenciales to authenticated;   -- RLS: solo admin
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'aula_examenes_presenciales') then
    alter publication supabase_realtime add table public.aula_examenes_presenciales;
  end if;
end $$;

create or replace function public.admin_examen_presencial(p_inscripcion uuid, p_mes int, p_estado text, p_fecha date default null,
                                                         p_nota numeric default null, p_comentario text default null)
returns public.aula_examenes_presenciales language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.aula_examenes_presenciales;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  if p_estado not in ('agendado', 'aprobado', 'desaprobado') then raise exception 'ESTADO_INVALIDO' using errcode = 'P0001'; end if;
  if p_mes is null or p_mes < 1 or p_mes > 36 then raise exception 'MES_INVALIDO' using errcode = 'P0001'; end if;
  if p_nota is not null and (p_nota < 1 or p_nota > 10) then raise exception 'NOTA_INVALIDA' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.inscripciones where id = p_inscripcion) then raise exception 'INSCRIPCION_NO_EXISTE' using errcode = 'P0001'; end if;
  insert into public.aula_examenes_presenciales (inscripcion_id, mes, estado, fecha, nota, comentario)
  values (p_inscripcion, p_mes, p_estado, p_fecha, p_nota, nullif(btrim(coalesce(p_comentario, '')), ''))
  on conflict (inscripcion_id, mes) do update set estado = excluded.estado, fecha = coalesce(excluded.fecha, aula_examenes_presenciales.fecha),
     nota = excluded.nota, comentario = excluded.comentario, actualizado = now()
  returning * into r;
  return r;
end $$;
revoke all on function public.admin_examen_presencial(uuid, int, text, date, numeric, text) from public, anon;
grant execute on function public.admin_examen_presencial(uuid, int, text, date, numeric, text) to authenticated;

-- 5) Recordatorio de cuotas por Web Push ---------------------------------
create table if not exists public.aula_push_subs (
  endpoint text primary key check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  user_id uuid not null,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  creado timestamptz not null default now(),
  ultimo_envio timestamptz,
  ultimo_recordatorio date);
alter table public.aula_push_subs enable row level security;   -- sin políticas: solo por las funciones de abajo / service_role

create or replace function public.aula_push_guardar(p_endpoint text, p_p256dh text, p_auth text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  if (select count(*) from public.aula_push_subs where user_id = auth.uid()) >= 10 then
    delete from public.aula_push_subs where endpoint = (select endpoint from public.aula_push_subs where user_id = auth.uid() order by creado limit 1);
  end if;
  insert into public.aula_push_subs (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  return true;
end $$;
create or replace function public.aula_push_borrar(p_endpoint text)
returns boolean language sql security definer set search_path = public, pg_temp as $$
  with b as (delete from public.aula_push_subs where endpoint = p_endpoint and user_id = auth.uid() returning 1) select exists (select 1 from b);
$$;
revoke all on function public.aula_push_guardar(text, text, text) from public, anon;
revoke all on function public.aula_push_borrar(text) from public, anon;
grant execute on function public.aula_push_guardar(text, text, text) to authenticated;
grant execute on function public.aula_push_borrar(text) to authenticated;

-- Qué recordar hoy (solo service_role / Edge Function). Una vez por día por dispositivo; si está vencida, cada 3 días.
-- No incluye datos bancarios: solo curso, monto y fecha.
create or replace function public.push_recordatorios_cuotas(p_marcar boolean default true)
returns table(endpoint text, p256dh text, auth text, titulo text, cuerpo text)
language plpgsql security definer set search_path = public, pg_temp as $$
declare s record; c jsonb; q jsonb; hoy date := public._hoy_py(); t text; b text; prox jsonb; venc int; dias int;
begin
  for s in select x.*, a.email from public.aula_push_subs x join public.alumnos a on a.user_id = x.user_id loop
    t := null; b := null;
    for c in select y.v from jsonb_array_elements(public._cuotas_alumna(s.user_id, s.email)) as y(v) loop
      if coalesce((c ->> 'pausada')::boolean, false) then continue; end if;
      select count(*) into venc from jsonb_array_elements(c -> 'cuotas') as y(v) where y.v ->> 'estado' = 'vencida';
      select y.v into prox from jsonb_array_elements(c -> 'cuotas') as y(v) where y.v ->> 'estado' = 'pendiente' and (y.v ->> 'venc') is not null order by (y.v ->> 'venc')::date limit 1;
      dias := case when prox is not null then (prox ->> 'venc')::date - hoy end;
      if venc > 0 and (s.ultimo_recordatorio is null or s.ultimo_recordatorio <= hoy - 3) then
        t := 'Tenés ' || case when venc = 1 then 'una cuota vencida' else venc || ' cuotas vencidas' end;
        b := (c ->> 'curso') || ': tocá para ver tus cuotas y enviar el comprobante.';
        exit;
      elsif dias between 0 and 3 and (s.ultimo_recordatorio is null or s.ultimo_recordatorio < hoy) then
        t := case dias when 0 then 'Tu cuota vence hoy' when 1 then 'Tu cuota vence mañana' else 'Tu cuota vence en ' || dias || ' días' end;
        b := (c ->> 'curso') || ' · Gs. ' || replace(to_char((prox ->> 'monto')::bigint, 'FM999,999,999'), ',', '.') || ' · vence ' || to_char((prox ->> 'venc')::date, 'DD/MM');
        exit;
      end if;
    end loop;
    if t is not null then
      if p_marcar then update public.aula_push_subs set ultimo_recordatorio = hoy where aula_push_subs.endpoint = s.endpoint; end if;
      endpoint := s.endpoint; p256dh := s.p256dh; auth := s.auth; titulo := t; cuerpo := b; return next;
    end if;
  end loop;
end $$;
revoke all on function public.push_recordatorios_cuotas(boolean) from public, anon, authenticated;
grant execute on function public.push_recordatorios_cuotas(boolean) to service_role;

-- 6) Seguimiento por mérito: solo virtuales
CREATE OR REPLACE FUNCTION public.admin_aula_seguimiento()
 RETURNS TABLE(inscripcion_id uuid, nombre text, telefono text, curso text, servicio_id text, mes integer, clases integer, aprobadas integer, enviadas integer, ultima_entrega timestamp with time zone, plazo date, atrasada boolean, examen_estado text, certificado text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare hoy date := (now() at time zone 'America/Asuncion')::date;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  return query
  with b as (select i.*, public._aula_uid_de(i.id) uid from public.inscripciones i where i.acceso and i.estado <> 'cancelada' and not i.es_prueba and i.modalidad = 'virtual')   -- 2026-11-29: el seguimiento por mérito es solo de las virtuales
  select b.id, coalesce(pf.nombre, b.cliente_nombre), coalesce(nullif(pf.telefono, ''), b.cliente_telefono), b.curso_nombre, b.servicio_id, b.meses_habilitados,
         c.total, c.aprobadas, c.enviadas,
         (select max(e.creado) from public.entregas e where e.user_id = b.uid and e.servicio_id = b.servicio_id),
         pl.vence,
         pl.vence is not null and pl.vence < hoy and not coalesce((select true from public.aula_examenes x where x.user_id = b.uid and x.servicio_id = b.servicio_id and x.mes = b.meses_habilitados and x.estado = 'aprobado' limit 1), false),
         (select x.estado from public.aula_examenes x where x.user_id = b.uid and x.servicio_id = b.servicio_id and x.mes = b.meses_habilitados and x.estado <> 'cancelado' order by x.creado desc limit 1),
         (select ce.codigo from public.aula_certificados ce where ce.inscripcion_id = b.id)
    from b left join public.perfiles pf on pf.user_id = b.uid
    left join public.aula_plazos pl on pl.servicio_id = b.servicio_id and pl.mes = b.meses_habilitados
    cross join lateral public._aula_clases_mes(b.id, b.meses_habilitados) c
   order by 12 desc, 2;
end $function$;

-- 7) Recordatorio diario (aplicado después de publicar la Edge Function recordar-cuotas, verify_jwt = false):
create extension if not exists pg_cron;
select cron.unschedule('recordar-cuotas-aula') where exists (select 1 from cron.job where jobname = 'recordar-cuotas-aula');
select cron.schedule('recordar-cuotas-aula', '0 12 * * *',   -- 12:00 UTC = 09:00 en Asunción
  $c$select net.http_post(url := 'https://wfngdgqihtiqkokhxjqv.supabase.co/functions/v1/recordar-cuotas', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 30000)$c$);
