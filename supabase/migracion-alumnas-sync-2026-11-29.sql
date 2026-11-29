-- 2026-11-29 · Alumnas: mismos datos en la agenda (app), el panel (/admin) y el aula, en ambos sentidos.
-- Problema: el email de una alumna que ya cursaba no aparecía en el panel y "Dar acceso" fallaba (HTTP 400:
--   null value in column "email" of relation "alumnos"), porque la inscripción no tenía email en el servidor.
-- Cambios (idempotente):
--   1) admin_editar_alumna(): el panel/aula pueden cargar o corregir nombre, teléfono y email de una inscripción.
--   2) Trigger: cualquier cambio de nombre/teléfono/email hecho fuera de la app (panel, aula, SQL) se copia
--      al documento de la agenda (app_docs, rev nueva) → los celulares lo reciben al instante (realtime) y
--      lo muestran en la ficha de la alumna. Lo que llega desde la app no se re-copia (evita bucles).
--   3) Si la alumna ya tiene acceso y cambia su email (desde la app o el panel) se crea su ficha de aula
--      (alumnos + código) con el email nuevo, para que siga pudiendo entrar.
--   4) admin_dar_acceso(): sin email → error claro FALTA_EMAIL (antes: 400 de base de datos).
--   5) Semanas del aula: la semana N abre en  inicio + 7×(N−1) días, con inicio = fecha de inicio del curso
--      que figura en la agenda (fecha_inicio); si no hay, como antes (fecha de acceso / inscripción).
--      El avance por mérito (meses habilitados, exámenes, pagos) no cambia.

-- 1) Editar datos de contacto desde el panel
create or replace function public.admin_editar_alumna(p_id uuid, p_nombre text default null, p_telefono text default null, p_email text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare i public.inscripciones; v_email text := nullif(lower(btrim(coalesce(p_email, ''))), ''); v_tel text := nullif(btrim(coalesce(p_telefono, '')), '');
        v_nom text := nullif(btrim(coalesce(p_nombre, '')), ''); v_cod text;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  if v_email is not null and (length(v_email) > 160 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'EMAIL_INVALIDO' using errcode = 'P0001'; end if;
  if v_tel is not null and length(regexp_replace(v_tel, '\D', '', 'g')) < 6 then raise exception 'TELEFONO_INVALIDO' using errcode = 'P0001'; end if;
  if v_nom is not null and length(v_nom) < 2 then raise exception 'NOMBRE_INVALIDO' using errcode = 'P0001'; end if;
  update public.inscripciones set
      cliente_email = coalesce(v_email, cliente_email),
      cliente_telefono = coalesce(left(v_tel, 30), cliente_telefono),
      cliente_nombre = coalesce(left(v_nom, 120), cliente_nombre)
    where id = p_id returning * into i;
  if not found then raise exception 'INSCRIPCION_NO_EXISTE' using errcode = 'P0001'; end if;
  if i.acceso and i.cliente_email is not null then v_cod := public._asegurar_alumno(i.cliente_email); end if;
  return jsonb_build_object('ok', true, 'id', i.id, 'email', i.cliente_email, 'telefono', i.cliente_telefono, 'nombre', i.cliente_nombre, 'acceso', i.acceso, 'codigo', v_cod);
end $$;
revoke all on function public.admin_editar_alumna(uuid, text, text, text) from public, anon;
grant execute on function public.admin_editar_alumna(uuid, text, text, text) to authenticated;

-- 2) + 3) Inscripción → documento de la agenda, y ficha de aula para el email nuevo
create or replace function public._inscripcion_datos_a_agenda()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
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
  if cambio = '{}'::jsonb then return null; end if;
  update public.app_docs d set data = d.data || cambio, rev = nextval('public.app_docs_rev'), actualizado = clock_timestamp(),
         por = coalesce(nullif(lower(coalesce(auth.jwt() ->> 'email', '')), ''), 'panel')
   where d.tipo = 'i' and not d.borrado and (d.web_id = new.id or (new.app_id is not null and d.uuid = new.app_id))
     and (d.data || cambio) is distinct from d.data;
  return null;
end $$;
revoke all on function public._inscripcion_datos_a_agenda() from public, anon, authenticated;
drop trigger if exists inscripciones_datos_a_agenda on public.inscripciones;
create trigger inscripciones_datos_a_agenda after update of cliente_email, cliente_telefono, cliente_nombre, acceso on public.inscripciones
  for each row execute function public._inscripcion_datos_a_agenda();

-- 4) Dar acceso: email obligatorio (mensaje claro)
create or replace function public.admin_dar_acceso(p_id uuid, p_acceso boolean default true)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare i public.inscripciones; v_cod text;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  if p_acceso and exists (select 1 from public.inscripciones x where x.id = p_id and x.cliente_email is null) then
    raise exception 'FALTA_EMAIL' using errcode = 'P0001', hint = 'Cargá el email de la alumna (en la agenda o en el panel) antes de darle acceso.';
  end if;
  update public.inscripciones set acceso = p_acceso where id = p_id and estado <> 'cancelada' returning * into i;
  if not found then raise exception 'INSCRIPCION_NO_DISPONIBLE' using errcode = 'P0001'; end if;
  if i.acceso then v_cod := public._asegurar_alumno(i.cliente_email); end if;
  return jsonb_build_object('ok', true, 'id', i.id, 'acceso', i.acceso, 'email', i.cliente_email, 'codigo', v_cod,
                            'cuenta_creada', exists (select 1 from public.alumnos a where a.email = i.cliente_email and a.user_id is not null));
end $$;

-- 5) Semanas: desde la fecha de inicio del curso (agenda), si la hay
create or replace function public._semana_abierta(p_curso text, p_variante text, p_semana integer)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.es_admin() or p_semana is null or exists (
    select 1 from public.alumnos a join public.inscripciones i on i.cliente_email = a.email
    where auth.uid() is not null and a.user_id = auth.uid() and a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and i.servicio_id = p_curso and i.acceso and i.estado not in ('cancelada', 'borrador')
      and (p_variante is null or i.variante_id = p_variante)
      and coalesce(i.fecha_inicio, (coalesce(i.acceso_desde, i.creado) at time zone 'America/Asuncion')::date) + 7 * (greatest(p_semana, 1) - 1) + coalesce(i.pausa_dias, 0)
          <= coalesce(i.suspendida_desde, public._hoy_py()));
$$;
create or replace function public._semana_abre(p_curso text, p_variante text, p_semana integer)
returns date language sql stable security definer set search_path = public, pg_temp as $$
  select min(coalesce(i.fecha_inicio, (coalesce(i.acceso_desde, i.creado) at time zone 'America/Asuncion')::date) + 7 * (greatest(coalesce(p_semana, 1), 1) - 1)
    + coalesce(i.pausa_dias, 0) + case when i.suspendida_desde is not null then greatest(0, public._hoy_py() - i.suspendida_desde) else 0 end)
  from public.alumnos a join public.inscripciones i on i.cliente_email = a.email
  where auth.uid() is not null and a.user_id = auth.uid() and a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
    and i.servicio_id = p_curso and i.acceso and i.estado not in ('cancelada', 'borrador')
    and (p_variante is null or i.variante_id = p_variante);
$$;

-- 6) Primer ingreso al aula con email + código (alumna que ya cursaba y nunca creó su cuenta):
--    el aula verifica el código y crea la cuenta con ese código como contraseña. Sin correos (no depende del SMTP).
create or replace function public.aula_primer_ingreso(p_email text, p_codigo text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_cod text := upper(btrim(coalesce(p_codigo, ''))); a public.alumnos; i public.inscripciones;
begin
  perform public._limite_ip('primer_ingreso', 10, interval '1 hour');
  select * into a from public.alumnos where email = v_email;
  if a.email is null or a.user_id is not null or a.codigo is distinct from v_cod
     or exists (select 1 from auth.users u where lower(u.email) = v_email) then
    return jsonb_build_object('ok', false);
  end if;
  select * into i from public.inscripciones x where x.cliente_email = v_email and x.acceso and x.estado <> 'cancelada' order by x.creado desc limit 1;
  if i.id is null then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'nombre', i.cliente_nombre, 'telefono', nullif(i.cliente_telefono, 'sin teléfono'));
end $$;
revoke all on function public.aula_primer_ingreso(text, text) from public;
grant execute on function public.aula_primer_ingreso(text, text) to anon, authenticated;
