-- 2026-12-06 - Boton "No recibi el deposito" (solicitudes con comprobante).
-- Todo en ASCII (se puede pegar sin problemas de codificacion). Idempotente.
--
-- 1) Plantilla editable en Ajustes (ajustes_privados.mensaje_deposito), mismos placeholders
--    que las demas: {nombre} {servicio} {fecha} {hora} {monto} {pago} {sena} {precio} {datos_pago}.
--    El texto por defecto esta en escapes Unicode para que no se rompa al pegar.
-- 2) El comprobante puede quedar marcado como 'no_recibido' (la solicitud SIGUE en 'pendiente':
--    el horario no se libera; Tania puede aprobar despues cuando el dinero llegue).
-- 3) RPC admin_deposito_no_recibido(p_tabla, p_id): solo admin; no cambia el estado de la solicitud.
-- Pegar completo en el SQL Editor de Supabase y ejecutar (se puede ejecutar mas de una vez).

alter table public.ajustes_privados
  add column if not exists mensaje_deposito text;

-- Default solo si la columna esta vacia (no pisa un texto que Tania ya haya guardado).
update public.ajustes_privados
   set mensaje_deposito = E'\u00A1Hola {nombre}! \U0001F484 Soy Tania Sanabria. Recib\u00ED tu solicitud de *{servicio}* para el *{fecha}* a las *{hora}* y el comprobante que enviaste, \u00A1gracias!\n\nRevis\u00E9 mi cuenta y todav\u00EDa no figura el dep\u00F3sito de *{monto}* ({pago}). \u00BFPod\u00E9s confirmar si la transferencia se complet\u00F3 o enviarme de nuevo el comprobante, con el n\u00FAmero de transacci\u00F3n si lo ten\u00E9s a mano?\n\nDatos para transferir:\n{datos_pago}\n\nCuando lo vea acreditado te confirmo tu lugar. \u00A1Cualquier consulta, escribime!'
 where id = 1 and (mensaje_deposito is null or btrim(mensaje_deposito) = '');

alter table public.ajustes_privados
  alter column mensaje_deposito set default E'\u00A1Hola {nombre}! \U0001F484 Soy Tania Sanabria. Recib\u00ED tu solicitud de *{servicio}* para el *{fecha}* a las *{hora}* y el comprobante que enviaste, \u00A1gracias!\n\nRevis\u00E9 mi cuenta y todav\u00EDa no figura el dep\u00F3sito de *{monto}* ({pago}). \u00BFPod\u00E9s confirmar si la transferencia se complet\u00F3 o enviarme de nuevo el comprobante, con el n\u00FAmero de transacci\u00F3n si lo ten\u00E9s a mano?\n\nDatos para transferir:\n{datos_pago}\n\nCuando lo vea acreditado te confirmo tu lugar. \u00A1Cualquier consulta, escribime!';

alter table public.ajustes_privados
  alter column mensaje_deposito set not null;

alter table public.reservas drop constraint if exists reservas_comprobante_estado_chk;
alter table public.reservas
  add constraint reservas_comprobante_estado_chk
  check (comprobante_estado is null or comprobante_estado in ('enviado', 'verificado', 'no_recibido'));

alter table public.inscripciones drop constraint if exists inscripciones_comprobante_estado_chk;
alter table public.inscripciones
  add constraint inscripciones_comprobante_estado_chk
  check (comprobante_estado is null or comprobante_estado in ('enviado', 'verificado', 'no_recibido'));

create or replace function public.admin_deposito_no_recibido(p_tabla text, p_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path to public, pg_temp
as $$
declare n int;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  if p_tabla = 'reservas' then
    update public.reservas
       set comprobante_estado = 'no_recibido', actualizado = now()
     where id = p_id and comprobante_ruta is not null;
  elsif p_tabla = 'inscripciones' then
    update public.inscripciones
       set comprobante_estado = 'no_recibido', actualizado = now()
     where id = p_id and comprobante_ruta is not null;
  else
    raise exception 'TABLA_INVALIDA' using errcode = '22023';
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'SIN_COMPROBANTE' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'estado', 'no_recibido');
end
$$;

revoke all on function public.admin_deposito_no_recibido(text, uuid) from public, anon;
grant execute on function public.admin_deposito_no_recibido(text, uuid) to authenticated;

notify pgrst, 'reload schema';

-- Verificacion (solo lectura). Resultado esperado:
--   col_mensaje_deposito = true
--   chk_reservas = true
--   chk_inscripciones = true
--   rpc_solo_admin = true
select
  exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'ajustes_privados' and column_name = 'mensaje_deposito'
  ) as col_mensaje_deposito,
  exists (
    select 1 from pg_constraint
     where conname = 'reservas_comprobante_estado_chk'
       and pg_get_constraintdef(oid) like '%no_recibido%'
  ) as chk_reservas,
  exists (
    select 1 from pg_constraint
     where conname = 'inscripciones_comprobante_estado_chk'
       and pg_get_constraintdef(oid) like '%no_recibido%'
  ) as chk_inscripciones,
  has_function_privilege('authenticated', 'public.admin_deposito_no_recibido(text, uuid)', 'execute')
    and not has_function_privilege('anon', 'public.admin_deposito_no_recibido(text, uuid)', 'execute')
    as rpc_solo_admin;
