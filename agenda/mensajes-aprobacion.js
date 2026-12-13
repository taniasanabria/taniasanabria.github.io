/* Mensaje de WhatsApp al aprobar una reserva ('r') o inscripción ('i'), según el estado del pago.
   Compartido por el panel (/admin/) y la app tania-agenda (copia idéntica en src/assets/).
   o: {tipo, nombre, servicio|curso, fecha, hora, monto, pago ('la seña'|'el total'|'la matrícula'),
       comprobante_estado ('enviado'|'verificado'|null), comprobante_ruta, plantilla, datos_pago,
       perf: {fecha, hora} (curso de un día: Perfeccionamiento y Actualización), mapa, direccion}
   (a) comprobante recibido sin verificar → se agradece, SIN datos bancarios
   (b) pago verificado → se confirma el pago, SIN datos bancarios
   (c) sin comprobante → datos de transferencia (plantilla de Ajustes para turnos).
   (d) o.efectivo (inscripción que paga en efectivo al iniciar el curso) → se confirma el lugar, SIN datos bancarios. */
(function (g) {
  function estadoPago(o) {
    if (o.comprobante_estado === 'verificado') return 'verificado';
    if (o.comprobante_ruta || o.comprobante_estado === 'enviado') return 'recibido';
    return 'sin';
  }
  // Extras para turnos: horarios libres del día (si la hora quedó "a coordinar") y enlace de la ubicación.
  function extrasTurno(o) {
    if (o.tipo === 'i') {
      // Curso de un día (Perfeccionamiento y Actualización): ubicación y certificado en la confirmación (nunca saldo ni deuda).
      if (!o.perf) return '';
      return `${o.mapa ? `\n\n📍 *Ubicación del estudio:* ${o.direccion ? o.direccion + '\n' : ''}${o.mapa}` : ''}\n\n🎓 Al finalizar el curso recibís tu certificado.`;
    }
    let t = '';
    const L = Array.isArray(o.horariosLibres) ? o.horariosLibres : null;
    if (L && /coordinar/i.test(String(o.hora || ''))) {
      if (L.length) {
        const conExtra = L.some((h) => h.extra);
        t += `\n\n🕒 *Horarios disponibles ese día:*\n${L.map((h) => `• ${h.hora} hs${h.extra ? ' (+ ' + (o.recargo || 'recargo') + ')' : ''}`).join('\n')}`
          + `${conExtra ? `\n_Los horarios marcados tienen un costo adicional de ${o.recargo || 'recargo'} (domingo, feriado o fuera del horario habitual)._` : ''}`
          + '\n\nRespondeme con el horario que prefieras y te lo confirmo.';
      } else t += '\n\nEse día ya no me quedan horarios libres. ¿Te queda bien otro día? Decime cuál y te paso los horarios disponibles.';
    }
    if (o.mapa) t += `\n\n📍 *Ubicación del estudio:* ${o.direccion ? o.direccion + '\n' : ''}${o.mapa}`;
    return t;
  }
  function mensajeAprobacion(o) { return mensajeBase(o) + extrasTurno(o) + (o.cert && o.tipo === 'r' ? '\n\n🎓 Al finalizar el curso recibís tu certificado.' : ''); }
  function mensajeBase(o) {
    const n = String(o.nombre || '').trim().split(/\s+/)[0] || '';
    const monto = o.monto || 'a coordinar';
    const pago = o.pago || (o.perf ? 'la reserva del cupo' : o.tipo === 'i' ? 'la matrícula' : 'la seña');
    const cuando = o.perf ? [o.perf.fecha, o.perf.hora].filter(Boolean).join(', ') : '';
    const ep = estadoPago(o);
    if (o.perf && o.efectivo && ep === 'sin') {
      return `¡Hola ${n}! ✨ Soy Tania Sanabria. Tu cupo en el curso *${o.curso || ''}*${cuando ? ` (${cuando})` : ''} está confirmado ✅.\n\nQuedamos en que abonás ${pago} de *${monto}* *en efectivo el día del curso*. ¡Te espero! 💛`;
    }
    if (o.efectivo && ep === 'sin') {
      return `¡Hola ${n}! ✨ Soy Tania Sanabria, de la Academia. Tu inscripción al curso *${o.curso || ''}*${o.horario ? ` (${o.horario})` : ''} está aprobada ✅.\n\nQuedamos en que abonás ${pago} de *${monto}* *en efectivo el día que empieza el curso*. ¡Te espero! 💛`;
    }
    const cab = o.perf
      ? `¡Hola ${n}! ✨ Soy Tania Sanabria. Tu cupo en el curso *${o.curso || ''}*${cuando ? ` (${cuando})` : ''} está aprobado ✅.`
      : o.tipo === 'i'
      ? `¡Hola ${n}! ✨ Soy Tania Sanabria, de la Academia. Tu inscripción al curso *${o.curso || ''}*${o.horario ? ` (${o.horario})` : ''} está aprobada ✅.`
      : `¡Hola ${n}! 💄 Soy Tania Sanabria. Tu turno de *${o.servicio || ''}* para el *${o.fecha || 'a coordinar'}*${/coordinar/i.test(String(o.hora || 'a coordinar')) ? ' (horario a coordinar)' : ` a las *${o.hora}*`} está aprobado ✅.`;
    if (ep === 'recibido') return `${cab}\n\nYa recibimos tu comprobante de ${pago} de *${monto}*, ¡gracias! 🧾`;
    if (ep === 'verificado') return `${cab}\n\nTu pago de ${pago} de *${monto}* ya está confirmado ✅. ¡Gracias!`;
    const datos = o.datos_pago || '(te paso los datos de pago por aquí)';
    if (o.tipo !== 'i' && o.plantilla) {
      const v = { nombre: n, servicio: o.servicio || '', fecha: o.fecha || 'a coordinar', hora: o.hora || 'a coordinar', monto, pago, datos_pago: datos, sena: o.sena || monto, precio: o.precio || monto };
      return String(o.plantilla).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
    }
    return `${cab}\n\nPara confirmar${o.tipo === 'i' ? (o.perf ? ' tu cupo' : ' tu lugar') : 'lo'}, aboná ${pago} de *${monto}* a:\n${datos}\n\nEnviame el comprobante por aquí. ¡Gracias!`;
  }
  mensajeAprobacion.estadoPago = estadoPago;
  if (typeof module !== 'undefined' && module.exports) module.exports = mensajeAprobacion; else g.mensajeAprobacion = mensajeAprobacion;
})(typeof window !== 'undefined' ? window : this);
