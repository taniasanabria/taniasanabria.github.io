'use strict';
/* ---------- 1.13.0 · Turnos desde el Google Calendar de Tania (SOLO LECTURA) ----------
   · Java (CalImport) lee los eventos de los calendarios propios elegidos: últimos 30 días + todo lo futuro, sin
     feriados/cumpleaños, sin eventos de todo el día ni repetitivos, y SIN los que escribe esta app ("[ta:…]").
   · Acá se reconcilian por clave estable (id de Google): nuevo → se agrega solo como turno "📅 Desde calendario ·
     completar datos" y se abre la ventana "Nuevo maquillaje en tu calendario"; cambiado en el calendario → se
     actualiza fecha/hora; borrado del calendario → el turno queda Cancelado (no se borra el historial).
   · Borrar el turno en la app NUNCA borra el evento del calendario: la clave queda en "ignorados" y no vuelve.
   · Los turnos importados no se re-exportan al calendario compartido (ya están en el calendario).
   · Recordatorios: los de siempre (schedule()). Se suben a la web/panel como cualquier turno de la app. */
(function(){
const CIX={};
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const p2=n=>String(n).padStart(2,'0');
const isoD=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const SVC=[[/novia|boda|nupcial|casamiento/,'maquillaje-novias'],[/quince|15 ?anos|\bxv\b|debut/,'maquillaje-quinceaneras'],[/aerograf|\bhd\b/,'maquillaje-aerografo'],
 [/alta gama/,'maquillaje-alta-gama'],[/\bfx\b|halloween|artistic/,'maquillaje-artistico-fx'],[/delineado/,'maquillaje-delineados'],[/glitter.*neon|neon.*glitter/,'combo-glitter-neon'],
 [/glitter/,'glitter-bar'],[/\bneon\b/,'neon-party'],[/carita|infantil/,'caritas-pintadas'],[/\bceja/,'cejas'],[/trenza/,'trenzas'],[/tocado/,'tocados'],
 [/maquillaje|maquillar|\bmaq\b|make ?up|\bsocial\b|\bmk\b|\bmakeup\b/,'maquillaje-social']];
/** Servicio probable según el título/descripción. {servicio, seguro} */
CIX.servicio=txt=>{const n=norm(txt);for(const[re,id]of SVC)if(re.test(n))return{servicio:id,seguro:id!=='maquillaje-social'||/maquillaje|maq|make ?up|social|mk/.test(n)};return{servicio:'maquillaje-social',seguro:false}};
const TEL=/(?:\+?\s?595[\s.-]?|\b0)9\d{2}[\s.-]?\d{3}[\s.-]?\d{3}\b/;
/** Teléfono paraguayo de celular en el texto → "0981 123 456" (o ''). */
CIX.telefono=txt=>{const m=String(txt||'').match(TEL);if(!m)return '';let d=m[0].replace(/\D/g,'');if(d.startsWith('595'))d='0'+d.slice(3);if(d.length!==10)return '';return d.slice(0,4)+' '+d.slice(4,7)+' '+d.slice(7)};
const STOP=new Set('maquillaje maquillajes maquillar maq maq. makeup make up mk social novia novias boda nupcial casamiento quince quinceanera quinceaneras xv debut debutante aerografo hd alta gama fx halloween artistico delineado delineados glitter neon bar party cejas ceja perfilado trenzas trenza tocado tocados turno cita reserva clienta cliente sra sra. srta srta. sr sr. evento servicio wa whatsapp tel cel'.split(' '));
const BORDE=new Set(['de','del','la','el','los','las','a','en','y','para','con','por','al','e']);
/** Nombre de la clienta a partir del título ("Maquillaje social Ana Gómez 0981…" → "Ana Gómez"). */
CIX.nombre=titulo=>{let t=String(titulo||'').replace(TEL,' ').replace(/\b15\s*a[ñn]os\b/gi,' ').replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F]/gu,' ');
 let w=t.split(/[\s\-–—:·|/,;()+*#"“”]+/).filter(Boolean).filter(x=>!STOP.has(norm(x).replace(/\.$/,''))&&!/^\d+[.:hs]*$/.test(x)&&!/^\d{1,2}[:.]\d{2}/.test(x));
 if(w.length>1&&norm(w[0])==='alta'&&norm(w[1])==='gama')w=w.slice(2);
 while(w.length&&BORDE.has(norm(w[0])))w.shift();while(w.length&&BORDE.has(norm(w[w.length-1])))w.pop();
 const r=w.join(' ').trim();return r.length>=2?r.slice(0,80):''};

/* ---------- 2.0.2 · Seña escrita en el título/descripción del calendario ("seña 100.000", "señado 100.000gs"…) ----------
   Si Tania escribe la seña en el evento, ya la recibió y la confirmó: el turno queda con la seña registrada,
   confirmado y sin pedir "completar datos". */
const SENA_RE=/\b(?:(?:pago|cobr[eé]|cobro)\s+(?:de\s+la\s+|de\s+)?)?(?:se[nñ]ad[oa]s?|se[nñ]as?|adelanto)\b\s*(?:de\s+)?\s*[:=\-]?\s*(?:(?:gs|₲|g)\.?\s*)?[:=\-]?\s*(\d{1,3}(?:[.\s,]\d{3})+|\d+(?:[.,]\d+)?)\s*(mil|k)?(?![\d])\.?(?:\s*(?:gs\b\.?|₲|guaran[ií]es\b))?/i;
/** Monto en guaraníes de un texto con la seña, o null. {monto, texto: frase encontrada} */
CIX.sena=txt=>{const m=String(txt||'').match(SENA_RE);if(!m)return null;
 let num=m[1],mult=m[2]?1000:1,v;
 if(/^\d{1,3}(?:[.\s,]\d{3})+$/.test(num))v=parseInt(num.replace(/[.\s,]/g,''),10);
 else if(/^\d+[.,]\d+$/.test(num))v=Math.round(parseFloat(num.replace(',','.'))*(mult>1?1:1000));
 else v=parseInt(num,10);
 if(!isFinite(v))return null;v=v*mult;
 if(!m[2]&&/^\d+$/.test(num)&&v<1000)v=v*1000;          // "seña 100" = 100.000 (en guaraníes la seña nunca es de 100)
 if(!(v>0)||v>50000000)return null;
 return{monto:v,texto:m[0].trim()}};
/** Seña del evento: primero el título, después la descripción. */
CIX.senaEv=ev=>CIX.sena(ev&&ev.title)||CIX.sena(ev&&ev.desc);
/** Título sin la frase de la seña (para sacar el nombre de la clienta). */
CIX.sinSena=titulo=>{const t=String(titulo||'');const m=t.match(SENA_RE);return m?t.replace(m[0],' '):t};
const _nombre=CIX.nombre;CIX.nombre=titulo=>_nombre(CIX.sinSena(titulo));
/** Registra la seña del calendario en el turno (pagos, seña, confirmada, sin "completar"). */
CIX.aplicarSena=(t,monto)=>{t.pagos=t.pagos||[];
 if(!t.pagos.some(p=>/se(ñ|n)a/i.test(p.tipo||'')))t.pagos.push({monto,tipo:'Seña',metodo:'Calendario',fecha:(typeof today==='function'?today():t.fecha)});
 if(!num0(t.sena))t.sena=monto;if(t.estado!=='cancelada'&&t.estado!=='realizada')t.estado='confirmada';
 delete t.completar;t.ciListo=true;t.ciAutoSena=monto;return t};
/** ¿La ventana de este turno ya fue completada (en este o en otro celular)? */
CIX.completado=t=>!!t&&(t.ciListo===true||((t.origen==='calendario'||!!t.calKey)&&!t.completar)||((t.origen==='calendario'||!!t.calKey)&&(t.pagos||[]).some(p=>/se(ñ|n)a/i.test(p.tipo||''))));
const syncId=k=>{k=String(k||'');if(!k.startsWith('g:'))return '';const i=k.lastIndexOf(':');return i>1?k.slice(i+1):''};
const deCal=x=>x&&(x.origen==='calendario'||!!x.calKey||/Importado de tu Google Calendar/.test(x.notas||''));
/** Mismo evento del calendario en dos copias (mismo id, misma clave, mismo id de Google aunque cambie la cuenta, o mismo día/hora y título). */
CIX.mismoEvento=(a,b)=>{if(!a||!b||a===b)return false;
 if(a.calKey&&b.calKey){if(a.calKey===b.calKey)return true;const x=syncId(a.calKey),y=syncId(b.calKey);if(x&&y)return x===y}
 if(a.id&&b.id&&a.id===b.id)return true;
 if(a.calKey&&b.id&&b.id===CIX.idDe(a.calKey))return true;if(b.calKey&&a.id&&a.id===CIX.idDe(b.calKey))return true;
 if(deCal(a)&&deCal(b)&&a.fecha&&a.fecha===b.fecha&&(a.hora||'')===(b.hora||'')){const ta=norm(CIX.titulo(a)),tb=norm(CIX.titulo(b));
  if(ta&&tb&&ta===tb)return true}
 return false};
/** Turnos que siguen "a completar" pero ya fueron completados en otra copia (otro celular) → se completan igual. */
CIX.reconciliar=turnos=>{let n=0;for(const t of turnos){if(!t.completar||t.estado==='cancelada'||!deCal(t))continue;
  const o=turnos.find(x=>x!==t&&x.estado!=='cancelada'&&CIX.completado(x)&&CIX.mismoEvento(t,x));if(!o)continue;
  if((o.pagos||[]).length&&!(t.pagos||[]).length)t.pagos=JSON.parse(JSON.stringify(o.pagos));
  for(const k of ['sena','precio','servicio','servicioNombre','tel'])if(o[k]&&!t[k])t[k]=o[k];
  if(o.nombre&&(!t.nombre||t.nombre==='Clienta del calendario'))t.nombre=o.nombre;
  delete t.completar;t.ciListo=true;t.ciOtro=true;if(t.estado!=='realizada')t.estado=o.estado==='realizada'?'realizada':'confirmada';n++}
 return n};
/** Turnos "a completar" cuyo evento del calendario ya dice la seña → seña registrada y confirmado. */
CIX.autoSenas=turnos=>{let n=0;for(const t of turnos){if(!t.completar||t.estado==='cancelada'||!deCal(t))continue;
  if((t.pagos||[]).length)continue;const sn=CIX.sena(CIX.titulo(t))||CIX.sena(t.notas);if(!sn)continue;
  CIX.aplicarSena(t,sn.monto);const nom=CIX.nombre(CIX.titulo(t));if(nom)t.nombre=nom;n++}
 return n};
/** Datos de turno a partir de un evento del calendario. */


CIX.parse=ev=>{const d=new Date(ev.start),txt=(ev.title||'')+'\n'+(ev.desc||'')+'\n'+(ev.loc||''),sv=CIX.servicio(txt);
 const dur=Math.min(720,Math.max(10,Math.round(((ev.end||0)-ev.start)/60000)||60));
 return{fecha:isoD(d),hora:p2(d.getHours())+':'+p2(d.getMinutes()),dur,nombre:CIX.nombre(ev.title)||String(ev.title||'').trim().slice(0,80)||'Clienta del calendario',
  tel:CIX.telefono(txt),servicio:sv.servicio,servicioSeguro:sv.seguro}};
CIX.notas=ev=>['📅 Importado de tu Google Calendar: “'+String(ev.title||'').trim()+'”',ev.loc?'📍 '+String(ev.loc).trim():'',ev.desc?String(ev.desc).trim().slice(0,600):''].filter(Boolean).join('\n');

/* ---------- 1.13.2 · ¿Es un maquillaje? (clasificador local, sin red) ----------
   Puntaje: palabras de maquillaje/servicios/eventos suman; remedios, médicos, pagos, reuniones, colegio, gym… restan.
   si = se importa · no = se ignora (queda en "Eventos ignorados") · duda = se le pregunta a Tania (y opcionalmente a la IA). */
const POS=[[/maquillaj|maquillar|\bmaq\b|make ?-?up|\bmk\b|\bmua\b/,3],[/\bnovia|\bboda\b|nupcial|casamiento|civil\b/,3],[/quincea|quince\b|\b15 ?anos|\bxv\b|debut/,3],
 [/peinado|\bondas\b|recogido|brushing|planchit|semirecogido|\bglam\b|\bsocial\b|aerograf|\bhd\b|delineado|\bcejas?\b|trenza|tocado|pestan|glitter|\bneon\b|carita|\bfx\b|halloween/,2],
 [/graduaci|egresad|colaci|sesion de fotos|book de fotos|\bfiesta\b|\bevento\b|madrina|dama de honor|\bdomicilio\b|prueba de maq/,1],
 [/\bclienta?\b|\bsena\b|\bgs\.?\s?\d|\d{2,3}\.000|\b\d{3} ?mil\b/,1]];
const NEG=[[/remedio|pastilla|medicament|medicina|antibiotic|vitamina|inyecci|\bvacuna|jarabe|comprimid|capsula|\bgotas?\b|\bpuff\b|inhalad|nebuliz|\bdosis\b|\btoma\b|\bmg\b|\bml\b|\d+ ?(mg|ml|gotas|puff|comp)\b/,4],
 [/simeticona|salbutamol|dipirona|ibuprofeno|paracetamol|amoxicilina|omeprazol|loratadina|diclofenac|insulina|anticoncep|levotiroxina|metformina|aspirina|clonazepam|prednisona|cetirizina|domperidona/,4],
 [/farmacia|medic[oa]\b|doctor|\bdra?\b\.?|clinica|hospital|sanatorio|odontolog|dentista|pediatra|ginecolog|consulta\b|analisis|laboratorio|ecograf|radiograf|\bips\b|fisioterap|kinesiolog|psicolog|terapia/,3],
 [/\bpagar|\bpago de|factura|vencimiento|\bande\b|essap|\bluz\b|internet|\btigo\b|\bclaro\b|\bbanco|tarjeta de credito|alquiler|expensa|impuesto|\bset\b|prestamo/,3],
 [/cumpleanos|\bcumple de\b|aniversario|reunion|meeting|\bzoom\b|\bmeet\b|colegio|escuela|facultad|universidad|examen|\bclase de\b|tarea|gimnasio|\bgym\b|entrenamiento|yoga|pilates|futbol|natacion/,3],
 [/recordatorio|recordar|\bllamar\b|comprar|supermercado|mercado|veterinari|vacunar|mecanic|\btaller\b|tramite|abogad|escribania|vuelo|viaje|misa\b|limpieza|lavarropa|basura|regar/,3]];
CIX.normTit=t=>norm(t).replace(/\(.*?\)/g,' ').replace(/\d+/g,' ').replace(/[^a-zñ ]+/g,' ').replace(/\s+/g,' ').trim();
const COMUN=new Set('ver casa cita turno trabajo ir salir almuerzo almorzar cena cenar desayuno misa iglesia pagar cobrar buscar llevar traer retirar entregar hacer mandar enviar estudiar leer escribir dormir descanso vacaciones feriado viaje salida entrada auto coche moto perro gato mama papa abuela abuelo tia tio hermana hermano hijo hija bebe nene nena familia amigas amigos novio esposo marido pedido compras compra super farmacia peluqueria barberia nails unas manicura pedicura oficina banco correo plaza parque playa cine teatro partido juego tarea limpiar lavar cocinar ordenar mudanza obra pintura arreglo service control chequeo revision cumple fiesta evento reunion recordatorio importante urgente pendiente nota notas otro otra libre ocupado ocupada bloqueado bloqueo'.split(' '));
const pareceNombre=t=>{const w=String(t||'').trim().split(/\s+/).filter(Boolean);if(!w.length||w.length>4)return false;
 return w.every(x=>/^[A-Za-zÁÉÍÓÚÑáéíóúñü.]+$/.test(x)&&!COMUN.has(norm(x)))&&/^[A-ZÁÉÍÓÚÑ]/.test(w[0])&&!w.some(x=>BORDE.has(norm(x))&&w.length<2)};
/** {clase:'si'|'no'|'duda', pos, neg, motivo}. aprend: {si:{tituloNorm:1}, no:{tituloNorm:1}} */
CIX.clasificar=(titulo,desc,lugar,aprend)=>{const tn=CIX.normTit(titulo);aprend=aprend||{};
 if(tn&&aprend.no&&aprend.no[tn])return{clase:'no',pos:0,neg:9,motivo:'aprendido'};
 if(tn&&aprend.si&&aprend.si[tn])return{clase:'si',pos:9,neg:0,motivo:'aprendido'};
 if(CIX.sena(titulo)||CIX.sena(desc))return{clase:'si',pos:9,neg:0,motivo:'sena-evento'};   // 2.0.2: si anoto la sena, es una reserva
 const tt=norm(titulo),td=norm((desc||'')+' '+(lugar||''));let pos=0,neg=0;
 for(const[re,w]of POS){if(re.test(tt))pos+=w;else if(re.test(td))pos+=Math.min(w,2)}
 for(const[re,w]of NEG){if(re.test(tt))neg+=w;else if(re.test(td))neg+=Math.min(w,2)}
 if(TEL.test((titulo||'')+' '+(desc||'')))pos+=1;
 if(!pos&&!neg&&pareceNombre(titulo))return{clase:'si',pos:2,neg:0,motivo:'nombre de clienta'};
 if(neg>=3&&pos<3)return{clase:'no',pos,neg,motivo:'no es maquillaje'};
 if(pos>=2&&neg===0)return{clase:'si',pos,neg,motivo:'maquillaje'};
 if(pos>=3&&neg<3)return{clase:'si',pos,neg,motivo:'maquillaje'};
 return{clase:'duda',pos,neg,motivo:pos||neg?'mixto':'sin pistas'}};
/** Turno nuevo (origen 'calendario', a completar). */
CIX.turno=(ev,id)=>{const p=CIX.parse(ev);const t0={id,nombre:p.nombre,tel:p.tel,email:'',servicio:p.servicio,fecha:p.fecha,hora:p.hora,dur:p.dur,precio:0,sena:0,
 estado:'confirmada',pagos:[],personas:1,pagoOp:'sena',notas:CIX.notas(ev),origen:'calendario',completar:true,
 calKey:ev.key,calRef:ev.calRef||'',calSig:ev.sig,calStart:ev.start,calTit:String(ev.title||'').slice(0,120)};const sn=CIX.senaEv(ev);if(sn)CIX.aplicarSena(t0,sn.monto);return t0};
/** Reconciliación pura. evs: eventos leídos; turnos: DB.turnos; ign: {clave:1}; ctx: {desde, refs:[calRef leídos]}.
 *  → {nuevos:[ev], vincular:[[t,ev]], cambios:[[t,ev]], borrados:[t], volvieron:[[t,ev]]} */
CIX.plan=(evs,turnos,ign,ctx)=>{const r={nuevos:[],vincular:[],cambios:[],borrados:[],volvieron:[],duplicados:[]};ign=ign||{};
 // mismo evento importado en dos celulares antes de sincronizar: queda uno (el que ya está en el servidor / el más viejo)
 const grupos=new Map();for(const t of turnos)if(t.calKey){if(!grupos.has(t.calKey))grupos.set(t.calKey,[]);grupos.get(t.calKey).push(t)}
 const porK=new Map();for(const[k,g]of grupos){const o=g.slice().sort((a,b)=>((b._rev!=null)-(a._rev!=null))||((!!b.webId)-(!!a.webId))||((!!a.completar)-(!!b.completar))||String(a.id).localeCompare(String(b.id)));
  porK.set(k,o[0]);r.duplicados.push(...o.slice(1))}
 const vistos=new Set(),usados=new Set();
 for(const ev of evs){if(!ev||!ev.key||vistos.has(ev.key))continue;vistos.add(ev.key);if(ign[ev.key])continue;const t=porK.get(ev.key);
  if(t){if(t.calBorrado)r.volvieron.push([t,ev]);else if(t.calSig!==ev.sig)r.cambios.push([t,ev]);continue}
  // ¿ya está cargado en la app (o vino de la web) el mismo día y hora? → se vincula, no se duplica
  if(turnos.some(x=>x.id===CIX.idDe(ev.key)&&!x.calKey)){r.nuevos.push(ev);continue}
  const p=CIX.parse(ev);const m=turnos.find(x=>!x.calKey&&!usados.has(x)&&x.estado!=='cancelada'&&x.fecha===p.fecha&&x.hora===p.hora);
  if(m){usados.add(m);r.vincular.push([m,ev]);continue}
  r.nuevos.push(ev)}
 const refs=new Set(ctx.refs||[]);
 for(const t of turnos){if(t.origen!=='calendario'||!t.calKey||vistos.has(t.calKey)||t.estado==='cancelada'||t.calBorrado)continue;
  if(!refs.has(t.calRef))continue;                                   // calendario no leído ahora (otro celular / deseleccionado)
  if((t.calStart||0)<ctx.desde)continue;                             // quedó fuera de la ventana de 30 días
  r.borrados.push(t)}
 if(!(ctx.leidos!=null?ctx.leidos:evs.length)&&r.borrados.length>2)r.borrados=[];                  // lectura vacía sospechosa: no cancelar en masa
 return r};
/** 1.13.2 · Qué eventos pasan a la reconciliación. c: {ign, si, apr}. No modifica nada.
 *  → {pasan:[ev], no:[[ev,clasif]], dudas:[[ev,clasif]]}. Pasan: los ya importados/vinculados, los confirmados por Tania y los "si". */
CIX.filtrar=(evs,turnos,c)=>{const known=new Set(turnos.filter(t=>t.calKey).map(t=>t.calKey)),r={pasan:[],no:[],dudas:[]};c=c||{};
 for(const ev of evs){if(!ev||!ev.key)continue;if(known.has(ev.key)||(c.si&&c.si[ev.key])){r.pasan.push(ev);continue}
  if(c.ign&&c.ign[ev.key])continue;const k=CIX.clasificar(ev.title,ev.desc,ev.loc,c.apr);
  if(k.clase==='si')r.pasan.push(ev);else if(k.clase==='no')r.no.push([ev,k]);else r.dudas.push([ev,k])}
 return r};
/** Título original de un turno importado. */
CIX.titulo=t=>t.calTit||(((t.notas||'').split('\n')[0].match(/Google Calendar: “(.*)”?$/)||[])[1]||'').replace(/”$/,'')||t.nombre||'';
/** Turnos importados que Tania NO tocó (sin pagos, sin completar) y que claramente no son maquillaje → para quitar al actualizar. */
CIX.paraLimpiar=(turnos,apr)=>turnos.filter(t=>t.origen==='calendario'&&t.calKey&&t.completar&&!(t.pagos||[]).length&&!num0(t.precio)&&t.estado!=='cancelada'&&CIX.clasificar(CIX.titulo(t),'','',apr).clase==='no');
const num0=v=>parseInt(String(v||'').replace(/\D/g,''))||0;
/** 1.13.3 · Id estable a partir de la clave del evento (igual que CalImport.idDe en Java): el servicio nativo puede subir el turno
 *  a la web con la app cerrada y, al abrirla, la app crea el MISMO turno (sin duplicar). */
const hc=s=>{let h=0;for(let i=0;i<s.length;i++)h=(Math.imul(31,h)+s.charCodeAt(i))|0;return h};
CIX.idDe=k=>'cal-'+(hc(k)>>>0).toString(36)+'-'+(hc('x'+k)>>>0).toString(36);
/** Aplica el plan sobre DB.turnos. Devuelve resumen. */
CIX.aplicar=(plan,turnos,mkId)=>{const res={nuevos:[],cambios:0,borrados:0,vinculados:0,duplicados:plan.duplicados||[]};
 for(const ev of plan.nuevos){const id=CIX.idDe(ev.key),prev=turnos.find(x=>x.id===id);
  if(prev&&CIX.completado(prev)){const p=CIX.parse(ev);prev.fecha=p.fecha;prev.hora=p.hora;prev.dur=p.dur;prev.calKey=ev.key;prev.calRef=ev.calRef||prev.calRef||'';prev.calSig=ev.sig;prev.calStart=ev.start;
   prev.origen=prev.origen||'calendario';if(!prev.calTit)prev.calTit=String(ev.title||'').slice(0,120);delete prev.completar;res.vinculados++;continue}   // ya completado (este u otro celular): no volver a pedir datos
  if(prev){Object.assign(prev,CIX.turno(ev,id),{webId:prev.webId,web:prev.web,_sig:prev._sig,_ds:prev._ds,_rev:prev._rev,_base:prev._base,pagos:prev.pagos&&prev.pagos.length?prev.pagos:[]});res.nuevos.push(prev);continue}  // ya llegó desde la web (subido en segundo plano)
  const t=CIX.turno(ev,turnos.some(x=>x.id===id)?mkId():id);turnos.push(t);res.nuevos.push(t)}
 for(const[t,ev]of plan.vincular){t.calKey=ev.key;t.calRef=ev.calRef||'';t.calSig=ev.sig;t.calStart=ev.start;res.vinculados++}
 for(const[t,ev]of plan.cambios){const p=CIX.parse(ev);t.fecha=p.fecha;t.hora=p.hora;t.dur=p.dur;
  if(t.completar){t.nombre=p.nombre;if(p.tel)t.tel=p.tel;t.servicio=p.servicio;t.notas=CIX.notas(ev);t.calTit=String(ev.title||'').slice(0,120);
   const sn=CIX.senaEv(ev);if(sn&&!(t.pagos||[]).length)CIX.aplicarSena(t,sn.monto)}
  t.calSig=ev.sig;t.calStart=ev.start;res.cambios++}
 for(const[t,ev]of plan.volvieron){t.estado=t.calEstPrev||'confirmada';delete t.calBorrado;delete t.calEstPrev;const p=CIX.parse(ev);t.fecha=p.fecha;t.hora=p.hora;t.dur=p.dur;t.calSig=ev.sig;t.calStart=ev.start;res.cambios++}
 for(const t of plan.borrados){t.calEstPrev=t.estado;t.estado='cancelada';t.calBorrado=true;t.notas=(t.notas?t.notas+'\n':'')+'📅 Se borró de tu calendario';res.borrados++}
 return res};
if(typeof window!=='undefined')window.CIX=CIX;
if(typeof module!=='undefined'){module.exports=CIX;return}
if(typeof DB==='undefined')return;

/* ======================= Integración con la app ======================= */
const cfg=()=>{const c=DB.cfg.ci=DB.cfg.ci||{on:false,cals:[],ign:{},ini:false};c.ign=c.ign||{};c.cals=c.cals||[];c.si=c.si||{};c.dudas=c.dudas||{};c.apr=c.apr||{};c.apr.si=c.apr.si||{};c.apr.no=c.apr.no||{};c.iaVisto=c.iaVisto||{};return c};
const hayN=()=>!!(N&&N.calImpLeer);
const permOk=()=>{try{return N.calReadOk()}catch(e){return false}};
let cola=[],enVentana=false,abiertaId=null;
function cfgNativo(){if(!hayN())return;const c=cfg(),known=new Set(Object.keys(c.ign));DB.turnos.forEach(t=>t.calKey&&known.add(t.calKey));
 try{N.calImpCfg(JSON.stringify({on:!!(c.on&&c.ini),cals:c.cals.map(Number),hora:DB.cfg.hora||'09:00',dias:[num(DB.cfg.diasTurno),num(DB.cfg.diasTurno2)],known:[...known,...Object.keys(c.dudas)],apr:{si:Object.keys(c.apr.si),no:Object.keys(c.apr.no)}}))}catch(e){}}
CIX.cfgNativo=cfgNativo;
/** Lee el calendario y reconcilia. motivo: 'primera' | 'abrir' | 'cambio' | 'manual' */
function meta(ev,motivo,k){const d=new Date(ev.start);return{tit:String(ev.title||'').slice(0,120),f:CIX.parse(ev).fecha,h:CIX.parse(ev).hora,start:ev.start,motivo,por:k&&k.motivo||'',en:Date.now()}}
function importar(motivo){const c=cfg();if(!hayN()||!c.on||!c.cals.length)return null;if(!permOk())return null;
 let r;try{r=JSON.parse(N.calImpLeer(JSON.stringify(c.cals.map(Number))))}catch(e){return null}
 if(!r||!r.ok)return null;
 limpiezaUnaVez();
 const evs=r.evs||[];const refs=[...new Set(evs.map(e=>e.calRef))];let cals=[];try{cals=JSON.parse(N.calImpCals())}catch(e){}
 // refs de los calendarios elegidos aunque hoy no tengan eventos (para detectar borrados)
 for(const k of cals)if(c.cals.map(String).includes(String(k.id)))refs.push(((k.account||'')+'/'+(k.owner||k.name||'')).toLowerCase());
 // 1.13.2: solo maquillajes. Los que no → ignorados (revisables en Ajustes); los dudosos → se pregunta.
 for(const ev of evs){const g=c.ign[ev.key];if(g&&typeof g!=='object')c.ign[ev.key]=meta(ev,'app');else if(g&&!g.tit)Object.assign(g,meta(ev,g.motivo||'app'))}
 const fl=CIX.filtrar(evs,DB.turnos,c);
 for(const[ev,k]of fl.no){c.ign[ev.key]=meta(ev,'auto',k);delete c.dudas[ev.key]}
 const vivos=new Set(evs.map(e=>e.key)),antes=new Set(Object.keys(c.dudas));
 for(const k in c.dudas)if(!vivos.has(k))delete c.dudas[k];
 const dudasNuevas=[];for(const[ev,k]of fl.dudas){if(!c.dudas[ev.key])dudasNuevas.push(ev.key);c.dudas[ev.key]=Object.assign(c.dudas[ev.key]||{},meta(ev,'duda',k),{desc:String(ev.desc||'').slice(0,300)})}
 const plan=CIX.plan(fl.pasan,DB.turnos,c.ign,{desde:r.desde,refs,leidos:evs.length});
 const res=CIX.aplicar(plan,DB.turnos,uid);c.last=Date.now();
 res.autoSenas=CIX.autoSenas(DB.turnos);res.otros=CIX.reconciliar(DB.turnos);res.noMaq=fl.no.length;res.dudas=Object.keys(c.dudas).length;
 for(const d of res.duplicados){const oc=window.confirm;window.confirm=()=>true;try{_borrar('r',d)}catch(e){}finally{window.confirm=oc}}
 const primera=!c.ini;if(primera)c.ini=true;
 if(res.nuevos.length||res.cambios||res.borrados||res.vinculados||res.duplicados.length||res.autoSenas||res.otros||primera){save();if(typeof V!=='undefined'&&['hoy','agenda','clientas','ajustes'].includes(V)&&$('#sheet').classList.contains('hidden'))render()}
 else localStorage.setItem(KEY,JSON.stringify(DB));
 cfgNativo();
 if(dudasNuevas.length)preguntarIA(dudasNuevas);
 if(primera||motivo==='primera'){resumen(res,r);return res}
 const pend=res.nuevos.filter(t=>t.completar);
 if(pend.length){cola.push(...pend.map(t=>t.id).filter(id=>!cola.includes(id)));ventana()}
 else if(res.nuevos.some(t=>t.ciAutoSena)){const a=res.nuevos.filter(t=>t.ciAutoSena);toast('📅 Seña reconocida del calendario ✓ '+a.map(t=>t.nombre+' · '+gs(t.ciAutoSena)).join(', ')+' · confirmada')}
 if(res.otros){cola=cola.filter(id=>{const t=DB.turnos.find(x=>x.id===id);return t&&t.completar});avisarOtro()}
 else if(dudasNuevas.length)setTimeout(()=>preguntar(dudasNuevas),300);
 if(res.cambios)toast('📅 '+res.cambios+' turno'+(res.cambios>1?'s':'')+' actualizado'+(res.cambios>1?'s':'')+' desde tu calendario');
 if(res.borrados)toast('📅 '+res.borrados+' turno'+(res.borrados>1?'s':'')+' borrado'+(res.borrados>1?'s':'')+' del calendario → Cancelado');
 return res}
/* ----- ¿Es un maquillaje? (dudosos) ----- */
function preguntar(keys,forzar){const c=cfg();const L=(keys||Object.keys(c.dudas)).filter(k=>c.dudas[k]).sort((a,b)=>c.dudas[a].start-c.dudas[b].start);
 if(!L.length){if(forzar)close();return}
 if(!forzar&&!$('#sheet').classList.contains('hidden')){setTimeout(()=>preguntar(keys),4000);return}
 sheet('🤔 ¿Es un maquillaje?',`<p style="font-size:13px;color:var(--suave);margin:0 0 8px">Estos eventos de tu calendario no parecen claramente un maquillaje. ¿Los agrego a la agenda? La app recuerda tu respuesta (y aprende de los títulos que marcás “No”).</p>
  ${L.map(k=>{const d=c.dudas[k];return `<div class="ci-duda" data-dk="${esc(k)}"><div><b>${esc(d.tit||'(sin título)')}</b><small>${d.f?fLarga(d.f):''}${d.h?' · '+d.h:''}</small></div><div class="ci-sn"><button class="ci-si" data-dsi="${esc(k)}">Sí</button><button class="ci-no" data-dno="${esc(k)}">No</button></div></div>`}).join('')}
  <button class="btn ghost" id="ciDudaDes">Después</button>`,b=>{
  b.querySelector('#ciDudaDes').onclick=()=>close();
  b.onclick=e=>{const x=e.target.closest('[data-dsi],[data-dno]');if(!x)return;const k=x.dataset.dsi||x.dataset.dno;responder(k,!!x.dataset.dsi);
   const row=x.closest('.ci-duda');if(row)row.remove();if(!b.querySelector('.ci-duda')){close();if(cola.length)ventana(true)}}})}
function responder(k,si,desdeIA){const c=cfg(),d=c.dudas[k]||c.ign[k]||{},tn=CIX.normTit(d.tit||'');
 if(si){c.si[k]=desdeIA?'ia':1;delete c.ign[k];if(tn&&!desdeIA){c.apr.si[tn]=1;delete c.apr.no[tn]}}
 else{c.ign[k]=Object.assign({},d,{motivo:desdeIA?'ia':'tania',en:Date.now()});delete c.ign[k].desc;if(tn&&!desdeIA){c.apr.no[tn]=1;delete c.apr.si[tn]}}
 delete c.dudas[k];localStorage.setItem(KEY,JSON.stringify(DB));
 if(si){const r=importar('cambio');if(!desdeIA&&r&&!r.nuevos.length)toast('Agregado ✓')}else{cfgNativo();if(!desdeIA)toast('Listo: no se importa')}}
CIX.responder=responder;CIX.preguntar=preguntar;
/* ----- IA opcional (función clasificar-evento en Supabase). Solo título + descripción. Nunca bloquea: sin red/clave → se pregunta a Tania. ----- */
async function preguntarIA(keys){try{const c=cfg();if(c.iaNo&&Date.now()-c.iaNo<864e5)return;if(typeof WEB==='undefined'||!WEB.st().conectado||!(typeof enLinea!=='function'||enLinea()))return;
 const L=keys.filter(k=>c.dudas[k]&&!c.iaVisto[k]).slice(0,20);if(!L.length)return;let tok='';try{tok=N.webToken()}catch(e){}if(!tok)return;
 const s=WEB.st();const ctl=new AbortController();setTimeout(()=>ctl.abort(),12000);
 const r=await fetch(s.url+'/functions/v1/clasificar-evento',{method:'POST',signal:ctl.signal,headers:{apikey:s.anon,Authorization:'Bearer '+tok,'Content-Type':'application/json'},
  body:JSON.stringify({items:L.map(k=>({k,t:String(c.dudas[k].tit||'').slice(0,120),d:String(c.dudas[k].desc||'').slice(0,300)}))})});
 const j=await r.json().catch(()=>({}));L.forEach(k=>c.iaVisto[k]=1);
 if(!j.ok){if(j.error==='sin_clave')c.iaNo=Date.now();localStorage.setItem(KEY,JSON.stringify(DB));return}
 let n=0;for(const x of j.res||[]){if(!c.dudas[x.k])continue;if(x.clase==='si'||x.clase==='no'){responder(x.k,x.clase==='si',true);n++}}
 localStorage.setItem(KEY,JSON.stringify(DB));if(n)toast('🤖 '+n+' evento'+(n>1?'s':'')+' clasificado'+(n>1?'s':'')+' por IA')}catch(e){}}
CIX.preguntarIA=preguntarIA;
/* ----- Limpieza única al actualizar a 1.13.2: quita importados que claramente no son maquillaje (remedios…) y que Tania no tocó ----- */
function limpiezaUnaVez(){const c=cfg();if(c.limpio132)return;c.limpio132=Date.now();const L=CIX.paraLimpiar(DB.turnos,c.apr);
 if(!L.length){localStorage.setItem(KEY,JSON.stringify(DB));return}
 const bk=JSON.parse(localStorage.getItem('taniaAgenda.calQuitados')||'[]');
 for(const t of L){bk.push(JSON.parse(JSON.stringify(t)));const g={tit:CIX.titulo(t),f:t.fecha,h:t.hora,start:t.calStart,motivo:'limpieza',en:Date.now()};
  const oc=window.confirm;window.confirm=()=>true;try{_borrar('r',t)}catch(e){}finally{window.confirm=oc}c.ign[t.calKey]=g}
 localStorage.setItem('taniaAgenda.calQuitados',JSON.stringify(bk.slice(-300)));save();cfgNativo();
 setTimeout(()=>toast('🧹 Quité '+L.length+' evento'+(L.length>1?'s':'')+' que no eran maquillaje (p. ej. “'+CIX.titulo(L[0]).slice(0,30)+'”). Revisalos en Ajustes.'),900)}
CIX.limpieza=limpiezaUnaVez;
CIX.importar=importar;
function resumen(res,r){const hoy=today(),fut=res.nuevos.filter(t=>t.fecha>=hoy),pas=res.nuevos.length-fut.length;
 const L=fut.sort((a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora));
 sheet('📅 Importado de tu calendario',`<div class="alert ok">✓ ${res.nuevos.length} turno${res.nuevos.length===1?'':'s'} importado${res.nuevos.length===1?'':'s'}: ${fut.length} próximo${fut.length===1?'':'s'}${pas?' y '+pas+' de los últimos 30 días':''}.${res.vinculados?' '+res.vinculados+' ya estaba'+(res.vinculados>1?'n':'')+' cargado'+(res.vinculados>1?'s':'')+' en la app (se vincularon, sin duplicar).':''}</div>
  <p style="font-size:13px;color:var(--suave);margin:8px 0">Quedan marcados <b>“📅 Desde calendario · completar datos”</b>: tocá cada uno para cargar clienta, WhatsApp, servicio y precio. Ya tienen recordatorios (el día antes y 1 h antes). Si alguno no es un maquillaje, abrilo y tocá “No es un maquillaje”. Tu calendario no se modifica.</p>
  ${L.length?L.map(t=>`<div class="ci-it" data-ci="${t.id}"><b>${fCorta(t.fecha)} · ${t.hora}</b> ${esc(t.nombre)}<small>${esc(svc(t.servicio).nombre)}</small></div>`).join(''):'<p style="font-size:13px">No hay turnos próximos en tu calendario.</p>'}
  ${res.noMaq?`<p style="font-size:13px;margin:8px 0">🚫 ${res.noMaq} evento${res.noMaq>1?'s':''} que no ${res.noMaq>1?'son':'es'} maquillaje (remedios, médicos, pagos, reuniones…) no se importaron. Podés revisarlos en Ajustes → Eventos ignorados.</p>`:''}${res.dudas?`<button class="btn ghost" id="ciVerDudas">🤔 ${res.dudas} evento${res.dudas>1?'s':''} para confirmar si ${res.dudas>1?'son maquillajes':'es maquillaje'}</button>`:''}
  ${r&&r.esperando?`<p style="font-size:12px;color:var(--suave)">${r.esperando} evento(s) recién creado(s) todavía sincronizando con Google: se importan solos en unos segundos.</p>`:''}
  <button class="btn gold" id="ciListo">Listo</button>`,b=>{b.querySelector('#ciListo').onclick=()=>{close();if(Object.keys(cfg().dudas).length)setTimeout(()=>preguntar(),300);else setTimeout(()=>pedirFSI(),300)};const vd=b.querySelector('#ciVerDudas');if(vd)vd.onclick=()=>preguntar(null,true);b.querySelectorAll('[data-ci]').forEach(x=>x.onclick=()=>{cola=[x.dataset.ci];ventana(true)})})}
/** Aviso: este turno ya se completó en el otro celular. */
function avisoCompletado(t){const p=pagadoT(t),sv=svc(t.servicio);enVentana=true;
 sheet('✓ Ya fue completado desde el otro dispositivo','<div class="alert ok" style="text-align:left">Este maquillaje <b>ya fue completado desde el otro dispositivo</b>.<br><b>'+esc(t.nombre||'')+'</b> · '+esc(sv.nombre)+'<br>'+fLarga(t.fecha)+(t.hora?' · '+t.hora:'')+'<br>'+(p?'Seña '+gs(p):'Guardado sin seña')+' · '+(t.estado==='realizada'?'realizada':'confirmada')+'</div><button class="btn gold" id="ciOtroOk">Entendido</button>',b=>{b.querySelector('#ciOtroOk').onclick=()=>{enVentana=false;close();if(cola.length)ventana(true)}})}
function avisarOtro(){const hoja=!$('#sheet').classList.contains('hidden');const tit=($('#sheetT')||{}).textContent||'';
 const abierto=/Nuevo maquillaje en tu calendario/.test(tit);
 const t=DB.turnos.find(x=>x.ciOtro&&!x.ciOtroVisto);if(!t)return;
 if(abierto){t.ciOtroVisto=true;avisoCompletado(t);return}
 if(hoja)return;
 t.ciOtroVisto=true;toast('✓ '+t.nombre+': ya fue completado desde el otro dispositivo'+(pagadoT(t)?' · seña '+gs(pagadoT(t)):''))}
function trasSync(){const n=CIX.autoSenas(DB.turnos)+CIX.reconciliar(DB.turnos);
 cola=cola.filter(id=>{const t=DB.turnos.find(x=>x.id===id);return t&&t.completar});
 if(n){save();if($('#sheet').classList.contains('hidden'))render()}
 const tit=($('#sheetT')||{}).textContent||'';
 if(abiertaId&&/Nuevo maquillaje en tu calendario/.test(tit)&&!$('#sheet').classList.contains('hidden')){
  const t=DB.turnos.find(x=>x.id===abiertaId);
  if(t&&!t.completar){t.ciOtro=true;t.ciOtroVisto=true;cola=cola.filter(id=>id!==t.id);abiertaId=null;save();avisoCompletado(t);return}}
 avisarOtro()}
CIX.trasSync=trasSync;
/** Ventana "Nuevo maquillaje en tu calendario" para el primero de la cola. */
function ventana(forzar){if(enVentana&&!forzar)return;CIX.reconciliar(DB.turnos);
 while(cola.length){const x=DB.turnos.find(y=>y.id===cola[0]);if(!x){cola.shift();continue}if(!x.completar){cola.shift();if(x.ciOtro){x.ciOtroVisto=true;avisoCompletado(x);return}continue}break}
 let t=null;while(cola.length&&!t){t=DB.turnos.find(x=>x.id===cola[0]);if(!t)cola.shift()}
 if(!t){enVentana=false;return}
 if(!forzar&&!$('#sheet').classList.contains('hidden')){setTimeout(()=>ventana(),4000);return}   // no tapar lo que está haciendo
 enVentana=true;abiertaId=t.id;const s=svc(t.servicio),mas=cola.length-1;
 const opts=(t.servicio&&!SERVICIOS.some(x=>x.id===t.servicio)?`<option value="${esc(t.servicio)}" selected>${esc(t.servicioNombre||svc(t.servicio).nombre)} (ya no se ofrece)</option>`:'')+CATEGORIAS.filter(c=>!c.esCurso).map(c=>`<optgroup label="${esc(c.titulo)}">${SERVICIOS.filter(x=>x.cat===c.id).map(x=>`<option value="${x.id}" ${x.id===t.servicio?'selected':''}>${esc(x.nombre)}</option>`).join('')}</optgroup>`).join('');
 const senaSug=num(t.sena)||num(s.sena)||0;
 sheet('💄 Nuevo maquillaje en tu calendario',`<div class="alert ok" style="text-align:left">📅 <b>${fLarga(t.fecha)} · ${t.hora}</b> (${typeof fmtDurMin==='function'?fmtDurMin(num(t.dur)):num(t.dur)+' min'})<br><small>En tu calendario: “${esc(CIX.titulo(t))}”</small></div>
  <div class="ci-top">
   <label class="f ci-big">💄 Tipo de maquillaje</label><select id="ciS" class="ci-bigsel">${opts}</select>
   <label class="f ci-big">💰 Seña recibida (Gs.)</label><input id="ciSeR" class="ci-bigin" inputmode="numeric" value="" placeholder="Monto que te pagó">
   <button type="button" class="ci-sug" id="ciSug" ${senaSug?'':'hidden'}>Cobró la seña de <b id="ciSugM">${gs(senaSug)}</b> ✓</button>
   <div class="seg" id="ciMed"><button data-med="Transferencia" class="on">Transferencia</button><button data-med="QR">QR</button><button data-med="Efectivo">Efectivo</button></div>
  </div>
  <button class="btn gold" id="ciOk">Guardar${mas?' y ver el siguiente ('+mas+')':''}</button>
  <button class="btn ghost" id="ciSinSena">Guardar sin seña (todavía no pagó)</button>
  <details class="ci-mas"><summary>Más datos (opcional): clienta, WhatsApp, precio</summary>
   <label class="f">Clienta</label><input id="ciN" value="${esc(t.nombre)}" placeholder="Nombre y apellido">
   <label class="f">WhatsApp</label><input id="ciT" type="tel" value="${esc(t.tel)}" placeholder="0981 123 456">
   <div class="row"><div><label class="f">Precio total (Gs.)</label><input id="ciP" inputmode="numeric" value="${t.precio?num(t.precio).toLocaleString('es-PY'):''}" placeholder="${s.precio?num(s.precio).toLocaleString('es-PY'):''}"></div>
   <div><label class="f">Seña requerida</label><input id="ciSe" inputmode="numeric" value="${t.sena?num(t.sena).toLocaleString('es-PY'):''}" placeholder="${s.sena?num(s.sena).toLocaleString('es-PY'):''}"></div></div>
  </details>
  <button class="btn ghost" id="ciDes">Después</button>
  <button class="btn ghost" id="ciMas">Formulario completo</button>
  <button class="btn danger" id="ciNo">No es un maquillaje (quitar de la app)</button>`,b=>{
  const S=()=>svc(b.querySelector('#ciS').value);let med='Transferencia',tocoSena=false;
  b.querySelectorAll('[data-med]').forEach(x=>x.onclick=()=>{med=x.dataset.med;b.querySelectorAll('[data-med]').forEach(y=>y.classList.toggle('on',y===x))});
  const fmt=e=>{const v=num(e.target.value);e.target.value=v?v.toLocaleString('es-PY'):''};
  b.querySelector('#ciSeR').oninput=e=>{tocoSena=true;fmt(e)};
  let sugM=senaSug;const sugB=b.querySelector('#ciSug');sugB.onclick=()=>{b.querySelector('#ciSeR').value=sugM?num(sugM).toLocaleString('es-PY'):'';tocoSena=true};
  b.querySelector('#ciS').onchange=()=>{const x=S();b.querySelector('#ciP').placeholder=x.precio?num(x.precio).toLocaleString('es-PY'):'';b.querySelector('#ciSe').placeholder=x.sena?num(x.sena).toLocaleString('es-PY'):'';
   if(!num(t.sena)){sugM=num(x.sena);sugB.hidden=!sugM;b.querySelector('#ciSugM').textContent=gs(sugM)}};
  const leer=()=>{t.nombre=b.querySelector('#ciN').value.trim()||t.nombre;t.tel=b.querySelector('#ciT').value.trim();const nv=b.querySelector('#ciS').value;
   if(nv!==t.servicio){t.servicio=nv;t.dur=t.dur||S().dur}const pr=num(b.querySelector('#ciP').value),se=b.querySelector('#ciSe').value;t.precio=pr||num(t.precio)||num(S().precio)||0;t.sena=se!==''?num(se):(num(t.sena)||num(S().sena))};
  const sig=()=>{cola.shift();enVentana=false;if(cola.length)ventana(true);else{close();if(Object.keys(cfg().dudas).length)setTimeout(()=>preguntar(),300)}};
  const guardar=conSena=>{let cur=DB.turnos.find(x=>x.id===t.id);
   if(cur&&!cur.completar&&(cur.ciListo||cur.ciOtro||(cur.pagos||[]).length)){avisoCompletado(cur);cola=cola.filter(id=>id!==t.id);enVentana=false;return}
   if(cur&&cur!==t)t=cur;
   leer();const m=num(b.querySelector('#ciSeR').value);
   if(conSena&&m&&!(t.pagos||[]).some(p=>p.tipo==='Seña')){t.pagos=t.pagos||[];t.pagos.push({monto:m,tipo:'Seña',metodo:med,fecha:today()});if(!num(t.sena))t.sena=m}
   delete t.completar;t.ciListo=true;if(t.estado!=='cancelada'&&t.estado!=='realizada')t.estado='confirmada';save();toast(conSena&&m?'Guardado ✓ Seña '+gs(m)+' ('+med+')':'Guardado ✓ (sin seña)');sig()};
  b.querySelector('#ciOk').onclick=()=>guardar(true);
  b.querySelector('#ciSinSena').onclick=()=>guardar(false);
  b.querySelector('#ciDes').onclick=()=>{sig()};
  b.querySelector('#ciMas').onclick=()=>{leer();save();cola.shift();enVentana=false;formTurno(JSON.parse(JSON.stringify(t)))};
  b.querySelector('#ciNo').onclick=()=>{if(borrarItem('r',t)){toast('Quitado de la app · tu calendario no se tocó');sig()}}})}
CIX.ventana=ventana;CIX.cola=()=>cola;

/* ----- Borrar en la app: el evento del calendario NO se toca y no se vuelve a importar ----- */
const _borrar=borrarItem;borrarItem=function(tipo,o){const r=_borrar(tipo,o);if(r&&o&&o.calKey){cfg().ign[o.calKey]={tit:CIX.titulo(o),f:o.fecha,h:o.hora,start:o.calStart,motivo:'app',en:Date.now()};delete cfg().si[o.calKey];localStorage.setItem(KEY,JSON.stringify(DB));cfgNativo()}return r};
// Borrado desde el otro celular / panel (sincronización): tampoco se vuelve a importar
if(typeof marcarBorrado==='function'){const _mb=marcarBorrado;marcarBorrado=function(tp,x){_mb(tp,x);if(tp==='r'&&x&&x.calKey){cfg().ign[x.calKey]={tit:CIX.titulo(x),f:x.fecha,h:x.hora,start:x.calStart,motivo:'otro',en:Date.now()}}}}

/* ----- Tarjeta: chip de procedencia + 1.13.1 controles rápidos (seña y servicio sin abrir el formulario) ----- */
const deWeb=t=>!!t.webId&&t.origen!=='calendario'&&!(t.web&&t.web.origen==='app');   // 🌐 solo si la reserva nació en la web
CIX.deWeb=deWeb;
function ctlCard(t){if(t.estado==='cancelada')return '';const p=pagadoT(t),cal=t.origen==='calendario'||!!t.calKey,sin=p===0;
 if(!cal&&!sin)return '';
 const opts=(t.servicio&&!SERVICIOS.some(x=>x.id===t.servicio)?`<option value="${esc(t.servicio)}" selected>${esc(t.servicioNombre||svc(t.servicio).nombre)} (ya no se ofrece)</option>`:'')+CATEGORIAS.filter(c=>!c.esCurso).map(c=>`<optgroup label="${esc(c.titulo)}">${SERVICIOS.filter(x=>x.cat===c.id).map(x=>`<option value="${x.id}" ${x.id===t.servicio?'selected':''}>${esc(x.nombre)}</option>`).join('')}</optgroup>`).join('');
 return `<div class="ci-ctl">${sin?`<button class="ci-sena" data-cisena="${t.id}">💰 Marcar seña</button>`:''}${cal?`<select class="ci-svc" data-cisvc="${t.id}" aria-label="Tipo de maquillaje">${opts}</select>`:''}</div>`}
const _card=cardT;cardT=function(t,sd){let h=_card(t,sd);
 if(t.webId&&!deWeb(t))h=h.replace(' <span class="chip">🌐 Web</span>',t.origen==='calendario'||t.calKey?'':' <span class="chip">📱 App</span>');
 const p=pagadoT(t);if(p>0&&p<num(t.precio||0)||p>0&&!num(t.precio))h=h.replace(/<span class="chip (warn|ok)">(Seña ok|Seña parcial|Pagado)<\/span>/,(m,c,txt)=>txt==='Pagado'?m:`<span class="chip ${c}">Seña ${gs(p)}</span>`);
 h=h.replace('<span class="chip bad">Sin seña</span>',t.estado!=='cancelada'?`<span class="chip bad" data-cisena="${t.id}">Sin seña ✎</span>`:'<span class="chip bad">Sin seña</span>');
 if(t.origen==='calendario'||t.calKey){const ch=t.completar?' <span class="chip warn">📅 Desde calendario · completar datos</span>':t.ciOtro?' <span class="chip ok">✓ Completado desde el otro dispositivo</span>':t.ciAutoSena?' <span class="chip ok">📅 Calendario · seña reconocida</span>':' <span class="chip">📅 Calendario</span>';
  h=h.replace(/(<p style="margin-top:5px">[\s\S]*?)(<\/p>)/,'$1'+ch+'$2')}
 h=h.replace(/(<button class="wa" data-wat="[^"]*"[^>]*>✆<\/button>)(<\/div>)$/,'<div class="ci-acc">$1<button class="ci-del" data-cidel="'+t.id+'" aria-label="Eliminar turno">🗑</button></div>$2');
 const ctl=ctlCard(t);if(ctl)h=h.replace(/(<p style="margin-top:5px">[\s\S]*?<\/p>)(<\/div>)/,'$1'+ctl+'$2');
 return h};
function hoja(t){const s=svc(t.servicio),sug=num(t.sena)||num(s.sena)||0;
 sheet('💰 Seña de '+t.nombre,`<p style="font-size:13px;color:var(--suave);margin:0 0 8px">${esc(svc(t.servicio).nombre)} · ${fLarga(t.fecha)}${t.hora?' · '+t.hora:''}</p>
  <label class="f">Monto de la seña (Gs.)</label><input id="ciMonto" inputmode="numeric" value="${sug?num(sug).toLocaleString('es-PY'):''}" placeholder="100.000">
  <label class="f">Medio</label><div class="seg" id="ciMed"><button data-med="Transferencia" class="on">Transferencia</button><button data-med="QR">QR</button><button data-med="Efectivo">Efectivo</button></div>
  <button class="btn gold" id="ciGuardaSena">Guardar seña</button><button class="btn ghost" id="ciCancelaSena">Cancelar</button>`,b=>{
  let med='Transferencia';b.querySelectorAll('[data-med]').forEach(x=>x.onclick=()=>{med=x.dataset.med;b.querySelectorAll('[data-med]').forEach(y=>y.classList.toggle('on',y===x))});
  b.querySelector('#ciMonto').oninput=e=>{const v=num(e.target.value);e.target.value=v?v.toLocaleString('es-PY'):''};
  b.querySelector('#ciCancelaSena').onclick=()=>close();
  b.querySelector('#ciGuardaSena').onclick=()=>{const m=num(b.querySelector('#ciMonto').value);if(!m)return toast('Ingresá el monto de la seña');
   const x=DB.turnos.find(y=>y.id===t.id);if(!x){close();return}
   x.pagos=x.pagos||[];x.pagos.push({monto:m,tipo:'Seña',metodo:med,fecha:today()});if(!num(x.sena)||num(x.sena)>m&&!num(x.precio))x.sena=m;
   if(x.estado==='pendiente')x.estado='confirmada';if(x.origen==='calendario'||x.calKey){delete x.completar;x.ciListo=true}save();close();toast('Seña registrada ✓ '+gs(m))}})}
function cambiarSvc(id,nv){const t=DB.turnos.find(y=>y.id===id);if(!t||t.servicio===nv)return;const viejo=svc(t.servicio),s=svc(nv);
 const precioAuto=!num(t.precio)||num(t.precio)===num(viejo.precio);t.servicio=nv;
 if(precioAuto)t.precio=s.porHora?s.precio*Math.max(1,Math.round(num(t.dur||60)/60)):s.precio;
 if(!pagadoT(t)&&(!num(t.sena)||num(t.sena)===num(viejo.sena)))t.sena=s.sena;
 if(t.completar)delete t.completar;save();render();toast('Servicio: '+s.nombre+(precioAuto?' · '+gs(t.precio):''))}
CIX.cambiarSvc=cambiarSvc;
/** 1.13.2 · Borrado rápido desde la tarjeta: confirma y usa las reglas de siempre (web/panel, recordatorios, eventos de la app en el calendario).
 *  Si vino del Google Calendar, el evento NO se borra: queda en "Eventos ignorados". */
function borrarRapido(id){const t=DB.turnos.find(y=>y.id===id);if(!t)return;
 const m='¿Eliminar el turno de '+t.nombre+' ('+fCorta(t.fecha)+(t.hora?' · '+t.hora:'')+')?'+(t.webId&&deWeb(t)?'\n\nVino de la página web: también se CANCELA en la web y en el panel (se libera el horario).':t.webId?'\n\nTambién se quita del panel.':'')+(t.calKey?'\n\nTu Google Calendar no se toca: el evento queda en “Eventos ignorados” y no se vuelve a importar.':'')+'\n\nSe quitan sus recordatorios.';
 if(!confirm(m))return;const oc=window.confirm;window.confirm=()=>true;let ok=false;try{ok=borrarItem('r',t)}finally{window.confirm=oc}
 if(ok){render();toast('Eliminado'+(t.calKey?' · tu calendario no se tocó':''))}}
CIX.borrarRapido=borrarRapido;CIX.hojaSena=hoja;
// capturamos antes que el clic de la tarjeta (que abre el formulario)
document.addEventListener('click',e=>{const dl=e.target.closest&&e.target.closest('[data-cidel]');if(dl){e.stopPropagation();e.preventDefault();borrarRapido(dl.dataset.cidel);return}
 const x=e.target.closest&&e.target.closest('[data-cisena],.ci-ctl');if(!x)return;e.stopPropagation();
 const id=x.dataset&&x.dataset.cisena;if(id){const t=DB.turnos.find(y=>y.id===id);if(t)hoja(t)}},true);
document.addEventListener('change',e=>{const x=e.target;if(x&&x.dataset&&x.dataset.cisvc){e.stopPropagation();cambiarSvc(x.dataset.cisvc,x.value)}},true);

/* ----- 1.15.0 · Concluido: un toque cierra el turno y cobra solo el saldo pendiente (sin mensajes al cliente) ----- */
const cardPrev=cardT;cardT=function(t,sd){let h=cardPrev(t,sd);
 if(t.estado==='cancelada')return h;
 const fin=t.estado==='realizada'
  ?'<div class="ci-fin"><button class="ci-reabrir" data-cireabrir="'+t.id+'" aria-label="Reabrir turno">↩ Reabrir</button></div>'
  :'<div class="ci-fin"><button class="ci-conc" data-ciconc="'+t.id+'" aria-label="Marcar turno como concluido">✓ Concluido'+(saldoT(t)?' · cobrar '+gs(saldoT(t)):'')+'</button></div>';
 return h.replace('</div>\n <div class="rt">',fin+'</div>\n <div class="rt">')};
function hojaConcluido(t){const sal=saldoT(t),pg=pagadoT(t),sinPrecio=!num(t.precio),s=svc(t.servicio);
 const extra=(t.ondas?'<div><span>💇‍♀️ Peinado en ondas</span><span>+ '+gs(t.ondas)+'</span></div>':'')+(t.recargo?'<div><span>⏰ Recargo horario/feriado</span><span>+ '+gs(t.recargo)+'</span></div>':'');
 const cuando=fLarga(t.fecha)+(t.hora&&!(typeof sinHora==='function'&&sinHora(t))?' · '+t.hora:'');
 sheet('✓ Concluir turno',
  '<p style="font-size:13px;color:var(--suave);margin:0 0 8px"><b style="color:var(--tinta)">'+esc(t.nombre)+'</b><br>'+esc(t.servicioNombre||s.nombre)+' · '+cuando+'</p>'
  +'<div class="sum ci-resumen">'+extra+'<div><span>Total</span><span>'+(sinPrecio?'sin precio':gs(t.precio))+'</span></div><div><span>Ya pagado</span><span style="color:var(--ok)">'+gs(pg)+'</span></div><div class="tot"><span>Saldo pendiente</span><span>'+gs(sal)+'</span></div></div>'
  +'<label class="f">'+(sal?'Saldo que cobrás ahora (Gs.)':'Monto cobrado ahora (Gs.) · opcional')+'</label>'
  +'<input id="ciConcMonto" class="ci-bigin" inputmode="numeric" value="'+(sal?num(sal).toLocaleString('es-PY'):'')+'" placeholder="0">'
  +'<p class="ci-hint" id="ciConcHint"></p>'
  +'<label class="f">Medio</label><div class="seg" id="ciConcMed"><button data-med="Efectivo" class="on">Efectivo</button><button data-med="Transferencia">Transferencia</button><button data-med="QR">QR</button></div>'
  +'<button class="btn gold" id="ciConcOk">Concluido ✓</button><button class="btn ghost" id="ciConcNo">Cancelar</button>',b=>{
  let med='Efectivo';const inp=b.querySelector('#ciConcMonto'),hint=b.querySelector('#ciConcHint');
  const pinta=()=>{const m=num(inp.value),rest=Math.max(0,sal-m);
   hint.textContent=sinPrecio?(m?'El turno no tenía precio: se registra '+gs(m)+' como total cobrado.':'Sin monto: solo se marca como concluido.')
    :!sal?(m?'El turno ya estaba pago; este monto se suma como cobro extra.':'Ya está todo pago: solo se marca como concluido.')
    :!m?'Sin cobro: queda concluido y el saldo sigue pendiente ('+gs(sal)+').'
    :rest>0?'Queda un saldo de '+gs(rest)+' por cobrar.':m>sal?'Es '+gs(m-sal)+' más que el saldo.':'✓ Queda pagado por completo.';
   hint.className='ci-hint'+(m&&!rest&&!sinPrecio&&sal&&m===sal?' ok':'')};
  inp.oninput=e=>{const v=num(e.target.value);e.target.value=v?v.toLocaleString('es-PY'):'';pinta()};pinta();
  b.querySelectorAll('[data-med]').forEach(x=>x.onclick=()=>{med=x.dataset.med;b.querySelectorAll('[data-med]').forEach(y=>y.classList.toggle('on',y===x))});
  b.querySelector('#ciConcNo').onclick=()=>close();
  b.querySelector('#ciConcOk').onclick=()=>{const x=DB.turnos.find(y=>y.id===t.id);if(!x){close();return}
   if(x.estado==='realizada'){close();return}
   const m=num(inp.value);x.pagos=x.pagos||[];
   if(m>0){x.pagos.push({monto:m,tipo:'Saldo',metodo:med,fecha:today(),conc:1});if(!num(x.precio))x.precio=pagadoT(x)}
   x.estado='realizada';x.concluidoEn=today();save();close();
   toast('Concluido ✓'+(m?' · cobrado '+gs(m):'')+(saldoT(x)?' · saldo '+gs(saldoT(x)):''))}})}
CIX.hojaConcluido=hojaConcluido;
function reabrirTurno(id){const t=DB.turnos.find(y=>y.id===id);if(!t||t.estado!=='realizada')return;
 const cob=(t.pagos||[]).filter(p=>p.conc);
 if(!confirm('¿Reabrir el turno de '+t.nombre+'?'+(cob.length?'\n\nSe quita el cobro de '+gs(cob.reduce((a,p)=>a+num(p.monto),0))+' que se registró al concluir.':'')))return;
 t.pagos=(t.pagos||[]).filter(p=>!p.conc);t.estado='confirmada';delete t.concluidoEn;save();render();toast('Turno reabierto')}
document.addEventListener('click',e=>{const c=e.target.closest&&e.target.closest('[data-ciconc],[data-cireabrir]');if(!c)return;e.stopPropagation();e.preventDefault();
 if(c.dataset.ciconc){const t=DB.turnos.find(y=>y.id===c.dataset.ciconc);if(t)hojaConcluido(t)}else reabrirTurno(c.dataset.cireabrir)},true);

/* ----- Ajustes ----- */
function bloque(){if(!hayN())return '';const c=cfg(),ok=permOk();let cals=[];if(ok)try{cals=JSON.parse(N.calImpCals())}catch(e){}
 const sel=new Set(c.cals.map(String));
 return `<div class="sec"><h3>📅 Turnos desde mi Google Calendar</h3></div><div class="set" id="ciSet">
 <div class="it"><span>Leer mis maquillajes del calendario<br><small style="color:var(--suave)">Lo que agendás en tu Google Calendar aparece solo en la app, con recordatorios. Solo lectura: la app no cambia ni borra tus eventos.</small></span><input type="checkbox" id="ciOn" ${c.on?'checked':''} style="width:22px;height:22px"></div>
 ${c.on&&!ok?'<div class="it"><button class="tg no" id="ciPerm">Dar permiso para leer el calendario</button></div>':''}
 ${c.on&&ok?(cals.length?cals.map(k=>`<div class="it"><span>${esc(k.name)}<br><small style="color:var(--suave)">${esc(k.account||'')}</small></span><input type="checkbox" data-cical="${k.id}" ${sel.has(String(k.id))?'checked':''} style="width:20px;height:20px"></div>`).join(''):'<div class="it"><small>No encontré calendarios de tu cuenta de Google en este celular.</small></div>'):''}
 ${c.on&&ok?`<div class="it"><small style="color:var(--suave)">${c.last?'Última lectura: '+new Date(c.last).toLocaleString('es-PY'):'Todavía no se leyó.'} · ${DB.turnos.filter(t=>t.origen==='calendario').length} importados · ${Object.keys(c.ign).length} ignorados</small></div>`:''}</div>
 ${c.on&&ok&&N.fsiOk?`<div class="set"><div class="it"><span>Ventana inmediata con la app cerrada<br><small style="color:var(--suave)">Al agendar un maquillaje en el calendario se abre sola la ventana de seña y tipo de maquillaje (también con la pantalla bloqueada).</small></span>${fsiBien()?'<span class="chip ok">✓ Activada</span>':'<button class="tg no" id="ciFsi">Activar</button>'}</div></div>`:''}${c.on&&ok?'<button class="btn ghost" id="ciAhora">Leer el calendario ahora</button>':''}${c.on&&Object.keys(c.dudas).length?`<button class="btn ghost" id="ciDudas">🤔 Confirmar ${Object.keys(c.dudas).length} evento(s): ¿es maquillaje?</button>`:''}${c.on||Object.keys(c.ign).length?`<button class="btn ghost" id="ciIgn">🚫 Eventos ignorados (${Object.keys(c.ign).length}) · revisar</button>`:''}`}
function fsiBien(){try{return N.fsiOk()&&(!N.notifOk||N.notifOk())}catch(e){return true}}
/** 1.13.3 · Android 14+: pedir (una vez) el permiso de "notificaciones a pantalla completa" para que la ventana se abra sola. */
function pedirFSI(forzar){const c=cfg();if(!N||!N.fsiOk||fsiBien()||(!forzar&&c.fsiPedido))return;c.fsiPedido=Date.now();localStorage.setItem(KEY,JSON.stringify(DB));
 const sinNotif=N.notifOk&&!N.notifOk();
 sheet('🔔 Ventana inmediata',`<p style="font-size:14px;line-height:1.45">Para que al guardar un maquillaje en tu Google Calendar se abra <b>sola</b> la ventana de <b>seña</b> y <b>tipo de maquillaje</b> (aunque la app esté cerrada o la pantalla bloqueada), Android necesita un permiso:</p>
  <ol style="font-size:13px;line-height:1.5;padding-left:18px">${sinNotif?'<li>Permitir <b>notificaciones</b> de Tania Agenda.</li>':''}<li>Tocá <b>Abrir ajustes</b> y activá <b>“Permitir notificaciones de pantalla completa”</b> (o “Notificaciones a pantalla completa”).</li><li>Volvé a la app.</li></ol>
  <button class="btn gold" id="ciFsiAj">Abrir ajustes</button><button class="btn ghost" id="ciFsiNo">Ahora no</button>`,b=>{
  b.querySelector('#ciFsiAj').onclick=()=>{close();try{N.fsiAjustes()}catch(e){}};b.querySelector('#ciFsiNo').onclick=()=>{close();toast('Podés activarlo en Ajustes → Turnos desde mi Google Calendar')}})}
CIX.pedirFSI=pedirFSI;
const MOT={auto:'Detectado: no es maquillaje',limpieza:'Quitado al actualizar (no era maquillaje)',tania:'Marcaste “No”',ia:'IA: no es maquillaje',app:'Borrado en la app',otro:'Borrado en otro celular / panel'};
function revisarIgnorados(){const c=cfg();const L=Object.keys(c.ign).map(k=>{const g=c.ign[k];return Object.assign({k},typeof g==='object'?g:{en:g})}).sort((a,b)=>(b.start||0)-(a.start||0));
 sheet('🚫 Eventos ignorados',`<p style="font-size:13px;color:var(--suave);margin:0 0 8px">Eventos de tu calendario que la app no agrega. Tu calendario no se tocó. “Volver a agregar” lo importa de nuevo (si todavía está en tu calendario, en los últimos 30 días o en el futuro).</p>
  ${L.length?L.map(g=>`<div class="ci-duda"><div><b>${esc(g.tit||'(evento del calendario)')}</b><small>${g.f?fCorta(g.f):''}${g.h?' · '+g.h:''} · ${esc(MOT[g.motivo]||'Ignorado')}</small></div><div class="ci-sn"><button class="ci-si" data-readd="${esc(g.k)}">Volver a agregar</button></div></div>`).join(''):'<p style="font-size:13px">No hay eventos ignorados.</p>'}
  <button class="btn ghost" id="ciIgnOk">Cerrar</button>`,b=>{b.querySelector('#ciIgnOk').onclick=()=>close();
  b.onclick=e=>{const x=e.target.closest('[data-readd]');if(!x)return;readd(x.dataset.readd);x.closest('.ci-duda').remove()}})}
function readd(k){const c=cfg(),g=c.ign[k]||{},tn=CIX.normTit(g.tit||'');delete c.ign[k];c.si[k]=1;if(tn){delete c.apr.no[tn]}
 DB.borradosApp=DB.borradosApp||{};
 const r=importar('cambio')||{nuevos:[]};let ok=DB.turnos.some(t=>t.calKey===k&&t.estado!=='cancelada');
 if(!ok){const bk=JSON.parse(localStorage.getItem('taniaAgenda.calQuitados')||'[]').filter(t=>t.calKey===k).pop();
  if(bk){const t=Object.assign({},bk,{id:uid()});delete t._sig;delete t._ds;delete t._rev;delete t._base;delete t.webId;delete t.web;DB.turnos.push(t);save();ok=true}}
 localStorage.setItem(KEY,JSON.stringify(DB));cfgNativo();toast(ok?'Agregado de nuevo ✓':'Listo: se agrega cuando vuelva a aparecer en tu calendario')}
CIX.readd=readd;CIX.revisarIgnorados=revisarIgnorados;
const _cb=calBlock;calBlock=function(){return _cb()+bloque()};
function activar(){const c=cfg();c.on=true;localStorage.setItem(KEY,JSON.stringify(DB));
 if(!permOk()){try{N.calReadAsk()}catch(e){}return}
 elegirYPrimera()}
function elegirYPrimera(){const c=cfg();if(!c.cals.length){let cals=[];try{cals=JSON.parse(N.calImpCals())}catch(e){}
  c.cals=cals.filter(k=>k.sugerido).map(k=>k.id);if(!c.cals.length&&cals.length===1)c.cals=[cals[0].id]}
 localStorage.setItem(KEY,JSON.stringify(DB));
 if(!c.cals.length){toast('Elegí qué calendario leer');if(typeof V!=='undefined'&&V==='ajustes')render();else go('ajustes');return}
 importar('primera');if(typeof V!=='undefined'&&V==='ajustes'&&$('#sheet').classList.contains('hidden'))render()}
window.onCalImpPerm=()=>{if(permOk()){toast('Permiso de calendario concedido ✓');elegirYPrimera()}else{toast('Sin permiso: no puedo leer tu calendario');if(V==='ajustes')render()}};
document.addEventListener('click',e=>{const x=e.target.closest&&e.target.closest('#ciPerm,#ciAhora,#ciDudas,#ciIgn,#ciFsi');if(!x)return;if(x.id==='ciFsi'){try{N.fsiAjustes()}catch(z){}return}if(x.id==='ciDudas')return preguntar(null,true);if(x.id==='ciIgn')return revisarIgnorados();
 if(x.id==='ciPerm')N.calReadAsk();else{const r=importar('manual');toast(r?'Calendario leído ✓ '+r.nuevos.length+' nuevo(s)':'No se pudo leer el calendario');render()}});
document.addEventListener('change',e=>{const x=e.target;if(x.id==='ciOn'){if(x.checked)activar();else{cfg().on=false;localStorage.setItem(KEY,JSON.stringify(DB));cfgNativo()}render();return}
 if(x.dataset&&x.dataset.cical){const c=cfg(),id=Number(x.dataset.cical);c.cals=c.cals.map(Number).filter(v=>v!==id);if(x.checked)c.cals.push(id);localStorage.setItem(KEY,JSON.stringify(DB));
  if(x.checked)importar(c.ini?'manual':'primera');cfgNativo()}});

/* ----- Invitación única al actualizar a 1.13.0 ----- */
function invitar(){const c=cfg();if(c.on||c.invit||!hayN())return;c.invit=Date.now();localStorage.setItem(KEY,JSON.stringify(DB));
 sheet('📅 Nuevo: tus maquillajes del Google Calendar',`<p style="font-size:14px;line-height:1.45">Ahora la app puede <b>leer tu Google Calendar</b>: cada maquillaje que agendes ahí aparece solo en la agenda, con sus recordatorios (el día antes y 1 hora antes), y te pregunta los datos de la clienta.</p>
  <ul style="font-size:13px;color:var(--suave);line-height:1.5;padding-left:18px"><li>Solo lectura: la app <b>no cambia ni borra</b> tus eventos.</li><li>No lee feriados ni cumpleaños.</li><li>No envía nada a nadie: todo queda en tu celular y tu panel.</li></ul>
  <button class="btn gold" id="ciSi">Activar (pide permiso de calendario)</button><button class="btn ghost" id="ciNoAhora">Ahora no</button>`,b=>{
  b.querySelector('#ciSi').onclick=()=>{close();activar()};b.querySelector('#ciNoAhora').onclick=()=>{close();toast('Podés activarlo en Ajustes → Turnos desde mi Google Calendar')}})}

/* ----- Cuándo se lee: al abrir, al volver a la app, cuando cambia el calendario y cada 15 min ----- */
window.onCalCambio=()=>importar('cambio');
const _res=window.onWebResume;window.onWebResume=()=>{_res&&_res();setTimeout(()=>importar('abrir'),400)};
const _ab=window.abrirWeb;window.abrirWeb=k=>{if(String(k).startsWith('cal:')){const key=String(k).slice(4);importar('abrir');const t=DB.turnos.find(x=>x.calKey===key);
  if(t){cola=[t.id,...cola.filter(i=>i!==t.id)];enVentana=false;ventana(true)}else if(cfg().dudas[key])preguntar([key],true);else toast('Actualizando el calendario…');return}return _ab&&_ab(k)};
if(N&&N.webReady)setTimeout(()=>{const c=cfg();if(c.on&&c.ini){importar('abrir');setTimeout(()=>{if($('#sheet').classList.contains('hidden'))pedirFSI()},2500)}else if(c.on&&!c.ini&&permOk())elegirYPrimera();else if(!c.on)setTimeout(invitar,1500);cfgNativo()},700);
setInterval(()=>{if(document.visibilityState!=='hidden')importar('cambio')},15*60*1000);
if(typeof window.docSync==='function'){const _doc=window.docSync;window.docSync=function(){const p=_doc.apply(this,arguments);Promise.resolve(p).then(()=>{try{trasSync()}catch(e){console.log('trasSync',e)}});return p}}
setTimeout(()=>{try{trasSync()}catch(e){}},1500);
})();
