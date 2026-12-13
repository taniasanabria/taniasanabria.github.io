// Prueba del asistente: node tools/probar-chat.mjs  (usa data/catalogo.json). Falla si alguna respuesta no cumple.
import { readFileSync } from 'node:fs';
import { responder } from '../js/chat-motor.js';
const catalogo = JSON.parse(readFileSync(new URL('../data/catalogo.json', import.meta.url)));
const casos = [
  // [pregunta, debe contener (regex), chips que deben existir (regex sobre "tipo:valor"), contexto previo]
  ['precio maquillaje social', /Maquillaje Social\*\*[\s\S]*A partir de Gs\. 200\.000[\s\S]*Gs\. 100\.000/, /reservar:maquillaje-social/],
  ['cuanto sale el maquillaje de novia golden?', /Novia Golden[\s\S]*Gs\. 1\.200\.000[\s\S]*Gs\. 200\.000/, /reservar:maquillaje-novias/],
  ['precio novia plata', /Novia Plata[\s\S]*Gs\. 800\.000[\s\S]*Gs\. 200\.000/, /reservar:maquillaje-novia-plata/],
  ['cuanto sale el maquillaje de novia?', /Cuál de estos/, /maquillaje-novias[\s\S]*maquillaje-novia-plata/],
  ['¿atienden domingos?', /[Dd]omingos[\s\S]*turno previo[\s\S]*costo adicional/, /whatsapp/],
  ['¿dónde quedan?', /Las Residentas 460 esq\. 8 de Diciembre[\s\S]*Fernando de la Mora/, /enlace:https:\/\/maps/],
  ['quiero reservar', /qué servicio/, /preguntar:#cat:maquillaje:reservar/],
  ['quiero reservar cejas', /Diseño y Perfilado de Cejas/, /reservar:cejas/],
  ['cursos', /Automaquillaje[\s\S]*Fotografía Beauty/, /preguntar:#srv:curso-fotografia-beauty:info/],
  ['la matricula de fotografia beauty', /Fotografía Beauty[\s\S]*solo la matrícula: \*\*Gs\. 100\.000\*\*[\s\S]*curso \(\*\*Gs\. 350\.000\*\*\) se abona aparte, durante el curso/, /reservar:curso-fotografia-beauty/],
  ['cuanto es la seña?', /total[\s\S]*seña[\s\S]*transferencia o QR/, /preguntar/],
  ['¿aceptan tarjeta?', /transferencia o QR[\s\S]*tarjeta, efectivo u otros/, /whatsapp/],
  ['horarios', /Lun a Vie: 09:00 a 20:00[\s\S]*Sáb: 09:00 a 16:00/, /preguntar/],
  ['cual es la capital de francia', /no tengo información/, /whatsapp/],
  ['hacen uñas?', /no tengo información|no lo sé/, /whatsapp/],
  ['hola', /ayudar/, /preguntar:precios/],
  ['quiero hablar con tania', /0976|976 122 979/, /whatsapp/],
  ['maquillaje con aerografo', /Aerógrafo[\s\S]*Gs\. 500\.000/, /reservar:maquillaje-aerografo/],
  ['quinceañera', /Quinceañeras[\s\S]*Gs\. 600\.000/, /reservar:maquillaje-quinceaneras/],
  ['precio 15 años', /Quinceañeras[\s\S]*Gs\. 600\.000/, /reservar/],
  ['glitter bar para cumple', /Glitter Bar[\s\S]*Gs\. 800\.000/, /reservar:glitter-bar/],
  ['curso de maquillaje artistico', /Regular \(3 Meses\)[\s\S]*Masterclass VIP/, /reservar:curso-artistico-regular[\s\S]*reservar:curso-artistico-masterclass/],
  ['maqullaje socail', /Maquillaje Social\*\*/, /reservar:maquillaje-social/],  // errores de tipeo
  ['precios', /categoría/, /preguntar:#cat:maquillaje:info/],
  ['#cat:maquillaje:info', /Maquillaje Social: A partir de Gs\. 200\.000/, /preguntar:#srv:maquillaje-social:info/],
  ['trenzas', /Kanekalon[\s\S]*A partir de Gs\. 200\.000/, /reservar:trenzas/],
  ['tocados', /Tocados[\s\S]*Gs\. 300\.000[\s\S]*seña de este servicio te la confirma Tania/, /reservar:tocados/],
  ['cuanto dura?', /Maquillaje Social: 1 hora/, /reservar:maquillaje-social/, 'maquillaje-social'],
  ['y la seña?', /Gs\. 100\.000/, /reservar:maquillaje-social/, 'maquillaje-social'],
  ['¿hacen a domicilio?', /domicilio/i, /whatsapp/],
  ['si llego tarde al maquillaje social?', /10 minutos de tolerancia/, /reservar/],
  ['quiero cancelar mi turno', /WhatsApp[\s\S]*no reembolsable/, /whatsapp/],
  ['instagram', /WhatsApp/, /enlace:https:\/\/www\.instagram/],
  ['caritas pintadas para niños', /Caritas[\s\S]*Gs\. 250\.000 \/ hora/, /reservar:caritas-pintadas/],
  ['gracias!', /De nada/, /preguntar/],
  ['quiero inscribirme al curso inicial', /Maquillador Inicial/, /reservar:curso-maquillador-inicial/],
  ['maquillaje', /Maquillaje Social: A partir de Gs\. 200\.000/, /preguntar:#srv:/],
  ['precio de peinado', /No encontré «peinado»/, /whatsapp/],
  ['tienen estacionamiento?', /no tengo información/, /whatsapp/],
  ['tienen certificado los cursos?', /no tengo el dato/, /whatsapp/],
  ['cuánto cuesta el curso de automaquillaje y cuanto dura', /Gs\. 600\.000[\s\S]*1 jornada de 5 horas/, /reservar:curso-automaquillaje/],
  ['la matricula', /solo la matrícula[\s\S]*Masterclass VIP Artístico \(1 Día\): sin matrícula[\s\S]*Fotografía Beauty: matrícula Gs\. 100\.000 \(el curso, Gs\. 350\.000, se abona aparte\)/, /preguntar/],
  ['cómo se paga el curso?', /solo la matrícula[\s\S]*transferencia o QR[\s\S]*se abona aparte, durante el curso/, /preguntar/],
  ['cuánto cuesta inscribirse al curso inicial', /Maquillador Inicial[\s\S]*solo la matrícula: \*\*Gs\. 100\.000\*\*[\s\S]*Gs\. 450\.000 \/ mes/, /reservar:curso-maquillador-inicial/],
  ['curso de maquillaje artistico masterclass precio', /Masterclass VIP \(1 Día\):\*\* \*\*sin matrícula\*\*[\s\S]*Gs\. 1\.000\.000/, /reservar:curso-artistico-masterclass/],
  ['#srv:curso-maquillador-avanzado:reservar', /inscripción online[\s\S]*\*\*matrícula\*\* a pagar[\s\S]*El curso se abona aparte, durante el curso/, /reservar:curso-maquillador-avanzado/],
  ['están abiertos ahora?', /Lun a Vie[\s\S]*Ahora mismo/, /preguntar/],
  ['quiero maquillarme para una boda el domingo', /Cuál de estos/, /maquillaje-novias[\s\S]*maquillaje-novia-plata/],
  ['precio maquillaje alta resistencia', /Maquillaje Profesional Gama Alta - Resistencia Blindado\*\*[\s\S]*Gs\. 380\.000[\s\S]*Gs\. 100\.000/, /reservar:maquillaje-alta-gama-blindado/],
  ['precio piel blindada', /Maquillaje Profesional Gama Alta - Resistencia Blindado\*\*[\s\S]*Gs\. 380\.000/, /reservar:maquillaje-alta-gama-blindado/],
  ['precio alta gama blindado', /Maquillaje Profesional Gama Alta - Resistencia Blindado\*\*[\s\S]*Gs\. 380\.000[\s\S]*Gs\. 100\.000/, /reservar:maquillaje-alta-gama-blindado/],
  ['precio alta gama', /Maquillaje Social Alta Gama\*\*[\s\S]*A partir de Gs\. 250\.000/, /reservar:maquillaje-alta-gama\b/],
  ['cuanto sale el maquillaje blindado', /Maquillaje Profesional Gama Alta - Resistencia Blindado\*\*[\s\S]*Gs\. 380\.000/, /reservar:maquillaje-alta-gama-blindado/],
  ['#srv:curso-fotografia-beauty:reservar', /Fotografía Beauty/, /reservar:curso-fotografia-beauty/],
];
let malos = 0;
const filas = [];
for (const [p, re, reChips, previo] of casos) {
  const estado = previo ? { ultimoServicio: previo } : {};
  const r = responder(p, catalogo, estado);
  const chips = r.chips.map((c) => `${c.tipo}:${c.valor}`).join(' | ');
  const ok = re.test(r.texto) && reChips.test(chips);
  // Ningún precio en la respuesta puede faltar en el catálogo
  const precios = r.texto.match(/Gs\. ?[\d.]+/g) || [];
  const fuente = JSON.stringify(catalogo);
  const inventados = precios.filter((x) => !fuente.includes(x.replace('Gs.', '').trim()));
  if (!ok || inventados.length) malos++;
  filas.push(`${ok && !inventados.length ? '✓' : '✗'} ${p}\n   → ${r.texto.replace(/\n/g, '\n     ')}\n   chips: ${chips}${inventados.length ? '\n   PRECIOS NO ENCONTRADOS: ' + inventados : ''}`);
}
// ---- Perfeccionamiento y Actualización (cursos de un día). Datos de PRUEBA con fechas relativas a hoy: no son cursos reales.
{
  const dia = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const perf = (id, nombre, fecha) => ({ id, categoria: 'academia', tipo: 'perfeccionamiento', nombre, resumen: 'Jornada de prueba.', precio: 'Gs. 300.000', matricula: 100000, sena: 'Gs. 100.000', duracion: '4 horas', fecha, hora_inicio: '14:00', hora_fin: '18:00' });
  const conPerf = { ...catalogo, servicios: [...catalogo.servicios, perf('perf-a', 'Taller de prueba uno', dia(10)), perf('perf-b', 'Taller de prueba pasado', dia(-5))] };
  const sinPerf = catalogo;
  const extra = [
    ['perfeccionamiento y actualizacion', conPerf, /un solo día[\s\S]*incluyen certificado[\s\S]*Taller de prueba uno[\s\S]*14:00 a 18:00 \(4 horas\)/, /reservar:perf-a/, /pasado/],
    ['dan certificado?', conPerf, /Taller de prueba uno/, /reservar:perf-a/, /pasado|matrícula|saldo|deuda/i],
    ['cursos de un dia', conPerf, /Taller de prueba uno/, /reservar:perf-a/, /pasado/],
    ['perfeccionamiento y actualizacion', sinPerf, /no hay fechas cargadas/, /whatsapp/, /matrícula/],
    ['quiero reservar el taller de prueba uno', conPerf, /reserva de cupo[\s\S]*Para reservar tu cupo pagás \*\*Gs\. 100\.000\*\*[\s\S]*Incluye certificado/, /reservar:perf-a/, /matrícula|saldo|deuda/i],
    ['cursos', conPerf, /Automaquillaje[\s\S]*cursos de un día/, /preguntar:perfeccionamiento/, /Taller de prueba/],
  ];
  for (const [p, cat, re, reChips, prohibido] of extra) {
    const r = responder(p, cat, {});
    const chips = r.chips.map((c) => `${c.tipo}:${c.valor}`).join(' | ');
    const ok = re.test(r.texto) && reChips.test(chips) && !prohibido.test(r.texto);
    casos.push([p]);
    if (!ok) malos++;
    filas.push(`${ok ? '✓' : '✗'} [perf] ${p}\n   → ${r.texto.replace(/\n/g, '\n     ')}\n   chips: ${chips}`);
  }
}
console.log(filas.join('\n'));
console.log(`\n${casos.length - malos}/${casos.length} correctas`);
process.exit(malos ? 1 : 0);
