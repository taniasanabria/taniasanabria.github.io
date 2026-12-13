-- 2026-12-13 - Instagram automatico: importa a la galeria las fotos nuevas de @taniasanabria__.
-- Lo usa el workflow .github/workflows/instagram-galeria.yml (tools/instagram/importar.mjs) y el panel
-- (Fotos -> "Instagram automatico"). Solo ASCII; idempotente (se puede ejecutar mas de una vez).
--  * ig_estado     : 1 fila. Encendido/apagado, desde cuando importar, ultimo resultado. Lo ve y cambia solo la admin.
--  * ig_importados : una fila por foto de Instagram vista (evita duplicados), con el album asignado.
--  * ig_privado    : token de Instagram renovado. SIN acceso para anon/authenticated (solo la clave de servicio).
-- Solo se importan publicaciones posteriores al momento de aplicar esta migracion (columna desde).
begin;

create table if not exists public.ig_estado (
  id int primary key default 1 check (id = 1),
  activo boolean not null default true,
  desde timestamptz not null default now(),
  umbral numeric not null default 0.75 check (umbral between 0 and 1),
  ultima_ejecucion timestamptz,
  ultimo_resultado text,
  ultimo_error text,
  token_expira timestamptz,
  actualizado timestamptz not null default now()
);
insert into public.ig_estado (id) values (1) on conflict (id) do nothing;

create table if not exists public.ig_privado (
  id int primary key default 1 check (id = 1),
  token text,
  semilla text,
  renovado timestamptz,
  expira timestamptz
);

create table if not exists public.ig_importados (
  id uuid primary key default gen_random_uuid(),
  media_id text not null unique,
  publicacion_id text,
  permalink text,
  publicado timestamptz,
  leyenda text,
  estado text not null default 'importada' check (estado in ('importada', 'revisar', 'omitida', 'error', 'eliminada', 'forzar')),
  ruta text,
  foto_galeria_id uuid references public.fotos (id) on delete set null,
  foto_servicio_id uuid references public.fotos (id) on delete set null,
  album_id text references public.albumes (id) on delete set null on update cascade,
  servicio_id text references public.servicios (id) on delete set null on update cascade,
  sugerido_servicio_id text references public.servicios (id) on delete set null on update cascade,
  confianza numeric,
  motivo text,
  tenia_logo boolean,
  logo_aplicado boolean,
  intentos int not null default 0,
  error text,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists ig_importados_creado_idx on public.ig_importados (creado desc);
create index if not exists ig_importados_estado_idx on public.ig_importados (estado);

alter table public.ig_estado enable row level security;
alter table public.ig_privado enable row level security;
alter table public.ig_importados enable row level security;

revoke all on public.ig_estado, public.ig_privado, public.ig_importados from anon, authenticated;
grant select, update on public.ig_estado to authenticated;
grant select, insert, update, delete on public.ig_importados to authenticated;
grant all on public.ig_estado, public.ig_privado, public.ig_importados to service_role;

drop policy if exists ig_estado_admin on public.ig_estado;
create policy ig_estado_admin on public.ig_estado for all to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists ig_importados_admin on public.ig_importados;
create policy ig_importados_admin on public.ig_importados for all to authenticated using (public.es_admin()) with check (public.es_admin());
-- ig_privado: sin politicas a proposito (nadie desde el navegador puede leer el token).

commit;

-- Verificacion
select id, activo, desde, umbral from public.ig_estado;
select count(*) as importados from public.ig_importados;
