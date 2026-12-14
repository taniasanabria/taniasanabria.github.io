# Preguntas pendientes para Tania / Harold

No se inventó ningún dato. Donde había contradicciones se mantuvo el texto actual del sitio, y quedan listadas acá para confirmarlas. Las ya respondidas figuran como resueltas.

## Resuelto (respuestas de Tania, 17/10/2026)
- ✅ **Dirección:** "Las Residentas 460 esq. 8 de Diciembre". Aplicada en el pie, en la sección de contacto y en el JSON-LD.
- ✅ **Domingos y fuera de horario:** solo con turno previo y con costo adicional. El formulario los permite y muestra un aviso claro, la nota queda en el mensaje de WhatsApp y la regla figura en las políticas y en el pie.
- ✅ **Fotografía Beauty:** Matrícula Gs. 100.000 para inscribirse; el curso (Gs. 350.000) se abona aparte, durante el curso. Coinciden la tarjeta, el detalle, el formulario y el mensaje.
- ✅ **Pagos:** desde la web se puede elegir abonar el total o solo la seña. El saldo se paga por transferencia o QR directamente a Tania. Todavía no hay cobro en línea; los campos quedaron listos en `negocio.pago` (`opciones: ["total","seña"]`, `enLinea: false`, `proveedor: null`).

## Datos del negocio (pendientes)
1. **Efectivo y tarjetas:** las normas de 3 servicios decían "Efectivo, Transferencias, QR y Tarjetas". Siguiendo la respuesta sobre pagos, ahora dicen "total o seña desde la web; saldo por transferencia o QR". ¿Se sigue aceptando efectivo o tarjeta en el Studio? Si es así, se vuelve a agregar.
2. **Monto del costo adicional** de domingos y horarios especiales: ¿hay un monto fijo o un porcentaje para publicar? Hoy dice "a confirmar por Tania".
3. **Rango fuera de horario:** el formulario ofrece turnos de 06:00 a 22:00 (los que caen fuera del horario habitual se marcan con costo adicional). ¿Es un rango razonable?
4. **Eventos (Glitter Bar / Neon Party):** ¿el costo adicional también aplica a eventos de noche o en domingo? Hoy los eventos ofrecen de 08:00 a 23:00 sin aviso por horario; solo el domingo muestra el aviso.
5. **Tolerancia de puntualidad:** el servicio Aerógrafo tiene una tolerancia distinta a la de los demás servicios. ¿Es intencional?
6. **Datos de pago:** ¿qué banco, alias o QR se va a usar? Hay que cargarlos en el panel (Ajustes → Datos para el pago) para que salgan en el mensaje de aprobación.

## Agenda y reservas (fase 2, valores supuestos, se cambian desde el panel)
- **Duración de cada servicio en la agenda:** se tomó el número más alto del texto de duración (por ejemplo, "2 a 2,5 horas" = 150 min). Cejas, trenzas y tocados no tenían duración y quedaron en 60 min. Revisar en Servicios → "Minutos que ocupa en la agenda".
- **Turnos:** cada 30 minutos, con al menos 2 horas de anticipación y hasta 60 días adelante. Se cambia en Ajustes.
- **Horario semanal:** se cargó a partir del horario publicado en el sitio. Revisar en Horarios.
- **Eventos y Academia:** no ocupan agenda. Se piden con fecha preferida y Tania confirma. Los pedidos para domingo se marcan con costo adicional.
- **Solicitudes pendientes:** bloquean su horario hasta que se aprueben o se rechacen. No vencen solas.
- **Anti-spam:** máximo 3 solicitudes pendientes por teléfono en 24 horas, y 30 solicitudes web cada 10 minutos en total.
- **Zona horaria:** UTC-3 fija (`Etc/GMT+3`), porque Paraguay ya no cambia la hora desde octubre de 2024.
- **Fotos faltantes (punto 9):** se pueden subir directamente desde el panel (pestaña Fotos), sin compilar.

## Avisos de reservas nuevas (17/10/2026)
- ✅ **Con el panel abierto o en segundo plano:** sonido, vibración, mensaje en pantalla, notificación del sistema, número de pendientes en la pestaña (`(2) Panel de Tania`), en la solapa Citas y en el ícono de la app (Android/Chrome).
- ✅ **Panel instalable** como app (`admin/manifest.webmanifest` + `admin/sw.js`). En Ajustes, la tarjeta "Avisos de reservas nuevas" muestra el estado y tiene **Activar avisos** y **Probar aviso**.
- ✅ **Con el panel cerrado (push):** instalado en Supabase. La Edge Function `avisar-reserva` está publicada (Verify JWT desactivado), las claves VAPID están cargadas como secretos y el trigger con `pg_net` está activo.
- Tania tiene que abrir el panel y tocar **Activar avisos** una vez en cada celular. Los que ya lo activaron se suscriben solos al volver a abrir el panel.
- **iPhone:** las notificaciones web solo funcionan con iOS 16.4 o superior y con el panel agregado a la pantalla de inicio.
- No cambiar las claves VAPID: si se cambian, hay que volver a tocar "Activar avisos" en cada celular.
- Alternativas descartadas por ahora: email con Resend (requiere crear una cuenta) y bot de Telegram (requiere que Tania cree el bot). Se pueden sumar más adelante sobre el mismo trigger.

## Asistente del sitio (chat para clientas, 17/10/2026)
- ✅ **Sin botones de WhatsApp en el sitio (pedido de Harold, 17/10/2026):** se quitaron el botón flotante, el de la barra inferior, el enlace del teléfono en el pie y el de la página 404. En su lugar: **Preguntá** (barra del celular), **Escribinos en el chat** (pie) y **Preguntá en el chat** (404, abre `/#chat`). WhatsApp queda solo dentro del chat ("Hablar con Tania", cuando no sabe responder), después de enviar una reserva o inscripción (comprobante / coordinar), en el aula de alumnas ("¿No tenés código?") y en el panel. El teléfono sigue en los datos estructurados (JSON-LD).
- ✅ Botón "¿Dudas? Preguntame" (escritorio) y botón **Preguntá** en la barra inferior (celular). Se descarga recién al tocarlo, así que no afecta la velocidad de la página. No aparece en `/admin/`.
- Responde **solo con los datos del sitio**: los servicios, precios y señas que Tania edita en el panel, más los horarios, la dirección, las políticas y los cursos (`data/catalogo.json`). Si no sabe algo, lo dice y ofrece **Hablar con Tania** por WhatsApp, con la pregunta ya escrita.
- Lleva al formulario de reserva con el servicio ya elegido.
- Pruebas: `node tools/probar-chat.mjs` corre más de 40 preguntas de ejemplo y verifica que ningún precio de las respuestas falte en el catálogo.
- **Para decidir:**
  - Una IA conversacional (opcional, `sitio.json → chat.backend`). El sitio ya está preparado para conectarla, pero necesita un proveedor de IA (con cuenta y, en general, con costo). Hoy está apagada, con costo cero.
  - Si conviene registrar las preguntas que el asistente no supo responder, para ir mejorándolo. Hoy no se guarda nada.
- Cuando Tania agregue servicios nuevos, el asistente los encuentra por el nombre. Para sinónimos extra (por ejemplo "boda" → Novias), editar `SINONIMOS` en `js/chat-motor.js`.

## Cursos online (17/10/2026)
- ✅ Ficha de cada curso (modalidad, matrícula para inscribirse, precio del curso aparte, programa, flyer), **Inscribirme online**, pantalla de pago (transferencia / QR + referencia + WhatsApp del comprobante), pestaña **Cursos** en el panel (cobros, acceso, clases con videos/PDF/fotos) y **aula de alumnas** en `/alumnas/`.
- ✅ **Supabase instalado (17/10/2026):** `cursos.sql`, hook *Before User Created*, registros con "Confirm email" apagado, `avisar-reserva` redesplegada; un registro cualquiera se rechaza (403).
- **Falta (una vez):** correr `supabase/cursos-matricula.sql` en el SQL Editor (ver `supabase/PASOS.md`). Hasta entonces el servidor sigue cobrando curso + matrícula al inscribirse.
- ✅ **Decisiones de Harold (17/10/2026):**
  - **Para inscribirse se paga solo la matrícula.** El curso se abona aparte, durante el curso, directo a Tania (transferencia o QR). La ficha, el formulario, la pantalla de pago, el asistente y el panel lo dicen así. En el panel, **💰 Matrícula pagada** da acceso a las clases.
  - **Curso sin matrícula** (hoy, la Masterclass VIP): la inscripción se registra sin pago, sin datos bancarios ni QR, y Tania la confirma (**✓ Confirmar inscripción** en el panel → acceso + WhatsApp con el código).
  - **Datos de pago y QR:** solo en la pantalla que aparece después de confirmar la inscripción, y solo si hay matrícula. Nunca en las páginas públicas.
  - **Acceso con código por WhatsApp** (gratis, sin correo).
  - **Tania carga los cursos** desde el panel (Cursos → Mis cursos): nombre, flyer, descripción, matrícula, precio, modalidad, opciones y contenido.
- **Revisar precio de Automaquillaje:** dice "Gs. 600.000" y su texto aclara que *incluye* la matrícula. Como ahora la matrícula se paga aparte, la web muestra "matrícula Gs. 100.000 + curso Gs. 600.000". Si el curso en sí cuesta Gs. 500.000, corregirlo en el panel (no se cambió ningún dato).
- **Tania:** cargar en Ajustes los datos de pago y (opcional) la imagen del QR; subir el flyer de cada curso; cargar las clases.
- **Para decidir:**
  - Videos en YouTube "No listado"/Drive: quien tenga el enlace puede verlo. Para videos más protegidos haría falta un servicio pago (Vimeo, Bunny Stream).
  - **Pago con tarjeta:** cuando esté el RUC y uPay o Bancard, se enchufa sin tocar el resto (ver PASOS.md).
  - Cupos por curso y fechas de inicio: hoy no hay límite de inscriptas.

## Certificados
7. Las dos imágenes de "certificados" del sitio viejo eran **la misma plantilla vacía, repetida**. Se ocultaron. Hacen falta fotos o escaneos de los certificados reales (`data/catalogo.json` → `certificados`).

## Fotos
8. Los cursos de la Academia reutilizan fotos de Maquillaje Social. ¿Hay fotos propias de las clases?
9. Faltan las siguientes fotos. En el sitio viejo daban error 404, y ahora se muestra un marcador elegante o se oculta el álbum:
- **Maquillaje HD con Aerógrafo** (`maquillaje-aerografo`): aerografo, aerografo-2, aerografo-3, aerografo-4, aerografo-5, aerografo-6
- **Maquillaje para Novias** (`maquillaje-novias`): novias, novias-1, novias-2, novias-3, novias-4, novias-5
- **Quinceañeras & Debutantes** (`maquillaje-quinceaneras`): quince-1, quince-2, quince-3, quince-4, mirada, tocado-2
- **Maquillaje Artístico FX & Halloween** (`maquillaje-artistico-fx`): fx-1, fx-2, fx-3, fx-4, neon-2, neon-3
- **Maquillaje de Delineados** (`maquillaje-delineados`): delineado-1, delineado-2, delineado-3, delineado-4, mirada, cejas-3
- **Diseño y Perfilado de Cejas** (`cejas`): cejas, cejas-2, cejas-3, mirada, delineado-1, delineado-2
- **Trenzas Kanekalon (Diseño Exclusivo)** (`trenzas`): trenzas-1
- **Tocados y Accesorios Nupciales** (`tocados`): tocado, tocado-2, tocado-3
- **Estación Glitter Bar Premium** (`glitter-bar`): glitter, glitter-2, glitter-3, neon, neon-2, caritas
- **Experiencia Neon Party** (`neon-party`): neon, neon-2, neon-3, glitter, glitter-2, fx-1
- **Combo: Glitter Bar + Neon Party** (`combo-glitter-neon`): glitter, glitter-2, glitter-3, neon, neon-2, neon-3
- **Art Makeup & Caritas Pintadas (Infantil)** (`caritas-pintadas`): caritas, caritas-2, caritas-3, glitter, glitter-2, neon
- **Automaquillaje Premium** (`curso-automaquillaje`): curso-auto-1, curso-auto-2, academia
- **Maquillador Inicial** (`curso-maquillador-inicial`): curso-inicial-1, curso-inicial-2, academia
- **Maquillador Avanzado** (`curso-maquillador-avanzado`): curso-avanzado-1, curso-avanzado-2, academia, aerografo, aerografo-2
- **Maquillaje Artístico** (`curso-maquillaje-artistico`): curso-artistico-1, curso-artistico-2, neon, glitter, fx-1, fx-2
- **Fotografía Beauty** (`curso-fotografia-beauty`): curso-foto-1, curso-foto-2, academia
- Álbum **Novias & Quinceañeras** (`novias`): 10 fotos (novias, novias-1, novias-2, novias-3, novias-4, novias-5, quince-1, quince-2, quince-3, quince-4)
- Álbum **Neón & Glitter Bar** (`neon`): 9 fotos (neon, neon-2, neon-3, glitter, glitter-2, glitter-3, caritas, caritas-2, caritas-3)
- Álbum **Nuestra Academia** (`academia`): 11 fotos (academia, curso-auto-1, curso-auto-2, curso-inicial-1, curso-inicial-2, curso-avanzado-1, curso-avanzado-2, curso-artistico-1, curso-artistico-2, curso-foto-1, curso-foto-2)
- Álbum **Artístico FX & Halloween** (`fx`): 4 fotos (fx-1, fx-2, fx-3, fx-4)
- Álbum **Delineados** (`delineados`): 5 fotos (delineado-1, delineado-2, delineado-3, delineado-4, mirada)
- Álbum **Cejas & Hair** (`cejas-hair`): 7 fotos (cejas, cejas-2, cejas-3, trenzas-1, tocado, tocado-2, tocado-3)
- Álbum **Aerógrafo HD** (`aerografo`): 6 fotos (aerografo, aerografo-2, aerografo-3, aerografo-4, aerografo-5, aerografo-6)

## Publicación
10. **Repositorio.** Definido: cuenta nueva `taniasanabria`, repo `taniasanabria.github.io`, URL `https://taniasanabria.github.io/`. Falta crear la cuenta y el repo. Si se usa otro nombre, hay que cambiar `url` en `data/sitio.json` y volver a compilar.
11. **Dominio propio.** ¿Se va a usar uno (por ejemplo, taniasanabria.com.py)? Si es así, hay que agregar el archivo `CNAME` y actualizar `url`.

## Borradores, suspensión, cuotas y cursos nuevos (13/11/2026)
- ✅ **Aviso solo con comprobante:** una inscripción con matrícula o un turno con seña nace como *borrador* ("pendiente de pago"). Tania NO recibe aviso (push, agenda ni calendario) hasta que la persona sube el comprobante o toca "Enviar por WhatsApp". Los borradores no se ven en el panel ni en la app: aparecen en Citas → "Incompletas · sin comprobante" (plegada, sin alerta). Un turno borrador retiene el horario 3 h; una inscripción retiene el cupo 48 h; a las 48 h se borran (limpieza al paso, no hay pg_cron). Sin matrícula/seña todo sigue igual que antes.
- ✅ **Suspensión:** botón "Suspender" / "Reanudar" en el panel (Cursos → Inscripciones, filtro "Suspendidas") y en la app 1.11.0. Congela cuotas y semanas del aula; al reanudar se corren por los días pausados. El aula muestra "Tu cursada está en pausa".
- ✅ **Cuotas en el aula:** pestaña "Mis cuotas" (solo lectura; matrícula + cuotas con estado y vencimiento; enlace para enviar el comprobante cuando corresponde).
- ✅ **Cursos nuevos:** Cursos → "Nuevo curso" (nombre, descripción, flyer, matrícula, precio, duración, meses de cursado, cupo, días y horarios). Aparecen solos en la web, en la inscripción, en el aula y en la app de agenda.
- ✅ **Alumna eliminada:** al cancelar o borrar una inscripción se limpian sus pedidos de examen, entregas, cuestionarios, pagos y certificados de ese curso. SQL: `supabase/migracion-pausa-borradores-2026-11-13.sql`.
- ⚠️ La función `avisar-reserva` no se redeployó: para que el aviso salga al completar, la reserva se "renueva" (`creado = now()`) en ese momento.

## Pago en efectivo al iniciar el curso (13/11/2026)
- ✅ En el paso de pago de la inscripción a un curso con matrícula se elige **Transferencia o QR** (comprobante) o **Pago en efectivo al iniciar el curso**. Con efectivo la inscripción se completa sin comprobante, Tania recibe el aviso ("Ref. … · pagará en efectivo al inicio del curso") y queda marcada `pago_metodo = efectivo`.
- ✅ Panel: distintivo "💵 Efectivo al inicio" y botón "Marcar cobrado en efectivo" (registra la matrícula como pagada con método efectivo y da acceso). Aula: distintivo en la sala y en "Mis cuotas", más la nota "Si pagás en efectivo, entregáselo a Tania y ella lo marca como pagado". App de agenda 1.11.1: distintivo y mensaje de aprobación sin datos bancarios.
- SQL: `supabase/migracion-efectivo-2026-11-13.sql` (nueva función `inscripcion_pago_efectivo`). Los turnos de servicios no cambian.

## 2026-11-16 · Materiales (ver/editar) y cuenta de prueba
- Causa de "no puedo abrir los PDF": en Materiales de los cursos (panel de la profesora) las tarjetas de clase no tenían ninguna acción de abrir (solo Ocultar y ✕); los archivos y permisos estaban bien (64/64 PDF en el bucket privado `cursos`, la profesora puede firmar URL por `es_admin()`).
- Ahora: botón **Ver** (o tocar la tarjeta/icono) abre el PDF en un visor propio (pdf.js en `aula/vendor/`, URL firmada) que anda igual en Android/iPhone/compu; la alumna usa el mismo visor.
- **Editar**: título, mes, semana, nivel, módulo, descripción, enlace y reemplazo del PDF. El PDF anterior queda en el bucket como versión previa (columna `lecciones.versiones_previas`) y se puede ver/restaurar. No se pudo hacer "Editar contenido" (regenerar el PDF) porque los HTML fuente de los PDF del 2/11 ya no existen; solo quedan los PDF terminados.
- Cuenta de prueba "Alumna Prueba" (`es_prueba=true` en `alumnos` e `inscripciones`): una inscripción pagada por curso/nivel con `meses_habilitados` = último mes cargado y `acceso_desde` 2020 (semanas abiertas). Oculta de agenda/panel/pagos/seguimiento (política `inscripciones_admin` + `admin_alumnas`/`admin_aula_seguimiento`/`admin_pagos_aula`). No crea reservas, así que no avisa a Tania. Credenciales solo en el archivo de respaldo del servidor.

## 2026-11-16 · Avisos del aula, autoevaluación en la entrega, imprimir PDF
- Avisos a Tania: tabla `avisos_tania` + triggers (`aviso_entrega`, `aviso_examen`, `aviso_pago_aula`) + Edge Function `avisar-aula` (push web a los mismos celulares de `push_suscripciones`, una sola vez por aviso). La agenda 1.12.0 lee `avisos_tania` y muestra la notificación (toca → abre el aula en la pestaña correspondiente). Las cuentas de prueba avisan igual, marcadas "(prueba)".
- Autoevaluación: `lecciones.autoevaluacion` (4 preguntas por clase extraídas de los PDF), `entregas.autoevaluacion` (respuestas Sí / A veces / No, obligatorias, sin nota). Tania las ve en Corregir y puede editar las preguntas en Materiales → Editar.
- Visor de PDF: botón 🖨 Imprimir (dibuja las páginas como imágenes y llama a window.print(); no depende del visor del navegador).

## Servicios con PDF, Novia Golden / Plata y QR de pago (05/12/2026)
- ✅ "Maquillaje para Novias" (Gs. 1.200.000) pasó a **Novia Golden**; se creó **Novia Plata** (Gs. 800.000). La reserva del día (seña) de ambas es Gs. 200.000.
- ⏳ **Falta correr** `supabase/migracion-servicios-pdf-qr-2026-12-05.sql` en el SQL Editor de Supabase (crea el bucket público `servicios-pdf` y las funciones `qr_pago_reserva`, `qr_pago_inscripcion` y `aula_qr_pago`). Hasta entonces: la subida de PDF avisa que falta activar el almacenamiento, y el QR solo se ve en la inscripción a cursos (ya funcionaba).
- ⏳ **Faltan los PDF reales** de Novia Golden y Novia Plata: con ellos se completan los detalles de ambos servicios (`tools/extraer-pdf-servicio.py`) y se suben desde /admin/ → Servicios → ⬆️ Subir PDF. Novia Plata tiene por ahora solo nombre, precio y reserva; duración 150 min en la agenda es un valor supuesto (igual que Golden).
- ⏳ La agenda (`/agenda/`, app tania-agenda) todavía usa su catálogo fijo: para que vea los servicios nuevos en vivo, cargar `js/catalogo-vivo.js` (ver el encabezado del archivo).

## Perfeccionamiento y Actualización (cursos de un día, 13/12/2026)
- Está implementado (sitio, panel, agenda, certificado y asistente) pero **no hay ningún curso cargado**: no se inventó ningún nombre, precio ni fecha. Mientras tanto, la web muestra "Próximamente nuevas fechas".
- Para publicar uno: Panel → Cursos → "＋ Nuevo curso de un día" (también desde la agenda: ☰ Menú → Cursos).
- Falta aplicar en Supabase `supabase/migracion-perfeccionamiento-2026-12-13.sql` (validación del curso, bloqueo de horarios, asistencia y certificado).
- A confirmar con Harold/Tania: nombres, fechas, precios, si se paga seña (reserva del cupo) o el total al reservar, cupos, modalidad/lugar y el texto del certificado (hoy: "participó y completó el curso…", firma "Tania Sanabria · Instructora").

### Cursos de un día "a coordinar" con opciones (13/12/2026)
- Primer curso real: **Perfeccionamiento de un día: Maquillaje Social Alta Gama Piel Blindada** — *Solo demostración* Gs. 500.000 (3 h, modelo incluida) y *Demostración + Práctica* Gs. 850.000 (5 h, materiales y modelo incluidos). Seña Gs. 100.000 en ambas. Fecha a coordinar.
- Falta aplicar en Supabase `supabase/migracion-perfeccionamiento-a-coordinar-2026-12-13.sql` (crea el curso, duración por opción, recargo, asistencia/certificado de reservas). Copia en `/workspace/sql-tania/migracion-perfeccionamiento-a-coordinar-2026-12-13.txt`.
- Cómo funciona: la alumna elige opción + día + hora en el calendario de reservas (mismos horarios libres, tachados, domingo/feriado/fuera de horario con recargo Gs. 50.000). Queda como reserva con seña y comprobante; pendiente/aprobada ocupa el horario en la agenda. Tania aprueba/rechaza como cualquier turno.
- Tania puede crear/editar estos cursos (opciones, precio, duración, qué incluye, seña, fecha fija o a coordinar) en Panel → Cursos (o ☰ Menú de la agenda → Cursos), y agendar a mano una alumna desde la agenda (Nuevo turno → categoría "Perfeccionamiento") o desde Reservas del panel.
- Duraciones elegidas (editables en el panel): 3 h solo demostración, 5 h demostración + práctica.
- Los cursos de fecha fija con cupos siguen igual (inscripción). Si el celular tiene la app de la agenda instalada, las reservas de estos cursos se ven igual que cualquier turno; el APK no necesita recompilarse.
- Falta aplicar en Supabase `supabase/migracion-reagendar-clase-2026-12-14.sql` (tabla clases_recuperacion con RLS solo para Tania, horarios ocupados y aula). Copia en `/workspace/sql-tania/migracion-reagendar-clase-2026-12-14.txt`. Sin ella la agenda muestra "Falta activar esta función" al tocar Reagendar.
