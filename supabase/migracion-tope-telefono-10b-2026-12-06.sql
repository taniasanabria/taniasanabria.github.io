-- VERSIÓN APLICADA (2026-12-06, SQL Editor de Supabase: Success).
-- La anterior (migracion-tope-telefono-10-2026-12-06.sql) no matcheó porque las funciones reales que tienen el tope
-- son _crear_reserva y _crear_inscripcion (crear_reserva/crear_inscripcion solo las envuelven).
-- Resultado verificado: tope por teléfono = 10 solicitudes 'pendiente' en 24 h (los borradores no cuentan);
-- globales intactos (30 por 10 min); tope por IP en 20 (aplicado antes).

-- 2026-12-06 tope por telefono 3 -> 10 y borradores no cuentan, en _crear_reserva y _crear_inscripcion (idempotente)
do $mig$
declare f record; def text; nuevo text; n int := 0;
begin
  for f in select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
           where ns.nspname = 'public' and p.proname in ('_crear_reserva','_crear_inscripcion','crear_reserva','crear_inscripcion') loop
    def := pg_get_functiondef(f.oid);
    nuevo := regexp_replace(def,
      '(origen\s*=\s*''web''\s+and\s+)(\w+)(\.estado\s+)in\s*\(\s*''pendiente''\s*,\s*''borrador''\s*\)',
      '\1\2\3= ''pendiente''', 'g');
    nuevo := regexp_replace(nuevo,
      '(interval\s*''1 day''[^;]*?\)\)\s*>=\s*)[1-9](?![0-9])',
      '\110', 'g');
    if nuevo <> def then execute nuevo; n := n + 1; end if;
  end loop;
  raise notice 'Funciones actualizadas: %', n;
end $mig$;
notify pgrst, 'reload schema';
