-- 2026-12-12 · Textos de los maquillajes (pedido de Harold/Tania). Idempotente: se puede ejecutar más de una vez.
--  * maquillaje-social (Gs. 200.000): nuevo resumen y "Incluye".
--  * maquillaje-alta-gama (Gs. 250.000): semi blindado; se quita la mención "Piel Blindada".
--  * maquillaje-social-blindado (Gs. 350.000): pasa a llamarse "Maquillaje Profesional Alta Gama Alta Resistencia" (la piel blindada).
--    Solo actualiza los textos si la fila existe; NO cambia 'activo' (hoy no se ve en la web: está inactiva o fue borrada).
--  * maquillaje-alta-gama-blindado (Gs. 380.000): NO se toca. Precios: NO se tocan.
begin;
update public.servicios set nombre = 'Maquillaje Social', descripcion = 'Maquillaje con productos de gama media: incluye pestañas postizas, limpieza facial, preparación de piel, sombreado suave a leve intensidad y perfilado de cejas.',
  extra = jsonb_set(coalesce(extra, '{}'::jsonb), '{detalles}', '[{"icono": "clock", "etiqueta": "Duración estimada", "texto": "1 hora."}, {"icono": "droplet", "etiqueta": "Requisito", "texto": "Acudir con el rostro limpio, sin cremas ni maquillaje previo."}, {"icono": "house-chimney", "etiqueta": "Logística", "texto": "En Studio. A domicilio a partir de 4 personas (con viático adicional)."}, {"icono": "star", "etiqueta": "Incluye", "texto": "Productos de gama media · Pestañas postizas · Limpieza facial · Preparación de piel · Sombreado suave a leve intensidad · Perfilado de cejas."}]'::jsonb)
where id = 'maquillaje-social';
update public.servicios set nombre = 'Maquillaje Social Alta Gama', descripcion = 'Maquillaje semi blindado con productos de gama media a alta calidad, sombreado a elección y fijador de alta resistencia.',
  extra = jsonb_set(coalesce(extra, '{}'::jsonb), '{detalles}', '[{"icono": "clock", "etiqueta": "Duración estimada", "texto": "1.5 horas aprox."}, {"icono": "wand-magic-sparkles", "etiqueta": "Incluye", "texto": "Productos de gama media a alta calidad · Acabado semi blindado · Pestañas postizas · Limpieza facial · Preparación de piel · Perfilado de cejas · Sombreados a elección · Fijador de maquillaje de alta resistencia."}, {"icono": "droplet", "etiqueta": "Requisito", "texto": "Acudir con el rostro limpio e hidratado."}, {"icono": "house-chimney", "etiqueta": "Logística", "texto": "En Studio. A domicilio desde 4 personas (viático extra por persona)."}]'::jsonb)
where id = 'maquillaje-alta-gama';
update public.servicios set nombre = 'Maquillaje Profesional Alta Gama Alta Resistencia', descripcion = 'Piel blindada a prueba de roces y sudor, con productos renombrados (MAC, Chanel, Kiko, YSL, Dior, Estée Lauder, Charlotte Tilbury, Hoshi Makeup, Kryolan y otros) y fijador a prueba de agua.',
  extra = jsonb_set(coalesce(extra, '{}'::jsonb), '{detalles}', '[{"icono": "clock", "etiqueta": "Duración estimada", "texto": "1 hora."}, {"icono": "wand-magic-sparkles", "etiqueta": "Incluye", "texto": "Productos renombrados (MAC, Chanel, Kiko, YSL, Dior, Estée Lauder, Charlotte Tilbury, Hoshi Makeup, Kryolan y otros) · Limpieza facial · Perfilado de cejas · Sombreado a elección · Preparación blindada a prueba de roces y sudor · Fijador de maquillaje a prueba de agua."}, {"icono": "droplet", "etiqueta": "Requisito", "texto": "Acudir con el rostro limpio, sin cremas ni maquillaje previo."}, {"icono": "house-chimney", "etiqueta": "Logística", "texto": "En Studio. A domicilio a partir de 4 personas (con viático adicional)."}]'::jsonb)
where id = 'maquillaje-social-blindado';
commit;
notify pgrst, 'reload schema';
-- Verificación:
select id, nombre, precio_texto, activo, descripcion from public.servicios where id like 'maquillaje-social%' or id like 'maquillaje-alta-gama%' order by orden;
