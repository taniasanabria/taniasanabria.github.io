-- Migración 2026-12-10 · Nuevos precios de maquillaje de Tania + 2 servicios nuevos "Blindado".
-- Idempotente: se puede volver a correr. Ejecutar en Supabase → SQL Editor.
--
--  1) Maquillaje Social:           Gs. 250.000  →  A partir de Gs. 200.000
--  2) Maquillaje Social Alta Gama: Gs. 350.000  →  A partir de Gs. 250.000
--  3) NUEVO "Maquillaje Social Blindado"        Gs. 350.000  (va justo después de Maquillaje Social; orden 15)
--  4) NUEVO "Maquillaje Alta Gama Blindado"     Gs. 380.000  (va justo después de Maquillaje Social Alta Gama; orden 25)
-- Los nuevos copian categoría, seña (Gs. 100.000), duración y detalles/normas (extra) de su servicio base,
-- y reciben COPIAS de las fotos de su servicio base (mismas imágenes del sitio/Storage; no se sube nada nuevo).
-- Los servicios nuevos solo se crean si no existen (no pisa cambios que Tania haga después en el panel).

begin;

update public.servicios set precio_texto = 'A partir de Gs. 200.000', precio_gs = 200000
 where id = 'maquillaje-social';

update public.servicios set precio_texto = 'A partir de Gs. 250.000', precio_gs = 250000
 where id = 'maquillaje-alta-gama';

insert into public.servicios (id, categoria, nombre, descripcion, precio_texto, precio_reserva_texto, precio_gs, sena_gs, duracion_texto, duracion_min, usa_turno, activo, orden, extra)
values ('maquillaje-social-blindado', 'maquillaje', 'Maquillaje Social Blindado', 'Maquillaje social de larga duración, resistente al sudor y a las lágrimas. Ideal para eventos largos.', 'Gs. 350.000', null, 350000, 100000, '1 hora', 60, true, true, 15, '{"cta": "Agendar cita", "accion": "agendar un turno para este servicio", "normas": [{"icono": "hand-holding-dollar", "texto": "Desde la web podés abonar el total o solo la seña. El saldo se abona por transferencia o QR directamente a Tania.", "etiqueta": "Métodos de Pago"}, {"icono": "clock-rotate-left", "texto": "10 minutos de tolerancia. Desde el minuto 11 aplica recargo de Gs. 30.000. Cumplidos los 25 minutos de retraso, el turno queda cancelado sin excepción para no afectar a la siguiente clienta.", "etiqueta": "Puntualidad"}], "detalles": [{"icono": "clock", "texto": "1 hora.", "etiqueta": "Duración estimada"}, {"icono": "droplet", "texto": "Acudir con el rostro limpio, sin cremas ni maquillaje previo.", "etiqueta": "Requisito"}, {"icono": "house-chimney", "texto": "En Studio. A domicilio a partir de 4 personas (con viático adicional).", "etiqueta": "Logística"}, {"icono": "star", "texto": "Preparación facial, diseño de mirada, fijación duradera y pestañas en tira.", "etiqueta": "Incluye"}], "detallesTitulo": "Detalles del Servicio"}'::jsonb)
on conflict (id) do nothing;

insert into public.servicios (id, categoria, nombre, descripcion, precio_texto, precio_reserva_texto, precio_gs, sena_gs, duracion_texto, duracion_min, usa_turno, activo, orden, extra)
values ('maquillaje-alta-gama-blindado', 'maquillaje', 'Maquillaje Alta Gama Blindado', 'Maquillaje alta gama con acabado blindado: larga duración y resistencia al sudor y a las lágrimas, pensado para eventos largos.', 'Gs. 380.000', null, 380000, 100000, '1.5 horas aprox.', 90, true, true, 25, '{"cta": "Agendar cita", "accion": "agendar un turno para este servicio", "normas": [{"icono": "hand-holding-dollar", "texto": "Desde la web podés abonar el total o solo la seña. El saldo se abona por transferencia o QR directamente a Tania.", "etiqueta": "Métodos de Pago"}, {"icono": "clock-rotate-left", "texto": "10 minutos de tolerancia. A partir del minuto 11 aplica recargo de Gs. 30.000. Cancelación automática a los 25 minutos de retraso.", "etiqueta": "Puntualidad"}], "detalles": [{"icono": "clock", "texto": "1.5 horas aprox.", "etiqueta": "Duración estimada"}, {"icono": "wand-magic-sparkles", "texto": "Skincare premium, visagismo avanzado, sellado impermeable \"Piel Blindada\" y pestañas en tira incluidas.", "etiqueta": "Técnica Exclusiva"}, {"icono": "droplet", "texto": "Acudir con el rostro limpio e hidratado.", "etiqueta": "Requisito"}, {"icono": "house-chimney", "texto": "En Studio. A domicilio desde 4 personas (viático extra por persona).", "etiqueta": "Logística"}], "detallesTitulo": "Detalles del Servicio"}'::jsonb)
on conflict (id) do nothing;

insert into public.fotos (servicio_id, origen, ruta, anchos, formato, ancho, alto, alt, orden, activo)
select 'maquillaje-social-blindado', f.origen, f.ruta, f.anchos, f.formato, f.ancho, f.alto, 'Maquillaje Social Blindado: trabajo de Tania Sanabria', f.orden, f.activo
from public.fotos f
where f.servicio_id = 'maquillaje-social'
  and not exists (select 1 from public.fotos x where x.servicio_id = 'maquillaje-social-blindado' and x.origen = f.origen and x.ruta = f.ruta);

insert into public.fotos (servicio_id, origen, ruta, anchos, formato, ancho, alto, alt, orden, activo)
select 'maquillaje-alta-gama-blindado', f.origen, f.ruta, f.anchos, f.formato, f.ancho, f.alto, 'Maquillaje Alta Gama Blindado: trabajo de Tania Sanabria', f.orden, f.activo
from public.fotos f
where f.servicio_id = 'maquillaje-alta-gama'
  and not exists (select 1 from public.fotos x where x.servicio_id = 'maquillaje-alta-gama-blindado' and x.origen = f.origen and x.ruta = f.ruta);

commit;

-- Verificación (debe mostrar los 4 servicios con estos precios, en este orden, y fotos > 0 en los nuevos):
select s.orden, s.id, s.nombre, s.precio_texto, s.sena_gs, s.duracion_min, s.activo,
       (select count(*) from public.fotos f where f.servicio_id = s.id and f.activo) as fotos
  from public.servicios s
 where s.id in ('maquillaje-social','maquillaje-social-blindado','maquillaje-alta-gama','maquillaje-alta-gama-blindado')
 order by s.orden;
