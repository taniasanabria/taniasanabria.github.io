-- 2026-12-06 · Los borradores (pago sin completar) ya no cuentan para el tope de 3 solicitudes por telefono.
-- Problema: crear_reserva / crear_inscripcion contaban 'pendiente' + 'borrador' (3 por telefono en 24 h). Quien abre el
-- paso de pago 3 veces sin subir comprobante (o prueba el sitio) quedaba bloqueado y veia el aviso de WhatsApp en vez de
-- "Como pagar". Ahora el tope de 3 cuenta solo las solicitudes 'pendiente' (las que ya le llegaron a Tania).
-- Siguen vigentes: 30 solicitudes por 10 minutos en total, el tope por IP y el vencimiento de borradores a las 48 h.
-- Reescribe la definicion VIVA de las funciones (pg_get_functiondef) y falla sin cambiar nada si no encuentra el patron.
-- Pegar completo en el SQL Editor de Supabase y ejecutar (se puede ejecutar mas de una vez).
do $mig$
declare f record; def text; nuevo text; n int := 0;
begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
           where ns.nspname = 'public' and p.proname in ('crear_reserva', 'crear_inscripcion') loop
    def := pg_get_functiondef(f.oid);
    nuevo := regexp_replace(def,
      '(origen\s*=\s*''web''\s+and\s+)(\w+)(\.estado\s+)in\s*\(\s*''pendiente''\s*,\s*''borrador''\s*\)(\s+and\s+\2\.creado\s*>\s*now\(\)\s*-\s*interval\s*''1 day'')',
      '\1\2\3= ''pendiente''\4', 'g');
    if nuevo <> def then execute nuevo; n := n + 1; end if;
  end loop;
  if n = 0 then raise notice 'Nada que cambiar (ya estaba aplicado o el texto de las funciones es distinto).'; end if;
  raise notice 'Funciones actualizadas: %', n;
end $mig$;
notify pgrst, 'reload schema';
