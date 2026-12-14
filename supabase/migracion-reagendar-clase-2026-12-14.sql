-- =====================================================================================================
-- Migracion 2026-12-14 - Reagendar UNA clase de una alumna (clase de recuperacion)
--
-- Cuando una alumna falta a una clase, Tania marca esa clase como "ausente" y, si quiere, la pasa a otro dia y hora
-- SOLO para esa alumna. No cambia el curso, ni su horario fijo semanal, ni a las demas alumnas.
--
--   * Tabla clases_recuperacion: una fila por clase perdida (inscripcion + fecha original).
--       estado 'ausente'    = falto y todavia no tiene nueva fecha
--       estado 'reagendada' = tiene nueva fecha y hora (la clase de recuperacion)
--       estado 'recuperada' = asistio a la clase de recuperacion
--   * RLS: solo Tania (es_admin) lee y escribe. Las alumnas leen SOLO lo suyo con aula_mis_recuperaciones().
--   * _intervalos_ocupados: la clase original de esa alumna deja de ocupar su horario ese dia y la recuperacion
--     ocupa el horario nuevo (los turnos de la web ya no se pueden reservar encima).
--   * Tiempo real: la agenda y la web publica se enteran al instante.
-- No borra ni modifica datos existentes. Se puede ejecutar mas de una vez. Pegar completo en el SQL Editor.
-- =====================================================================================================

-- 1) Tabla ---------------------------------------------------------------------------------------------
create table if not exists public.clases_recuperacion (
  id uuid primary key default gen_random_uuid(),
  inscripcion_id uuid not null references public.inscripciones (id) on delete cascade,
  servicio_id text,
  curso_nombre text not null default '' check (length(curso_nombre) <= 200),
  clase_nro int check (clase_nro is null or clase_nro between 1 and 999),
  fecha_original date not null,
  hora_original text check (hora_original is null or hora_original ~ '^[0-9]{2}:[0-9]{2}$'),
  estado text not null default 'ausente' check (estado in ('ausente', 'reagendada', 'recuperada')),
  nueva_fecha date,
  nueva_hora text check (nueva_hora is null or nueva_hora ~ '^[0-9]{2}:[0-9]{2}$'),
  nueva_hora_fin text check (nueva_hora_fin is null or nueva_hora_fin ~ '^[0-9]{2}:[0-9]{2}$'),
  nota text check (nota is null or length(nota) <= 500),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  constraint clases_recuperacion_unica unique (inscripcion_id, fecha_original),
  constraint clases_recuperacion_coherente check (
    (estado = 'ausente' and nueva_fecha is null and nueva_hora is null and nueva_hora_fin is null)
    or (estado in ('reagendada', 'recuperada') and nueva_fecha is not null and nueva_hora is not null
        and nueva_hora_fin is not null and nueva_hora_fin > nueva_hora))
);
create index if not exists clases_recuperacion_nueva_idx on public.clases_recuperacion (nueva_fecha) where nueva_fecha is not null;
create index if not exists clases_recuperacion_original_idx on public.clases_recuperacion (fecha_original);

-- Completa el curso desde la inscripcion y no deja agendar para una inscripcion cancelada.
create or replace function public._clases_recuperacion_antes() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
declare i public.inscripciones;
begin
  select * into i from public.inscripciones where id = new.inscripcion_id;
  if i.id is null then raise exception 'INSCRIPCION_NO_EXISTE' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' and i.estado = 'cancelada' then raise exception 'INSCRIPCION_CANCELADA' using errcode = 'P0001'; end if;
  new.servicio_id := coalesce(new.servicio_id, i.servicio_id);
  if coalesce(new.curso_nombre, '') = '' then new.curso_nombre := coalesce(i.curso_nombre, ''); end if;
  new.nota := nullif(btrim(coalesce(new.nota, '')), '');
  new.actualizado := now();
  return new;
end $f$;
drop trigger if exists clases_recuperacion_antes on public.clases_recuperacion;
create trigger clases_recuperacion_antes before insert or update on public.clases_recuperacion
  for each row execute function public._clases_recuperacion_antes();

-- 2) Seguridad (RLS): solo Tania ----------------------------------------------------------------------------
alter table public.clases_recuperacion enable row level security;
drop policy if exists clases_recuperacion_admin on public.clases_recuperacion;
create policy clases_recuperacion_admin on public.clases_recuperacion for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
revoke all on public.clases_recuperacion from public, anon;
grant select, insert, update, delete on public.clases_recuperacion to authenticated;

-- 3) La web publica y la agenda se enteran de cualquier cambio (horarios libres al instante) -----------------
drop trigger if exists ocupacion_aviso_clases_recuperacion on public.clases_recuperacion;
create trigger ocupacion_aviso_clases_recuperacion after insert or update or delete on public.clases_recuperacion
  for each statement execute function public._tocar_ocupacion();

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'clases_recuperacion') then
    alter publication supabase_realtime add table public.clases_recuperacion;
  end if;
end $$;

-- 4) Horarios ocupados: la clase original de esa alumna se libera y la recuperacion ocupa el horario nuevo -----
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
    and not exists (select 1 from public.clases_recuperacion cr where cr.inscripcion_id = i.id and cr.fecha_original = d.dia)
  union all
  -- Cursos de un dia (Perfeccionamiento y Actualizacion): ocupan su fecha y horas aunque todavia no haya inscriptas
  select ((c.dia + c.ini) at time zone z.zona), ((c.dia + c.fin) at time zone z.zona), 'curso'::text
  from public._cursos_un_dia(p_desde, p_hasta) c, z
  union all
  -- Clases de recuperacion (una sola alumna, dia y hora nuevos)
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
$f$;
revoke all on function public._intervalos_ocupados(date, date) from public, anon, authenticated;

-- 5) Aula: la alumna ve SOLO sus clases pendientes de recuperar o ya reagendadas (sin notas internas) ----------
create or replace function public.aula_mis_recuperaciones()
returns table (id uuid, servicio_id text, curso_nombre text, clase_nro int, fecha_original date, estado text,
               nueva_fecha date, nueva_hora text, nueva_hora_fin text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select cr.id, cr.servicio_id, cr.curso_nombre, cr.clase_nro, cr.fecha_original, cr.estado,
         cr.nueva_fecha, cr.nueva_hora, cr.nueva_hora_fin
  from public.clases_recuperacion cr
  join public.inscripciones i on i.id = cr.inscripcion_id
  join public.alumnos a on a.email = i.cliente_email
  where auth.uid() is not null and a.user_id = auth.uid()
    and a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
    and i.estado <> 'cancelada'
    and cr.estado in ('ausente', 'reagendada')
    and coalesce(cr.nueva_fecha, cr.fecha_original) >= public._hoy_py() - 30
  order by coalesce(cr.nueva_fecha, cr.fecha_original), cr.nueva_hora;
$f$;
revoke all on function public.aula_mis_recuperaciones() from public, anon;
grant execute on function public.aula_mis_recuperaciones() to authenticated;

notify pgrst, 'reload schema';

-- Verificacion (resultado esperado: tabla = 1, rls = true, politica = 1, trigger = 2, funcion_aula = 1, funcion_ocupados_con_recuperacion = true)
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'clases_recuperacion') as tabla,
  (select relrowsecurity from pg_class where oid = 'public.clases_recuperacion'::regclass) as rls,
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'clases_recuperacion') as politica,
  (select count(*) from pg_trigger where not tgisinternal and tgname in ('clases_recuperacion_antes', 'ocupacion_aviso_clases_recuperacion')) as trigger,
  (select count(*) from pg_proc where proname = 'aula_mis_recuperaciones') as funcion_aula,
  (select position('clases_recuperacion' in pg_get_functiondef('public._intervalos_ocupados(date, date)'::regprocedure)) > 0) as funcion_ocupados_con_recuperacion;
