-- 2026-12-06 - Tope por telefono: de 3 a 10 solicitudes 'pendiente' en 24 h (crear_reserva y crear_inscripcion).
-- Todo en ASCII (se puede pegar sin problemas de codificacion). Idempotente: se puede ejecutar mas de una vez.
--
-- Que hace (reescribe la definicion VIVA con pg_get_functiondef + regexp_replace; si no encuentra el patron, no cambia nada):
--   1) crear_reserva / crear_inscripcion: el tope por telefono en 24 h pasa de 3 a 10, y cuenta solo las solicitudes
--      'pendiente' (los borradores no cuentan). Funciona tanto si el texto todavia dice estado in ('pendiente','borrador')
--      como si ya dice estado = 'pendiente' (migracion-limite-borradores-2026-12-06.sql). Si el tope ya es 10 o mas, no lo toca.
--   2) _limite_alta_web (tope por IP): de 6 a 20 altas web por hora y por tabla. Una IP compartida (wifi de un salon,
--      datos moviles de la operadora) no debe bloquear a varias personas distintas. Si ya es 20 o mas, no lo toca.
--   3) NO toca el tope global de 30 solicitudes por 10 minutos (sigue igual).
-- Los borradores siguen venciendo a las 48 h. Pegar completo en el SQL Editor de Supabase y ejecutar.
do $mig$
declare f record; def text; nuevo text; n_tel int := 0; n_ip int := 0;
begin
  for f in select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
           where ns.nspname = 'public' and p.proname in ('crear_reserva', 'crear_inscripcion') loop
    def := pg_get_functiondef(f.oid);
    nuevo := regexp_replace(def,
      '(origen\s*=\s*''web''\s+and\s+)(\w+)(\.estado\s+)(in\s*\(\s*''pendiente''\s*,\s*''borrador''\s*\)|=\s*''pendiente'')(\s+and\s+\2\.creado\s*>\s*now\(\)\s*-\s*interval\s*''1 day''[^>]*\)\s*>=\s*)([1-9])(?![0-9])',
      '\1\2\3= ''pendiente''\5' || '10', 'g');
    if nuevo <> def then execute nuevo; n_tel := n_tel + 1; end if;
  end loop;
  for f in select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
           where ns.nspname = 'public' and p.proname = '_limite_alta_web' loop
    def := pg_get_functiondef(f.oid);
    nuevo := regexp_replace(def, '(_limite_ip\s*\(\s*tg_table_name\s*,\s*)([1-9]|1[0-9])(\s*,\s*interval)', '\120\3', 'g');
    if nuevo <> def then execute nuevo; n_ip := n_ip + 1; end if;
  end loop;
  raise notice 'Funciones con tope por telefono actualizado (esperado 2 la primera vez, 0 si ya estaba): %', n_tel;
  raise notice 'Funciones con tope por IP actualizado (esperado 1 la primera vez, 0 si ya estaba): %', n_ip;
  if n_tel = 0 and n_ip = 0 then raise notice 'Nada que cambiar: ya estaba aplicado o el texto de las funciones es distinto.'; end if;
end $mig$;
notify pgrst, 'reload schema';
