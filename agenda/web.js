'use strict';
/* ---------- Conexión con la web (taniasanabria.github.io / Supabase) ----------
   Escritura: eliminar en la app un ítem que vino de la web lo CANCELA en la web (Native.webCancel → cola en Java,
   se envía al haber red). DB.borradosWeb guarda 'r:<id>'/'i:<id>' para no volver a importarlo.
   Flujo: Java (WebSync) trae reservas/inscripciones nuevas o cambiadas → bandeja → importarBandeja() las fusiona
   en DB.turnos / DB.alumnas por id web. Tiempo real (WebSocket) y sondeo cada 60 s mientras la app está abierta;
   JobScheduler (~15 min) con la app cerrada. Escritura: ver borrarItem(). */
const WEB={ws:null,hb:null,poll:null,retry:0,ref:1,conectado:false,
 st(){try{return JSON.parse(N.webStatus())}catch(e){return{conectado:false}}},
 };
const borrado=k=>!!(DB.borradosWeb&&DB.borradosWeb[k]);
/** Elimina un turno ('r') o alumna ('i'). Si vino de la web, avisa y encola la cancelación en la web. */
function borrarItem(tipo,o){const web=!!o.webId,q=tipo==='r'?'¿Eliminar este turno?':'¿Eliminar esta alumna?';
 const m=web?q+'\n\nVino de la página web: también se va a CANCELAR en la web y dejará de figurar en el panel'+(tipo==='r'?' (se libera el horario).':' (se le quita el acceso a las clases).')+(enLinea()?'':'\n📴 Sin conexión: se cancelará en la web apenas vuelva internet.'):q;
 if(!confirm(m))return false;const L=tipo==='r'?'turnos':'alumnas';DB[L]=DB[L].filter(x=>x.id!==o.id);
 if(web){DB.borradosWeb=DB.borradosWeb||{};DB.borradosWeb[tipo+':'+o.webId]=Date.now();
  try{N&&N.webCancel&&N.webCancel(tipo==='r'?'reservas':'inscripciones',o.webId)}catch(e){}}
 else if(o._sig!==undefined){DB.borradosApp=DB.borradosApp||{};DB.borradosApp[o.id]=Date.now();   // cargado en la app y quizá ya subido
  try{N&&N.webPush&&N.webPush(JSON.stringify([{tipo,app_id:o.id,web_id:null,mod:Date.now(),borrado:true}]))}catch(e){}}
 save();return true}
/** La web borró definitivamente una fila (tabla public.eliminados): se quita de la app. */
function webEliminado(f){const tp=f.tabla==='reservas'?'r':'i',L=tp==='r'?'turnos':'alumnas',n=DB[L].length;
 DB[L]=DB[L].filter(x=>x.webId!==f.id);DB.borradosWeb=DB.borradosWeb||{};DB.borradosWeb[tp+':'+f.id]=DB.borradosWeb[tp+':'+f.id]||Date.now();return DB[L].length<n}
const ESTW={pendiente:'pendiente',aprobada:'confirmada',pagada:'confirmada',rechazada:'cancelada',cancelada:'cancelada'};
const ESTI={pendiente:'pendiente',pagada:'activa',cancelada:'baja'};
function precio1(s){const m=String(s||'').match(/(\d{1,3}(?:\.\d{3})+|\d{4,})/);return m?num(m[1]):0}
function localPY(ts){const d=new Date(ts);const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Asuncion',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(d).reduce((o,x)=>(o[x.type]=x.value,o),{});
 return{fecha:`${p.year}-${p.month}-${p.day}`,hora:`${p.hour==='24'?'00':p.hour}:${p.minute}`}}
const sinHora=t=>!!t.aCoordinar&&t.hora===t.horaPh;
function cuandoWeb(r){if(r.inicio){const l=localPY(r.inicio);return{...l,coord:false}}
 const h=/^\d{1,2}:\d{2}/.test(r.hora_preferida||'')?r.hora_preferida.slice(0,5).padStart(5,'0'):null;
 return{fecha:r.fecha_preferida||localPY(r.creado).fecha,hora:h||'09:00',coord:!h}}
function webTurno(r,eco){if(borrado('r:'+r.id)||(r.app_id&&DB.borradosApp&&DB.borradosApp[r.app_id]))return false;let t=DB.turnos.find(x=>x.webId===r.id)||(r.app_id?DB.turnos.find(x=>x.id===r.app_id):null);
 /* eco = respuesta a un envío de la app: solo se vincula */if(eco){if(t){t.webId=r.id;t.web=snapT(r)}return false}
const s=SERVICIOS.find(x=>x.id===r.variante_id&&x.cat==='perfeccionamiento')||SERVICIOS.find(x=>x.id===r.servicio_id)||SERVICIOS.find(x=>x.cat==='perfeccionamiento'&&x.nombre===r.servicio_nombre)||(window.svcFijo&&svcFijo(r.servicio_id)),w=cuandoWeb(r),prev=t&&t.web||{};const nuevo=!t;
 if(nuevo){t={id:r.app_id||('w-'+r.id),webId:r.id,nombre:r.cliente_nombre,tel:r.cliente_telefono,email:r.cliente_email||'',servicio:s?s.id:(r.servicio_id||''),servicioNombre:r.servicio_nombre,
   personas:r.personas||1,pagoOp:r.pago||'sena',pagos:[],precio:r.total_gs!=null?num(r.total_gs):precio1(r.precio_ref)||(s?s.precio:0),sena:precio1(r.sena_ref)||(s?s.sena:0),
   dur:r.inicio&&r.fin?Math.round((new Date(r.fin)-new Date(r.inicio))/6e4):(s?s.dur:60),
   ...(Array.isArray(r.detalle_personas)&&r.detalle_personas.length?{detallePersonas:r.detalle_personas}:{}),
   notas:r.origen==='app'?(r.notas||''):['Reserva desde la web'+(r.costo_extra?' · domingo/feriado/fuera de horario (+'+gs(num(r.recargo_gs)||50000)+')':'')+(num(r.adicional_ondas_gs)?' · peinado en ondas (+'+gs(num(r.adicional_ondas_gs))+')':''),r.notas].filter(Boolean).join('\n')};DB.turnos.push(t)}
 if(r.origen!=='app'){t.ondas=num(r.adicional_ondas_gs)||0;t.recargo=num(r.recargo_gs)||0;if(Array.isArray(r.detalle_personas)&&r.detalle_personas.length)t.detallePersonas=r.detalle_personas}
 else if(nuevo){t.ondas=num(r.adicional_ondas_gs)||0;t.recargo=num(r.recargo_gs)||0}
 // Solo se pisan campos cuando CAMBIARON en la web (así se respetan los cambios hechos en la app). Pagos y notas nunca.
 if(nuevo||prev.estado!==r.estado){const e=r.app_estado&&EST_A2W_R[r.app_estado]===r.estado?r.app_estado:ESTW[r.estado]||'pendiente';if(!(t.estado==='realizada'&&e!=='cancelada'))t.estado=e}
 if(nuevo||prev.inicio!==r.inicio||prev.fp!==r.fecha_preferida||prev.hp!==r.hora_preferida){t.fecha=w.fecha;t.hora=w.hora;if(w.coord){t.aCoordinar=true;t.horaPh=w.hora}else delete t.aCoordinar;
  if(r.inicio&&r.fin)t.dur=Math.round((new Date(r.fin)-new Date(r.inicio))/6e4)}
 if(!t.tel)t.tel=r.cliente_telefono;if(!t.email&&r.cliente_email)t.email=r.cliente_email;
 t.comp=compDe(r);t.web=snapT(r);t._sig=sigT(t);return nuevo}
const snapT=r=>({estado:r.estado,inicio:r.inicio,fp:r.fecha_preferida,hp:r.hora_preferida,actualizado:r.actualizado,pago:r.pago,origen:r.origen});
const snapA=i=>({estado:i.estado,ref:i.referencia,actualizado:i.actualizado,fase:i.app_estado||null,horario:i.horario||'',origen:i.origen,susp:i.suspendida_desde||'',pausa:num(i.pausa_dias),pm:i.pago_metodo||'',mod:i.modalidad||''});
function webAlumna(i,eco){if(borrado('i:'+i.id)||(i.app_id&&DB.borradosApp&&DB.borradosApp[i.app_id]))return false;let a=DB.alumnas.find(x=>x.webId===i.id)||(i.app_id?DB.alumnas.find(x=>x.id===i.app_id):null);
 if(eco){if(a){a.webId=i.id;a.web=snapA(i)}return false}const cid=CURSOS.find(c=>c.id===i.variante_id)?i.variante_id:i.servicio_id,c=CURSOS.find(x=>x.id===cid),prev=a&&a.web||{};const nuevo=!a;
 if(nuevo){a={id:i.app_id||('w-'+i.id),webId:i.id,horario:i.horario||'',nombre:i.cliente_nombre,tel:i.cliente_telefono,email:i.cliente_email||'',curso:cid||'',cursoNombre:i.curso_nombre,inicio:i.fecha_inicio||localPY(i.creado).fecha,
   cuota:i.cuota_gs!=null?num(i.cuota_gs):c?c.precio:0,meses:c?c.meses:1,matricula:i.monto_gs!=null?num(i.monto_gs):(c?c.matricula:0),matPagada:false,cuotas:[],senaP:0,
   notas:i.origen==='app'?(i.notas||''):['Inscripción desde la web · Ref. '+i.referencia,i.notas].filter(Boolean).join('\n')};a.diaVenc=pd(a.inicio).getDate();a.cuotas=c?genCuotas(a):[];DB.alumnas.push(a)}
 if(nuevo&&i.cuotas_pagadas>0)(a.cuotas||[]).slice(0,i.cuotas_pagadas).forEach(q=>{q.pagado=true;q.fp=q.fp||q.venc});
 if(!nuevo&&prev.horario!==undefined&&prev.horario!==(i.horario||''))a.horario=i.horario||'';
 if(nuevo||prev.estado!==i.estado||(prev.fase!==undefined&&prev.fase!==(i.app_estado||null))){a.estado=i.app_estado&&EST_A2W_I[i.app_estado]===i.estado?i.app_estado:ESTI[i.estado]||'pendiente';if(i.estado==='pagada'&&!a.matPagada){a.matPagada=true;a.matFp=i.pagado_en?localPY(i.pagado_en).fecha:today()}}
 {const ws=i.suspendida_desde||'',wp=num(i.pausa_dias);   // 1.11.0 · suspensión hecha en el panel web (o en otro celular)
  if(nuevo?(ws||wp):prev.susp===undefined?(ws||wp):(prev.susp!==ws||prev.pausa!==wp)){a.susp=ws;a.pausaDias=wp;if(a.curso&&(a.cuotas||[]).length)a.cuotas=genCuotas(a)}}
 if(i.modalidad&&(nuevo||prev.mod===undefined?!a.modalidad:prev.mod!==i.modalidad))a.modalidad=i.modalidad;   // 1.14.0 · modalidad cambiada en el panel/aula
 a.efectivo=i.estado==='pendiente'&&i.pago_metodo==='efectivo';   // 1.11.1 · eligió pagar en efectivo al iniciar el curso
 if(!a.tel)a.tel=i.cliente_telefono;if(!a.email)a.email=i.cliente_email||'';
 a.comp=compDe(i);a.web=snapA(i);a._sig=sigA(a);return nuevo}
function importarBandeja(){if(!N||!N.webPeek)return 0;let L;try{L=JSON.parse(N.webPeek())}catch(e){return 0}if(!L.length)return 0;let max=0,n=0;
 for(const it of L){try{if(it.tipo==='e'){window.avisoErrorSync&&avisoErrorSync(it)}else if(it.tipo==='x'){if(webEliminado(it.fila))n++}else if(it.tipo==='c'){cursosWeb(it.fila)}else if(it.eco){if(it.tipo==='r')webTurno(it.fila,true);else webAlumna(it.fila,true);window.trasEco&&trasEco(it)}else{const cf=it.conflicto&&window.antesConflicto?antesConflicto(it):null;if(it.tipo==='r')webTurno(it.fila);else webAlumna(it.fila);if(cf)despuesConflicto(cf);n++}}catch(e){console.log('web import',e)}max=Math.max(max,it.seq)}
 save();N.webAck(String(max));DB.cfg.webLast=Date.now();if(!$('#sheet').classList.contains('hidden'))return n;render();return n}
window.onWebInbox=()=>{const n=importarBandeja();if(n)toast('🌐 '+n+' novedad'+(n>1?'es':'')+' de la web')};
window.onWebSync=r=>{if(r&&r.offline)netBar();if(r&&r.error&&r.error!=='no conectado')console.log('sync',r.error);onWebInbox();if(V==='ajustes'&&$('#sheet').classList.contains('hidden'))render()};
window.abrirWeb=k=>{importarBandeja();const[tp,id]=k.split(':');if(tp==='r'){const t=DB.turnos.find(x=>x.webId===id);if(t){go('clientas');formTurno(JSON.parse(JSON.stringify(t)))}else toast('Actualizando…')}
 else if(tp==='i'){const a=DB.alumnas.find(x=>x.webId===id);if(a){go('alumnas');formAlumna(a)}}};
/* Enlace del comprobante que llega por WhatsApp: /agenda/#comprobante=r:<id> (turno) o i:<id> (inscripción).
   Espera a que la solicitud esté sincronizada y abre su ficha (con "Ver comprobante" y aprobar / rechazar). */
function abrirDesdeEnlace(n){n=n||0;const m=location.hash.match(/^#comprobante=([ri]):([0-9a-f-]{36})$/i);if(!m)return;
 const tp=m[1].toLowerCase(),id=m[2].toLowerCase();try{importarBandeja()}catch(e){}
 if((tp==='r'?DB.turnos:DB.alumnas).some(x=>String(x.webId||'').toLowerCase()===id)){try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}abrirWeb(tp+':'+(tp==='r'?DB.turnos:DB.alumnas).find(x=>String(x.webId||'').toLowerCase()===id).webId);return}
 if(n===0)toast('Buscando la solicitud…');
 if(n<30){try{if(WEB.st().conectado&&enLinea())N.webSync()}catch(e){}setTimeout(()=>abrirDesdeEnlace(n+1),1500)}
 else toast('No encontré esa solicitud: revisá que la agenda esté conectada con la web (Ajustes)')}
addEventListener('hashchange',()=>abrirDesdeEnlace(0));setTimeout(()=>abrirDesdeEnlace(0),1200);
/* ----- Tiempo real (Phoenix, Supabase Realtime) ----- */
/* ----- Sin conexión: la app funciona con los datos guardados; al volver la red sincroniza sola ----- */
function enLinea(){try{if(N&&N.webOnline&&!N.webOnline())return false}catch(e){}return navigator.onLine!==false}
function netBar(){const b=$('#offline');if(b)b.classList.toggle('hidden',enLinea())}
let _syncT=0;function syncYa(){if(!WEB.st().conectado||!enLinea())return;const t=Date.now();if(t-_syncT<3000)return;_syncT=t;N.webSync()}
window.onNet=(on,volvio)=>{netBar();if(on){if(volvio)toast('🌐 Conexión recuperada · sincronizando…');syncYa();rtStart()}else rtStop()};
addEventListener('online',()=>onNet(true,true));addEventListener('offline',()=>onNet(false,false));
window.onWebToken=tok=>{WEB.tokP=false;if(tok)rtStart(tok)};
function rtStart(tk){const s=WEB.st();if(!s.conectado||WEB.ws||!enLinea())return;const tok=tk||N.webToken();
 if(!tok){if(N.webTokenAsync&&!WEB.tokP){WEB.tokP=true;N.webTokenAsync()}return}
 const u=s.url.replace(/^http/,'ws')+'/realtime/v1/websocket?apikey='+encodeURIComponent(s.anon)+'&vsn=1.0.0';let ws;try{ws=new WebSocket(u)}catch(e){return}WEB.ws=ws;
 const send=(topic,event,payload)=>ws.readyState===1&&ws.send(JSON.stringify({topic,event,payload,ref:String(WEB.ref++),join_ref:'1'}));
 ws.onopen=()=>{WEB.retry=0;send('realtime:tania-agenda','phx_join',{config:{broadcast:{self:false},presence:{key:''},postgres_changes:[{event:'*',schema:'public',table:'reservas'}]},access_token:tok});
  WEB.hb=setInterval(()=>{send('phoenix','heartbeat',{});const t=N.webToken();if(t)send('realtime:tania-agenda','access_token',{access_token:t})},25000)};
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}if(Array.isArray(m))m={topic:m[2],event:m[3],payload:m[4]};
  if(m.event==='postgres_changes'){WEB.conectado=true;N.webSync()}else if(m.event==='phx_reply'&&m.payload&&m.payload.status==='ok'&&m.topic!=='phoenix')WEB.conectado=true};
 ws.onclose=()=>{clearInterval(WEB.hb);WEB.ws=null;WEB.conectado=false;if(document.visibilityState!=='hidden'&&WEB.st().conectado&&enLinea()){WEB.retry++;setTimeout(rtStart,Math.min(60000,2000*WEB.retry))}};
 ws.onerror=()=>{try{ws.close()}catch(e){}}}
function rtStop(){clearInterval(WEB.hb);if(WEB.ws){const w=WEB.ws;WEB.ws=null;w.onclose=null;try{w.close()}catch(e){}}}
// Sondeo de respaldo cada 60 s (funciona aunque la tabla no tenga tiempo real; p.ej. cambios de inscripciones).
function pollStart(){clearInterval(WEB.poll);WEB.poll=setInterval(()=>{netBar();if(WEB.st().conectado&&enLinea())N.webSync()},60000)}
window.onWebResume=()=>{onWebInbox();netBar();if(WEB.st().conectado){syncYa();rtStart();pollStart()}};
window.onWebPause=()=>{rtStop();clearInterval(WEB.poll)};
/* ----- Ajustes: bloque "Conectar con la web" ----- */
function webBlock(){if(!N||!N.webStatus)return '';const s=WEB.st();
 if(s.conectado){const nt=DB.turnos.filter(t=>t.webId).length,na=DB.alumnas.filter(a=>a.webId).length;
  return `<div class="grp">Conexión con la web</div><div class="set"><div class="it"><span>🌐 Conectada como<br><small>${esc(s.email)}</small></span><span class="chip ok">Activa</span></div>
  <div class="it"><small style="color:var(--suave)">Las reservas e inscripciones del sitio entran solas a la agenda y te avisan. Lo que cargues, cambies o borres acá se sube solo a la web. ${enLinea()?'Tiempo real '+(WEB.conectado?'✓':'(conectando…)'):'📴 Sin conexión: se sincroniza sola al volver internet'} · última revisión: ${s.last?new Date(s.last).toLocaleString('es-PY'):'—'}<br>Importadas: ${nt} reservas · ${na} alumnas${s.pendientes?`<br>⏳ ${s.pendientes} cambio${s.pendientes>1?'s':''} esperando para enviarse a la web`:''}${s.errores?`<br>⚠️ ${s.errores} cambio${s.errores>1?'s':''} rechazado${s.errores>1?'s':''} por la web (datos inválidos)`:''}</small></div>
  ${N.notifOk&&!N.notifOk()?'<div class="it"><small style="color:var(--bad)">⚠️ Las notificaciones están bloqueadas: activalas en Ajustes de Android › Apps › Tania Agenda.</small></div>':''}</div>
  <button class="btn gold" id="webNow">Revisar ahora</button><button class="btn ghost" id="webOut">Desconectar</button>`}
 return `<div class="grp">Conexión con la web</div><div class="set" style="padding:14px">${s.expirada?'<p style="color:var(--bad);margin:0 0 8px">La sesión venció. Volvé a entrar.</p>':''}
 <small style="color:var(--suave)">Entrá con tu cuenta de administradora del sitio (la misma de /admin/) para recibir aquí las reservas e inscripciones.</small>
 <label class="f">Correo</label><input id="wEm" type="email" autocomplete="username" value="${esc(s.email||'tanialomaqui18@gmail.com')}">
 <label class="f">Contraseña</label><input id="wPw" type="password" autocomplete="current-password">
 <details style="margin-top:10px"><summary style="font-size:12px;color:var(--suave)">Servidor (avanzado)</summary><label class="f">URL</label><input id="wUrl" value="${esc(s.url||'')}"><label class="f">Clave pública (anon)</label><input id="wAnon" value="${esc(s.anon||'')}"></details>
 </div><button class="btn gold" id="webIn">Conectar con la web</button>`}
window.onWebLogin=r=>{const b=$('#webIn');if(b){b.disabled=false;b.textContent='Conectar con la web'}
 if(r.error){toast(r.error);return}toast('Conectada con la web ✓');onWebInbox();rtStart();pollStart();render()};
const _vAjustes=window.vAjustes;window.vAjustes=function(){return webBlock()+_vAjustes()};
$('#view').addEventListener('click',e=>{const x=e.target.closest('#webIn,#webOut,#webNow');if(!x)return;
 if(x.id==='webIn'){const em=$('#wEm').value.trim(),pw=$('#wPw').value;if(!em||!pw)return toast('Completá correo y contraseña');x.disabled=true;x.textContent='Conectando…';N.webLogin($('#wUrl').value,$('#wAnon').value,em,pw)}
 else if(x.id==='webOut'){if(confirm('¿Desconectar de la web? Lo ya importado queda en la app.')){N.webLogout();rtStop();render()}}
 else if(x.id==='webNow'){if(!enLinea())return toast('Sin conexión: se sincroniza sola al volver internet');toast('Revisando…');N.webSync()}});
// Arranque: primero se pinta la agenda guardada; lo de red va después y nunca bloquea.
if(N&&N.webReady){N.webReady();netBar();setTimeout(()=>{try{onWebResume()}catch(e){console.log('web',e)}},50)}

/* ----- 1.3.0 · Sincronización completa app → web -----
   Cada turno y alumna se compara con su última versión enviada (_sig). Si cambió, se encola en Java (Native.webPush,
   persiste sin red) con su id estable de la app (app_id) y la hora del cambio (_mod). La web lo crea/actualiza
   (RPC app_sincronizar, idempotente por app_id) y responde con la fila: la app guarda el webId (vínculo).
   Conflictos: si la web/panel editó la fila después del cambio de la app, gana la web y la app toma su versión.
   Primera vez con 1.3.0: todo lo cargado a mano se sube solo (backfill). */
const EST_A2W_R={pendiente:'pendiente',confirmada:'aprobada',realizada:'pagada',cancelada:'cancelada'};
const EST_A2W_I={pendiente:'pendiente',activa:'pagada',finalizada:'pagada',baja:'cancelada'};
function datosT(t){const s=svc(t.servicio),det=typeof normDetallePersonas==='function'?normDetallePersonas(t.detallePersonas,t.servicio):null,durT=typeof durOcupa==='function'?durOcupa(t):(num(t.dur)||s.dur||60);return{nombre:t.nombre||'',tel:t.tel||'',email:t.email||'',servicio:t.servicio||'',servicio_nombre:t.servicioNombre||s.nombre||'',
 fecha:t.fecha||'',hora:t.hora||'',dur:durT,a_coordinar:sinHora(t),estado:t.estado||'pendiente',precio:num(t.precio),pagado:pagadoT(t),personas:num(t.personas)||1,ondas:num(t.ondas)||0,recargo:num(t.recargo)||0,detalle_personas:det||null,notas:t.notas||'',...(t.origen==='calendario'&&t.calKey?{fuente:'calendario',cal_evento:t.calKey}:{})}}
function datosA(a){const c=cur(a.curso),q=a.cuotas||[],p=prox(a);return{nombre:a.nombre||'',tel:a.tel||'',email:a.email||'',curso:a.curso||'',curso_nombre:a.cursoNombre||c.nombre||'',
 horario:a.horario||'',inicio:a.inicio||'',estado:a.estado||'activa',matricula:num(a.matricula),mat_pagada:!!a.matPagada,cuota:num(a.cuota),mensual:c.tipo==='mensual',
 cuotas_total:q.length,cuotas_pagadas:q.filter(x=>x.pagado).length,deuda:deudaA(a),proximo_venc:p?p.venc:null,notas:a.notas||'',susp:a.susp||'',pausaDias:num(a.pausaDias),...(a.modalidad?{modalidad:a.modalidad}:{})}}
const sigT=t=>JSON.stringify(datosT(t)),sigA=a=>JSON.stringify(datosA(a));
function syncMarcar(){if(!N||!N.webPush)return 0;const L=[],now=Date.now();
 for(const[tp,arr,f]of[['r',DB.turnos,datosT],['i',DB.alumnas,datosA]])for(const x of arr){let d;try{d=f(x)}catch(e){continue}const s=JSON.stringify(d);if(x._sig===s)continue;
  // Ítem que ya vino de la web antes de 1.3.0: se sube con la hora en que la app lo vio (si la web cambió después, gana la web).
  const viejo=x._sig===undefined&&x.webId;x._sig=s;x._mod=viejo?(Date.parse(x.web&&x.web.actualizado)||0):now;
  L.push({tipo:tp,app_id:x.id,web_id:x.webId||null,mod:x._mod,d})}
 if(L.length){try{N.webPush(JSON.stringify(L))}catch(e){}clearTimeout(syncMarcar.t);syncMarcar.t=setTimeout(()=>{_syncT=0;syncYa()},1500)}return L.length}
/** Horarios/cupos que Tania carga en el editor de cursos del panel. */
function cursosWeb(lista){const m={},din=[];const coord=new Set(window.PERF_COORD_IDS||[]);for(const c of lista||[]){if(coord.has(c.id)||c.modo==='a_coordinar'||(c.extra&&c.extra.modo==='a_coordinar'))continue;for(const id of c.ids||[c.id])m[id]={horarios:c.horarios||[],cupo:c.cupo,clases:c.clases||1,curso:c.id};
  // 1.11.0 · cursos nuevos del panel (los que no están en catalogo.js): nombre, cuota mensual, matrícula y meses
  const monto=t=>{const x=/(\d{1,3}(?:\.\d{3})+|\d{4,})/.exec(String(t||''));return x?parseInt(x[1].replace(/\./g,''),10):0};
  const mk=(id,nombre,precioTxt,mat)=>{const mens=/mes/i.test(precioTxt||'')||num(c.meses)>1;let n=num(c.meses);if(!n){const d=/(\d+)\s*mes/i.exec(c.duracion||'');n=d?+d[1]:1}if(!mens)n=1;
   din.push({id,nombre,modalidad:c.duracion||'',tipo:mens?'mensual':'unico',precio:monto(precioTxt),matricula:num(mat),meses:n,sena:num(mat),txt:precioTxt||''})};
  const vs=(c.variantes||[]).filter(v=>v&&v.id);
  if(vs.length)vs.forEach(v=>mk(v.id,(c.nombre||'Curso')+(v.etiqueta?' · '+v.etiqueta:''),v.precio,v.matricula!=null?v.matricula:v.sena));else mk(c.id,c.nombre,c.precio_texto,c.matricula)}
 DB.cfg.cursosWeb=m;DB.cfg.cursosDin=din.filter(d=>!ESTATICOS.has(d.id));aplicarCursosDin();try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(e){}}
const ESTATICOS=new Set(CURSOS.filter(c=>!c.web).map(c=>c.id));
const _save0=save;save=function(){syncMarcar();_save0()};

/* ----- 1.6.0 · Comprobantes de transferencia (subidos por la clienta/alumna en la web) -----
   Estado: 'enviado' | 'verificado' (sincronizado). Abrir: Java pide una URL firmada de 10 min (solo con internet). */
function compDe(f){return f&&(f.comprobante_ruta||f.comprobante_estado)?{ruta:f.comprobante_ruta||null,estado:f.comprobante_estado||null,en:f.comprobante_en||null}:null}
function chipComp(x){const c=x&&x.comp;if(!c)return x&&x.webId&&x.estado==='pendiente'&&!x.curso&&!(x.web&&x.web.origen==='app')?' <span class="chip warn">⏳ Esperando comprobante</span>':'';return c.estado==='verificado'?' <span class="chip ok">✅ Pago verificado</span>':c.estado==='no_recibido'?' <span class="chip warn">💸 Depósito no recibido</span>':c.ruta?' <span class="chip warn">🧾 Comprobante</span>':''}
function bloqueComp(x,tabla){const c=x&&x.comp;if(!x||!x.webId)return '';
 const est=c&&c.estado==='verificado'?'✅ Pago verificado':c&&c.estado==='no_recibido'?'💸 Depósito no recibido':c&&c.ruta?'🧾 Comprobante enviado por la web':'Sin comprobante todavía';
 return `<div class="comp-app"><div><b>${est}</b>${c&&c.en?`<small>${new Date(c.en).toLocaleString('es-PY')}</small>`:''}</div><div class="comp-app-acc">
 ${c&&c.ruta?`<button type="button" class="btn ghost" data-comp-ver="${esc(c.ruta)}">🔍 Ver comprobante</button>`:''}
 ${c&&c.estado==='verificado'?'':`<button type="button" class="btn ghost" data-comp-ok="${tabla}" data-comp-id="${esc(x.webId)}">✅ Pago verificado</button>`}</div></div>`}
document.addEventListener('click',e=>{const v=e.target.closest('[data-comp-ver],[data-comp-ok]');if(!v)return;e.stopPropagation();e.preventDefault();
 if(!enLinea())return toast('📴 Sin conexión: el comprobante se abre con internet');
 if(v.dataset.compVer!==undefined){toast('Abriendo comprobante…');N.webComprobante(v.dataset.compVer)}
 else{v.disabled=true;N.webVerificar(v.dataset.compOk,v.dataset.compId)}},true);
window.onWebComp=r=>{if(r&&r.error)toast(r.error)};
window.onWebVerificado=r=>{if(r&&r.error){toast(r.error);return}toast('✅ Pago verificado');N.webSync()};
window.onWebDeposito=r=>{if(r&&r.error)toast(r.error);else{toast('Marcado como “Depósito no recibido”');N.webSync()}};

/* ----- 1.7.0 · Aprobar y avisar: el mensaje depende del pago (mensajes-aprobacion.js, igual que el panel) -----
   (a) comprobante recibido → agradece, sin datos bancarios · (b) pago verificado → lo confirma · (c) sin comprobante → datos de transferencia.
   El estado del comprobante viene de la sincronización (t.comp); sin internet se usa el último sincronizado. */
function pagoCfg(){try{return JSON.parse(localStorage.getItem('taniaAgenda.pago')||'{}')}catch(e){return{}}}
/* Horarios libres de un día según la agenda (misma función que usa el formulario de la web: turnos + clases). */
const LIBRES={};const RECARGO_GS=50000;
async function horariosLibresDe(x){const k=(x.servicio||'')+'|'+(x.fecha||'');if(LIBRES[k]&&Date.now()-LIBRES[k].t<120000)return LIBRES[k].v;
 try{const s=WEB.st();if(!s||!s.url)return null;const r=await fetch(s.url+'/rest/v1/rpc/horarios_del_dia',{method:'POST',headers:{apikey:s.anon,Authorization:'Bearer '+s.anon,'Content-Type':'application/json'},body:JSON.stringify({p_fecha:x.fecha,p_servicio:x.servicio})});
  if(!r.ok)return null;const v=(await r.json()).filter(h=>h.libre!==false).map(h=>({hora:h.hora,extra:!!h.costo_extra}));LIBRES[k]={t:Date.now(),v};return v}catch(e){return null}}
function libresCache(x){const k=(x.servicio||'')+'|'+(x.fecha||'');return LIBRES[k]?LIBRES[k].v:null}
function msgAprobacion(tipo,x){const c=x.comp||{},P=pagoCfg();
 if(tipo==='r'){const s=svc(x.servicio),total=x.pagoOp==='total',m=total?num(x.precio):(num(x.sena)||num(x.precio));
  return mensajeAprobacion({cert:s.cat==='perfeccionamiento',horariosLibres:sinHora(x)?libresCache(x):null,recargo:gs(RECARGO_GS),mapa:NEGOCIO.mapa||'',direccion:NEGOCIO.direccion||'',tipo:'r',nombre:x.nombre,servicio:(x.servicioNombre||s.nombre)+(x.ondas?' + peinado en ondas (rulos)':''),fecha:x.fecha?fLarga(x.fecha):'a coordinar',hora:sinHora(x)?'a coordinar':x.hora,
   monto:m?gs(m):'a coordinar',pago:total?'el total':'la seña',comprobante_estado:c.estado,comprobante_ruta:c.ruta,plantilla:P.mensaje_aprobacion,datos_pago:P.datos_pago})}
 const cu=cur(x.curso),pf=window.datosCurso1Dia&&datosCurso1Dia(x.curso);return mensajeAprobacion({tipo:'i',nombre:x.nombre,curso:x.cursoNombre||cu.nombre,horario:x.horario||'',monto:num(x.matricula)?gs(num(x.matricula)):'a coordinar',pago:pf?'la reserva del cupo':'la matrícula',
  ...(pf?{perf:pf,mapa:NEGOCIO.mapa||'',direccion:NEGOCIO.direccion||''}:{}),
  comprobante_estado:c.estado,comprobante_ruta:c.ruta,datos_pago:P.datos_pago,efectivo:!!x.efectivo&&x.estado==='pendiente'})}
const MENSAJE_DEPOSITO_DEF='¡Hola {nombre}! 💄 Soy Tania Sanabria. Recibí tu solicitud de *{servicio}* para el *{fecha}* a las *{hora}* y el comprobante que enviaste, ¡gracias!\n\nRevisé mi cuenta y todavía no figura el depósito de *{monto}* ({pago}). ¿Podés confirmar si la transferencia se completó o enviarme de nuevo el comprobante, con el número de transacción si lo tenés a mano?\n\nDatos para transferir:\n{datos_pago}\n\nCuando lo vea acreditado te confirmo tu lugar. ¡Cualquier consulta, escribime!';
function plantillaDeposito(){const p=pagoCfg();return (p.mensaje_deposito&&String(p.mensaje_deposito).trim())||MENSAJE_DEPOSITO_DEF}
function tieneComp(x){const c=x&&x.comp;return !!(c&&(c.ruta||c.estado==='enviado'||c.estado==='no_recibido'||c.estado==='verificado'))}
function msgDeposito(tipo,x){const P=pagoCfg(),c=x.comp||{};
 const fill=(plantilla,v)=>String(plantilla||'').replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m);
 if(tipo==='r'){const s=svc(x.servicio),total=x.pagoOp==='total',m=total?num(x.precio):(num(x.sena)||num(x.precio));
  return fill(plantillaDeposito(),{nombre:(x.nombre||'').split(/\s+/)[0],servicio:x.servicioNombre||s.nombre,fecha:x.fecha?fLarga(x.fecha):'a coordinar',hora:sinHora(x)?'a coordinar':x.hora,monto:m?gs(m):'a coordinar',pago:total?'el total':'la seña',sena:num(x.sena)?gs(num(x.sena)):'a coordinar',precio:num(x.precio)?gs(num(x.precio)):'a coordinar',datos_pago:P.datos_pago||'(te paso los datos de pago por aquí)'})}
 const cu=cur(x.curso);
 return fill(plantillaDeposito(),{nombre:(x.nombre||'').split(/\s+/)[0],servicio:x.cursoNombre||cu.nombre,fecha:x.horario||'a coordinar',hora:x.horario||'a coordinar',monto:num(x.matricula)?gs(num(x.matricula)):'a coordinar',pago:'la matrícula',sena:num(x.matricula)?gs(num(x.matricula)):'a coordinar',precio:num(x.matricula)?gs(num(x.matricula)):'a coordinar',datos_pago:P.datos_pago||'(te paso los datos de pago por aquí)'})}
function btnApr(x,tipo){if(!x||x.estado!=='pendiente')return '';
 return `<button class="btn gold" id="apr">✅ ${tipo==='r'?'Aprobar y avisar':'Aprobar inscripción y avisar'} por WhatsApp</button>`
  +(tieneComp(x)?`<button class="btn ghost" id="dep">💸 No recibí el depósito</button>`:'')
  +(tipo==='r'?`<button class="btn danger" id="rech">❌ Rechazar y avisar por WhatsApp</button>`:'')}
function avisarDeposito(tipo,x){if(!tieneComp(x))return toast('Esta solicitud no tiene comprobante');
 if(!confirm('¿Avisarle a '+(x.nombre||'')+' que todavía no figura el depósito? Se abre WhatsApp con el mensaje. La solicitud sigue pendiente y el horario queda reservado.'))return;
 window.__ultimoMsg=msgDeposito(tipo,x);wa(x.tel,window.__ultimoMsg);
 if(x.comp)x.comp.estado='no_recibido';
 if(enLinea()&&x.webId&&N&&N.webDeposito)N.webDeposito(tipo==='r'?'reservas':'inscripciones',x.webId);
 else toast('WhatsApp listo. Para marcarla en el panel hace falta conexión con la web.');
 toast('Aviso listo en WhatsApp · queda como “Depósito no recibido”')}
const MENSAJE_RECHAZO_DEF='¡Hola {nombre}! Soy Tania Sanabria. Lamentablemente no tengo disponible el turno de *{servicio}* para el *{fecha}* a las *{hora}*. ¿Te puedo ofrecer otro día u horario?';
function msgRechazo(x){const P=pagoCfg(),s=svc(x.servicio),total=x.pagoOp==='total',m=total?num(x.precio):(num(x.sena)||num(x.precio));
 const v={nombre:(x.nombre||'').split(/\s+/)[0],servicio:x.servicioNombre||s.nombre,fecha:x.fecha?fLarga(x.fecha):'a coordinar',hora:sinHora(x)?'a coordinar':x.hora,monto:m?gs(m):'a coordinar',pago:total?'el total':'la seña',sena:num(x.sena)?gs(num(x.sena)):'a coordinar',precio:num(x.precio)?gs(num(x.precio)):'a coordinar',datos_pago:P.datos_pago||''};
 return String((P.mensaje_rechazo&&String(P.mensaje_rechazo).trim())||MENSAJE_RECHAZO_DEF).replace(/\{(\w+)\}/g,(k,n)=>n in v?v[n]:k)}
function rechazarYAvisar(x){if(!confirm('¿Rechazar la solicitud de '+(x.nombre||'')+'? Se libera el horario y se abre WhatsApp con el aviso.'))return false;
 const i=DB.turnos.findIndex(y=>y.id===x.id);x.estado='cancelada';if(i>=0)DB.turnos[i]=x;save();
 window.__ultimoMsg=msgRechazo(x);wa(x.tel,window.__ultimoMsg);toast('Solicitud rechazada ✓ (también en la web)');return true}
async function aprobarYAvisar(tipo,x){if(tipo==='r'&&sinHora(x)&&!libresCache(x))await horariosLibresDe(x);
 const L=tipo==='r'?'turnos':'alumnas';const o=DB[L].find(y=>y.id===x.id)||x;
 if(tipo==='r'){x.estado='confirmada';const i=DB[L].indexOf(o);if(i>=0)DB[L][i]=x;save()}
 window.__ultimoMsg=msgAprobacion(tipo,x);wa(x.tel,window.__ultimoMsg);toast(tipo==='r'?'Turno aprobado ✓':'Mensaje de aprobación listo')}
