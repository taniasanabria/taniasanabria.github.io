-- 2026-12-13 - Instagram: importacion MANUAL por rango de fechas (boton "Importar ahora" del panel).
-- Solo ASCII; idempotente (se puede ejecutar mas de una vez). Requiere migracion-instagram-galeria-2026-12-13.sql.
--  * La importacion AUTOMATICA (cada 30 min) sigue usando ig_estado.desde y solo trae lo nuevo.
--  * La MANUAL usa estas columnas: el rango pedido (manual_desde .. manual_hasta) y el avance, que el panel muestra en vivo.
begin;

alter table public.ig_estado
  add column if not exists manual_estado text not null default 'inactivo',
  add column if not exists manual_desde timestamptz,
  add column if not exists manual_hasta timestamptz,
  add column if not exists manual_inicio timestamptz,
  add column if not exists manual_fin timestamptz,
  add column if not exists manual_actualizado timestamptz,
  add column if not exists manual_total int,
  add column if not exists manual_hechas int not null default 0,
  add column if not exists manual_importadas int not null default 0,
  add column if not exists manual_revisar int not null default 0,
  add column if not exists manual_omitidas int not null default 0,
  add column if not exists manual_errores int not null default 0,
  add column if not exists manual_mensaje text;

alter table public.ig_estado drop constraint if exists ig_estado_manual_estado_check;
alter table public.ig_estado add constraint ig_estado_manual_estado_check
  check (manual_estado in ('inactivo', 'pendiente', 'en_curso', 'listo', 'error'));

-- El corte de la importacion automatica nunca puede quedar antes del momento en que se activo (13/12/2026 13:54, hora de Paraguay).
update public.ig_estado set desde = greatest(desde, timestamptz '2026-12-13 16:54:18.440+00') where id = 1;

commit;

-- Verificacion
select id, activo, desde, manual_estado, manual_desde, manual_hasta from public.ig_estado;
