/* =====================================================================
   Tema claro / oscuro automático · Tania Sanabria Makeup Studio
   Compartido por la web, la agenda, el aula virtual y el panel.

   Preferencia guardada en localStorage "ts_tema_modo": 'auto' | 'claro' | 'oscuro' (por defecto 'auto').
   En 'auto' la prioridad es:
     1. Sensor de luz ambiente (AmbientLightSensor, lux), con histéresis y suavizado:
        < 45 lux → oscuro · > 75 lux → claro · entre ambos se mantiene el tema actual.
        Si hay buena luz (> 75 lux) queda CLARO aunque sea de noche (sala iluminada).
     2. Sin sensor (o sin lectura): horario local 06:30–18:30 → claro; 18:30–06:30 → oscuro.
        Cerca del amanecer/anochecer (±30 min) se usa prefers-color-scheme como señal.
   La elección manual siempre manda.
   ===================================================================== */
(function () {
  'use strict';
  if (window.TSTema) return;

  var CLAVE = 'ts_tema_modo';
  var CLAVE_SENSOR = 'ts_tema_sensor';
  var LUX_OSCURO = 45, LUX_CLARO = 75;
  var SUAVIZADO_MS = 1500;
  var DIA_DESDE = 6 * 60 + 30, DIA_HASTA = 18 * 60 + 30, MARGEN_LIMITE = 30;
  var raiz = document.documentElement;

  function leerModo() {
    try { var m = localStorage.getItem(CLAVE); return (m === 'claro' || m === 'oscuro') ? m : 'auto'; } catch (e) { return 'auto'; }
  }
  function guardarModo(m) { try { localStorage.setItem(CLAVE, m); } catch (e) {} }

  var estado = {
    modo: leerModo(),
    tema: raiz.getAttribute('data-tema') === 'oscuro' ? 'oscuro' : 'claro',
    fuente: 'horario',      // 'manual' | 'sensor' | 'horario' | 'sistema'
    sensorTema: null,       // último tema decidido por el sensor
    sensorActivo: false,
    lux: null
  };

  /* ---------- Horario día / noche ---------- */
  var mqOscuro = null;
  try { mqOscuro = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null; } catch (e) {}

  function minutosDelDia(d) { return d.getHours() * 60 + d.getMinutes(); }
  function cercaDelLimite(min) {
    function dist(a, b) { var x = Math.abs(a - b); return Math.min(x, 1440 - x); }
    return dist(min, DIA_DESDE) <= MARGEN_LIMITE || dist(min, DIA_HASTA) <= MARGEN_LIMITE;
  }
  function temaPorHorario() {
    var min = minutosDelDia(new Date());
    var dia = min >= DIA_DESDE && min < DIA_HASTA;
    if (cercaDelLimite(min) && mqOscuro) {
      estado.fuenteHorario = 'sistema';
      return mqOscuro.matches ? 'oscuro' : 'claro';
    }
    estado.fuenteHorario = 'horario';
    return dia ? 'claro' : 'oscuro';
  }

  /* ---------- Aplicar ---------- */
  function aplicar(tema, fuente) {
    var cambio = estado.tema !== tema || raiz.getAttribute('data-tema') !== tema;
    estado.tema = tema;
    estado.fuente = fuente;
    raiz.setAttribute('data-tema', tema);
    raiz.style.colorScheme = tema === 'oscuro' ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      if (!meta.hasAttribute('data-tema-original')) meta.setAttribute('data-tema-original', meta.getAttribute('content') || '');
      meta.setAttribute('content', tema === 'oscuro' ? '#12100e' : meta.getAttribute('data-tema-original'));
    }
    actualizarBoton();
    if (cambio) {
      try { document.dispatchEvent(new CustomEvent('ts-tema', { detail: { tema: tema, modo: estado.modo, fuente: fuente } })); } catch (e) {}
    }
  }

  function recalcular() {
    if (estado.modo === 'claro' || estado.modo === 'oscuro') { aplicar(estado.modo, 'manual'); return; }
    if (estado.sensorTema) { aplicar(estado.sensorTema, 'sensor'); return; }
    var t = temaPorHorario();
    aplicar(t, estado.fuenteHorario || 'horario');
  }

  /* ---------- Sensor de luz ambiente ---------- */
  var sensor = null, muestras = [], pendienteDesde = 0, pendienteTema = null, temporizador = null;

  function decidirPorLux(lux, actual) {
    if (lux < LUX_OSCURO) return 'oscuro';
    if (lux > LUX_CLARO) return 'claro';
    return actual; // zona de histéresis: se mantiene
  }

  function promedioReciente(ahora) {
    var suma = 0, peso = 0;
    muestras = muestras.filter(function (m) { return ahora - m.t <= SUAVIZADO_MS * 2; });
    muestras.forEach(function (m) {
      var w = Math.max(0.05, 1 - (ahora - m.t) / (SUAVIZADO_MS * 2));
      suma += m.lux * w; peso += w;
    });
    return peso ? suma / peso : null;
  }

  function evaluarSensor() {
    temporizador = null;
    var ahora = Date.now();
    var lux = promedioReciente(ahora);
    if (lux == null) return;
    estado.lux = lux;
    var base = estado.sensorTema || estado.tema;
    var deseado = decidirPorLux(lux, base);
    if (!estado.sensorTema) {
      // Primera lectura: se aplica tras el suavizado.
      if (deseado !== pendienteTema) {
        pendienteTema = deseado; pendienteDesde = ahora;
        temporizador = setTimeout(evaluarSensor, SUAVIZADO_MS);
        return;
      }
      if (ahora - pendienteDesde >= SUAVIZADO_MS - 50) {
        fijarSensor(deseado);
      } else {
        temporizador = setTimeout(evaluarSensor, SUAVIZADO_MS - (ahora - pendienteDesde));
      }
      return;
    }
    if (deseado === estado.sensorTema) { pendienteTema = null; actualizarBoton(); return; }
    if (pendienteTema !== deseado) {
      pendienteTema = deseado; pendienteDesde = ahora;
      temporizador = setTimeout(evaluarSensor, SUAVIZADO_MS);
      return;
    }
    if (ahora - pendienteDesde >= SUAVIZADO_MS - 50) fijarSensor(deseado);
    else temporizador = setTimeout(evaluarSensor, SUAVIZADO_MS - (ahora - pendienteDesde));
  }

  function fijarSensor(tema) {
    estado.sensorTema = tema;
    pendienteTema = null;
    try { sessionStorage.setItem(CLAVE_SENSOR, tema); } catch (e) {}
    recalcular();
  }

  function iniciarSensor() {
    if (!('AmbientLightSensor' in window)) return;
    try {
      sensor = new window.AmbientLightSensor({ frequency: 1 });
    } catch (e) { sensor = null; return; }
    sensor.addEventListener('reading', function () {
      var lux = sensor.illuminance;
      if (typeof lux !== 'number' || !isFinite(lux)) return;
      estado.sensorActivo = true;
      muestras.push({ t: Date.now(), lux: lux });
      if (!temporizador) temporizador = setTimeout(evaluarSensor, 250);
    });
    sensor.addEventListener('error', function () {
      // Sin permiso o sin soporte real: se vuelve al horario.
      estado.sensorActivo = false;
      estado.sensorTema = null;
      try { sessionStorage.removeItem(CLAVE_SENSOR); } catch (e) {}
      recalcular();
    });
    try { sensor.start(); } catch (e) { sensor = null; }
  }

  /* ---------- Control (píldora discreta) ---------- */
  var boton = null;
  var ICONOS = {
    claro: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
    oscuro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
    auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.2"/><path d="M12 3.8a8.2 8.2 0 0 1 0 16.4z" fill="currentColor" stroke="none"/></svg>'
  };
  var NOMBRE = { auto: 'Auto', claro: 'Claro', oscuro: 'Oscuro' };

  function etiquetaFuente() {
    if (estado.modo !== 'auto') return NOMBRE[estado.modo];
    if (estado.fuente === 'sensor') return 'Auto · Luz ambiente';
    if (estado.fuente === 'sistema') return 'Auto · Sistema';
    return estado.tema === 'oscuro' ? 'Auto · Noche' : 'Auto · Día';
  }

  function actualizarBoton() {
    if (!boton) return;
    var ic = estado.modo === 'auto' ? 'auto' : estado.modo;
    var texto = etiquetaFuente();
    boton.querySelector('.ts-tema-ic').innerHTML = ICONOS[ic];
    boton.querySelector('.ts-tema-tx').textContent = texto;
    boton.querySelector('.ts-tema-tx').setAttribute('data-corto', estado.modo === 'auto' ? 'Auto' : texto);
    boton.setAttribute('data-modo', estado.modo);
    boton.setAttribute('data-efectivo', estado.tema);
    var sig = estado.modo === 'auto' ? 'oscuro' : estado.modo === 'oscuro' ? 'claro' : 'auto';
    boton.setAttribute('aria-label', 'Tema: ' + texto + ' (' + (estado.tema === 'oscuro' ? 'modo oscuro' : 'modo claro') + '). Tocá para cambiar a ' + NOMBRE[sig] + '.');
    boton.title = 'Tema: ' + texto;
  }

  function crearBoton() {
    if (boton || !document.body) return;
    boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'ts-tema-btn';
    boton.id = 'ts-tema-btn';
    boton.innerHTML = '<span class="ts-tema-ic" aria-hidden="true"></span><span class="ts-tema-tx"></span>';
    boton.addEventListener('click', function () {
      var sig = estado.modo === 'auto' ? 'oscuro' : estado.modo === 'oscuro' ? 'claro' : 'auto';
      fijarModo(sig);
    });
    document.body.appendChild(boton);
    actualizarBoton();
    ubicar();
    window.addEventListener('resize', ubicar);
    window.addEventListener('load', ubicar);
    // La agenda y el panel crean su pantalla de ingreso después: se reubica si cambia.
    try {
      var mo = new MutationObserver(function () { if (!ubicarPendiente) { ubicarPendiente = true; setTimeout(function () { ubicarPendiente = false; ubicar(); }, 150); } });
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    } catch (e) {}
  }

  /* ---------- Ubicación discreta del control ----------
     Web (celular): dentro de la cabecera, a la derecha de las redes.
     Web (PC): dentro de la barra lateral, encima de las redes.
     Agenda: en la barra superior, antes de Buscar (en el ingreso, arriba a la derecha).
     Aula: en la cabecera, antes de las redes.
     Panel: en la barra superior (en el ingreso, arriba a la derecha). */
  var ubicarPendiente = false;
  function visible(el) { if (!el || el.hidden) return false; var cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length > 0; }
  function ubicar() {
    if (!boton) return;
    var clases = ['ts-tema-fijo', 'ts-tema-cab', 'ts-tema-barra', 'ts-tema-lateral'];
    var destino = null, clase = 'ts-tema-fijo', antes = null;
    var puerta = document.querySelector('.puerta');
    var top = document.querySelector('header.top');
    var barra = document.querySelector('header.barra');
    var cab = document.querySelector('header.cabecera');
    if (puerta && visible(puerta)) { destino = document.body; }
    else if (top && visible(top)) { destino = top; antes = top.querySelector('#btnBuscar'); clase = 'ts-tema-barra'; }
    else if (barra && visible(barra)) { destino = barra; antes = barra.querySelector('#btn-salir'); clase = 'ts-tema-barra'; }
    else if (cab) {
      destino = cab; clase = 'ts-tema-cab';
      var redes = cab.querySelector('.redes');
      if (window.innerWidth >= 900 && cab.getBoundingClientRect().height > 300) { clase = 'ts-tema-lateral'; antes = cab.querySelector('.cabecera-acciones') || redes; }
      else if (cab.querySelector('.redes-aula')) { antes = cab.querySelector('.redes-aula'); clase = 'ts-tema-barra'; }
    } else destino = document.body;
    clases.forEach(function (c) { boton.classList.remove(c); });
    boton.classList.add(clase);
    boton.classList.remove('ts-tema-compacto');
    boton.classList.remove('ts-tema-corto');
    boton.style.left = '';
    if (clase === 'ts-tema-cab') {
      var rd = cab.querySelector('.redes-cabecera') || cab.querySelector('.redes');
      var marca = cab.querySelector('.marca');
      // Cabecera de una sola fila (tablet): el control va en el flujo, antes de las acciones.
      if (rd && marca && Math.abs(rd.getBoundingClientRect().top - marca.getBoundingClientRect().top) < 30) {
        clase = 'ts-tema-barra';
        boton.classList.remove('ts-tema-cab'); boton.classList.add('ts-tema-barra');
        var acc = cab.querySelector('.cabecera-acciones');
        if (acc && acc.parentNode && boton.nextSibling !== acc) acc.parentNode.insertBefore(boton, acc);
        boton.style.top = '';
        return;
      }
      if (rd) {
        var rr = rd.getBoundingClientRect(), cr = cab.getBoundingClientRect();
        boton.style.top = Math.round(rr.top - cr.top + (rr.height - (boton.offsetHeight || 32)) / 2) + 'px';
      }
    } else boton.style.top = '';
    if (antes && antes.parentNode === destino) { if (boton.nextSibling !== antes || boton.parentNode !== destino) destino.insertBefore(boton, antes); }
    else if (boton.parentNode !== destino || boton.nextSibling) destino.appendChild(boton);
    if (clase === 'ts-tema-cab') ajustarCabecera(cab);
  }

  // En la fila de redes: a la derecha si entra; si no, a la izquierda; si tampoco, solo ícono.
  function ajustarCabecera(cab) {
    var rd = cab.querySelector('.redes-cabecera') || cab.querySelector('.redes');
    if (!rd) return;
    var iconos = rd.querySelectorAll('.red');
    var cr = cab.getBoundingClientRect();
    var izq = iconos.length ? iconos[0].getBoundingClientRect().left : rd.getBoundingClientRect().left;
    var der = iconos.length ? iconos[iconos.length - 1].getBoundingClientRect().right : rd.getBoundingClientRect().right;
    var margen = 10, hueco = 8;
    var ancho = boton.getBoundingClientRect().width;
    var libreDer = cr.right - margen - (der + hueco);
    var libreIzq = (izq - hueco) - (cr.left + margen);
    if (ancho <= libreDer) { boton.style.left = ''; return; }
    if (ancho <= libreIzq) { boton.style.left = margen + 'px'; boton.style.right = 'auto'; return; }
    // Si no entra el texto completo, se prueba con la versión corta ("Auto").
    boton.classList.add('ts-tema-corto');
    ancho = boton.getBoundingClientRect().width;
    if (ancho <= libreDer) { boton.style.left = ''; boton.style.right = ''; return; }
    if (ancho <= libreIzq) { boton.style.left = margen + 'px'; boton.style.right = 'auto'; return; }
    boton.classList.remove('ts-tema-corto');
    boton.classList.add('ts-tema-compacto');
    ancho = boton.getBoundingClientRect().width;
    if (ancho <= libreDer || libreDer >= libreIzq) { boton.style.left = ''; boton.style.right = ''; }
    else { boton.style.left = margen + 'px'; boton.style.right = 'auto'; }
  }

  function fijarModo(m) {
    estado.modo = (m === 'claro' || m === 'oscuro') ? m : 'auto';
    guardarModo(estado.modo);
    recalcular();
  }

  /* ---------- Arranque ---------- */
  // Si en esta pestaña el sensor ya decidió antes, se reutiliza para evitar parpadeos.
  try { var prev = sessionStorage.getItem(CLAVE_SENSOR); if (prev === 'claro' || prev === 'oscuro') estado.sensorTema = prev; } catch (e) {}
  recalcular();
  iniciarSensor();

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', crearBoton);
  else crearBoton();

  // Revisión periódica del horario (cada minuto) para cambiar solo al amanecer/anochecer.
  setInterval(function () { if (estado.modo === 'auto' && !estado.sensorTema) recalcular(); }, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && estado.modo === 'auto' && !estado.sensorTema) recalcular(); });

  if (mqOscuro) {
    var alCambiarSistema = function () { if (estado.modo === 'auto' && !estado.sensorTema) recalcular(); };
    if (mqOscuro.addEventListener) mqOscuro.addEventListener('change', alCambiarSistema);
    else if (mqOscuro.addListener) mqOscuro.addListener(alCambiarSistema);
  }

  // Misma preferencia en todas las pestañas / secciones.
  window.addEventListener('storage', function (e) {
    if (e.key === CLAVE || e.key === null) { estado.modo = leerModo(); recalcular(); }
  });

  window.TSTema = {
    get modo() { return estado.modo; },
    get tema() { return estado.tema; },
    get fuente() { return estado.fuente; },
    get lux() { return estado.lux; },
    fijar: fijarModo,
    recalcular: recalcular
  };
})();
