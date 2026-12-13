-- 2026-12-12 · El blindado (maquillaje-alta-gama-blindado, "Maquillaje Profesional Gama Alta - Resistencia Blindado")
-- tenía el MISMO álbum que "Maquillaje Social Alta Gama": la migración del 2026-12-10 copió las 29 fotos de
-- maquillaje-alta-gama al blindado (todas creadas el 2026-12-10 16:40:52 UTC, con alt "Maquillaje Alta Gama Blindado: trabajo de Tania Sanabria").
--
-- Esta migración quita SOLO esas copias del álbum del blindado, para que Tania lo llene con sus propias fotos
-- desde el panel (Galería → Servicios → "Maquillaje Profesional Gama Alta - Resistencia Blindado").
--  * NO toca las fotos de maquillaje-alta-gama (siguen igual).
--  * NO borra archivos del Storage: solo filas de la tabla fotos (las imágenes siguen en la galería principal y en Alta Gama).
--  * NO toca fotos que se hayan agregado después al blindado (otra fecha u otro texto).
--  * Guarda una copia de las filas quitadas en public.respaldo_fotos_blindado_20261212 por si hay que restaurarlas.
-- Idempotente: se puede ejecutar más de una vez.
begin;

create table if not exists public.respaldo_fotos_blindado_20261212 (like public.fotos including defaults);
alter table public.respaldo_fotos_blindado_20261212 enable row level security;   -- sin políticas: solo el dueño/servicio
revoke all on public.respaldo_fotos_blindado_20261212 from anon, authenticated;

insert into public.respaldo_fotos_blindado_20261212
select b.* from public.fotos b
 where b.servicio_id = 'maquillaje-alta-gama-blindado'
   and b.creado = timestamptz '2026-12-10 16:40:52.49232+00'
   and b.alt = 'Maquillaje Alta Gama Blindado: trabajo de Tania Sanabria'
   and exists (select 1 from public.fotos a where a.servicio_id = 'maquillaje-alta-gama' and a.origen = b.origen and a.ruta = b.ruta)
   and not exists (select 1 from public.respaldo_fotos_blindado_20261212 r where r.id = b.id);

delete from public.fotos b
 where b.servicio_id = 'maquillaje-alta-gama-blindado'
   and b.creado = timestamptz '2026-12-10 16:40:52.49232+00'
   and b.alt = 'Maquillaje Alta Gama Blindado: trabajo de Tania Sanabria'
   and exists (select 1 from public.fotos a where a.servicio_id = 'maquillaje-alta-gama' and a.origen = b.origen and a.ruta = b.ruta);

commit;

-- Verificación: alta gama = 29 (sin cambios); blindado = 0 (o solo fotos nuevas que se hayan subido); respaldo = 29.
select s.id, s.nombre, (select count(*) from public.fotos f where f.servicio_id = s.id) as fotos
  from public.servicios s where s.id in ('maquillaje-alta-gama', 'maquillaje-alta-gama-blindado');
select count(*) as copias_respaldadas from public.respaldo_fotos_blindado_20261212;
