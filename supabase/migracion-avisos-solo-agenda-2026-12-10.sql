-- Migración 2026-12-10 · Los avisos de reservas llegan SOLO a la agenda (app tania-agenda), ya no al panel /admin/.
-- Es idempotente. Se ejecuta en Supabase → SQL Editor.
--
-- Qué hace:
--  1) Quita los disparadores que le pedían a la Edge Function "avisar-reserva" mandar un push web al panel
--     cuando entra una reserva (borrador → pendiente o alta directa). La agenda NO usa esto: se entera sola
--     (tiempo real + revisión en segundo plano cada ~15 min de la app) leyendo la tabla reservas.
--  2) Borra las suscripciones push del panel (push_suscripciones). Así no queda ningún celular recibiendo avisos
--     del panel aunque no vuelva a abrirlo (también corta los avisos del aula al panel: esos le llegan a la
--     agenda por la tabla avisos_tania, que no cambia).
--  3) Impide que un panel viejo (con el JavaScript anterior en caché) se vuelva a suscribir.
-- NO toca: reservas, comprobantes, avisos_tania, ni los avisos propios de las alumnas del aula.

drop trigger if exists avisar_reserva on public.reservas;
drop trigger if exists avisar_reserva_completa on public.reservas;

delete from public.push_suscripciones;

revoke insert, update on public.push_suscripciones from authenticated;
-- (delete y select quedan, para que un panel viejo pueda darse de baja)

select 'Avisos solo en la agenda' as resultado,
       (select count(*) from public.push_suscripciones) as suscripciones_restantes,
       (select count(*) from pg_trigger where tgname in ('avisar_reserva','avisar_reserva_completa') and not tgisinternal) as disparadores_restantes;
