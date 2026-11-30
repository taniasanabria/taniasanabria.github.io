-- 2026-11-30 · Calendario: UN solo evento por turno/cuota aunque haya varios celulares con la app.
-- Antes cada celular escribía en el calendario que tenía elegido (y las versiones viejas dejaban copias en el
-- calendario anterior al cambiar de calendario). Ahora el servidor recuerda:
--   · app_calendario: cuál es EL calendario compartido (id de Google, igual en todos los celulares) y qué celular
--     es el único que escribe en él ("escritor"; si deja de aparecer 2 días, lo toma otro celular que tenga ese calendario).
--   · app_cal_eventos: clave estable (t:<turno> / c:<alumna>:<n° cuota>) → id del evento en Google (_SYNC_ID).
-- Idempotente.
create table if not exists public.app_calendario (
  id int primary key default 1 check (id = 1),
  cal text not null,                 -- id de Google del calendario (Calendars.OWNER_ACCOUNT en Android)
  nombre text,
  escritor text,                     -- id del celular que escribe (generado por la app)
  escritor_nombre text,              -- marca/modelo, para mostrar
  visto timestamptz,                 -- última vez que el escritor sincronizó
  actualizado timestamptz not null default now());
alter table public.app_calendario enable row level security;
revoke all on public.app_calendario from anon, authenticated;
insert into public.app_calendario (id, cal, nombre)
  values (1, '5a7efd95e931c4bbef507cb00e8a6b4a0612307ec5c1eeb4bca7c1fa7e28397a@group.calendar.google.com', 'Agenda Tania')
  on conflict (id) do nothing;

create table if not exists public.app_cal_eventos (
  clave text primary key,
  cal text not null,
  sync_id text,
  titulo text,
  inicio timestamptz,
  actualizado timestamptz not null default now());
alter table public.app_cal_eventos enable row level security;
revoke all on public.app_cal_eventos from anon, authenticated;

-- Lo llama cada celular antes de tocar el calendario.
--  p_cals: ids (de Google) de los calendarios editables que tiene ese celular. p_quiero: tiene la sincronización activada.
--  p_elegir + p_sel/p_nombre: Tania/Harold eligieron a mano otro calendario en Ajustes → pasa a ser el compartido.
create or replace function public.app_calendario(p_dev text, p_modelo text, p_cals jsonb, p_quiero boolean,
                                                 p_elegir boolean default false, p_sel text default null, p_nombre text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.app_calendario; v_tengo boolean; v_soy boolean;
begin
  if not public.es_admin() then raise exception 'NO_ADMIN'; end if;
  if coalesce(p_dev,'') = '' then raise exception 'FALTA_DISPOSITIVO'; end if;
  select * into r from public.app_calendario where id = 1 for update;
  if not found then
    if coalesce(p_sel,'') = '' then return jsonb_build_object('cal', null, 'soy', false); end if;
    insert into public.app_calendario (id, cal, nombre) values (1, lower(p_sel), p_nombre) returning * into r;
  end if;
  if p_elegir and coalesce(p_sel,'') <> '' and p_quiero then
    if lower(p_sel) <> r.cal then delete from public.app_cal_eventos where cal = r.cal; end if;
    update public.app_calendario set cal = lower(p_sel), nombre = coalesce(p_nombre, nombre), escritor = p_dev,
      escritor_nombre = p_modelo, visto = now(), actualizado = now() where id = 1 returning * into r;
  end if;
  v_tengo := coalesce(p_cals, '[]'::jsonb) ? r.cal;
  if p_quiero and v_tengo and (r.escritor is null or r.escritor = p_dev or r.visto is null or r.visto < now() - interval '2 days') then
    update public.app_calendario set escritor = p_dev, escritor_nombre = p_modelo, visto = now(),
      actualizado = case when r.escritor is distinct from p_dev then now() else actualizado end
      where id = 1 returning * into r;
  end if;
  v_soy := p_quiero and v_tengo and r.escritor = p_dev;
  return jsonb_build_object('cal', r.cal, 'nombre', r.nombre, 'soy', v_soy, 'tengo', v_tengo,
    'escritor_nombre', r.escritor_nombre, 'visto', r.visto,
    'eventos', case when v_soy then coalesce((select jsonb_object_agg(clave, sync_id) from public.app_cal_eventos
                                               where cal = r.cal and sync_id is not null), '{}'::jsonb) end);
end $$;

-- El celular escritor informa qué evento quedó para cada clave (p_eventos: [{k, s, t, i}], i = epoch ms).
create or replace function public.app_cal_reportar(p_dev text, p_eventos jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.app_calendario; n int;
begin
  if not public.es_admin() then raise exception 'NO_ADMIN'; end if;
  select * into r from public.app_calendario where id = 1 for update;
  if not found or r.escritor is distinct from p_dev then return jsonb_build_object('ok', false, 'motivo', 'no_escritor'); end if;
  delete from public.app_cal_eventos where cal <> r.cal
     or clave not in (select y.v->>'k' from jsonb_array_elements(coalesce(p_eventos,'[]'::jsonb)) as y(v));
  insert into public.app_cal_eventos (clave, cal, sync_id, titulo, inicio, actualizado)
    select y.v->>'k', r.cal, nullif(y.v->>'s',''), y.v->>'t',
           case when (y.v->>'i') ~ '^\d+$' then to_timestamp((y.v->>'i')::bigint / 1000.0) end, now()
      from jsonb_array_elements(coalesce(p_eventos,'[]'::jsonb)) as y(v) where coalesce(y.v->>'k','') <> ''
    on conflict (clave) do update set cal = excluded.cal, sync_id = coalesce(excluded.sync_id, public.app_cal_eventos.sync_id),
      titulo = excluded.titulo, inicio = excluded.inicio, actualizado = now();
  get diagnostics n = row_count;
  update public.app_calendario set visto = now() where id = 1;
  return jsonb_build_object('ok', true, 'n', n);
end $$;

revoke all on function public.app_calendario(text, text, jsonb, boolean, boolean, text, text) from public, anon;
revoke all on function public.app_cal_reportar(text, jsonb) from public, anon;
grant execute on function public.app_calendario(text, text, jsonb, boolean, boolean, text, text) to authenticated;
grant execute on function public.app_cal_reportar(text, jsonb) to authenticated;
