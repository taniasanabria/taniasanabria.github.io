'use strict';
const $=s=>document.querySelector(s), N=window.Native||null;
const KEY='taniaAgenda.v1';
let DB=load(); let V='hoy', calM=null, calSel=null, segC='prox', segA='todas', Q='';
function load(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d)return d}catch(e){}return{turnos:[],alumnas:[],cfg:{diasTurno:1,diasTurno2:0,diasCuota:3,hora:'09:00',diaVenc:10}}}
function save(){localStorage.setItem(KEY,JSON.stringify(DB));schedule();calSync(false)}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const gs=n=>'Gs. '+Math.round(n||0).toLocaleString('es-PY').replace(/,/g,'.');
const num=v=>parseInt(String(v||'').replace(/\D/g,''))||0;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>iso(new Date());
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return iso(d)};
const diff=(a,b)=>Math.round((pd(a)-pd(b))/864e5);
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIA=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const fLarga=s=>{const d=pd(s);return DIA[d.getDay()]+' '+d.getDate()+' de '+MES[d.getMonth()]};
const fCorta=s=>{if(!s)return '—';const d=pd(s);return d.getDate()+' '+MES[d.getMonth()].slice(0,3)};
const mins=h=>{const[a,b]=(h||'0:0').split(':').map(Number);return a*60+b};
const hhmm=m=>pad(Math.floor(m/60)%24)+':'+pad(m%60);
const svc=id=>SERVICIOS.find(s=>s.id===id)||(window.svcFijo&&svcFijo(id))||{nombre:'Servicio',cat:'maquillaje',dur:60};
const cur=id=>CURSOS.find(c=>c.id===id)||{nombre:'Curso'};
/** 1.11.0 · Cursos creados por Tania en el panel web: se suman a los de siempre (nombre, cuota, matrícula y meses). */
function aplicarCursosDin(){const L=(DB.cfg&&DB.cfg.cursosDin)||[];for(const c of L){if(!c||!c.id)continue;const i=CURSOS.findIndex(x=>x.id===c.id);if(i<0)CURSOS.push(Object.assign({},c,{web:true}));else if(CURSOS[i].web)CURSOS[i]=Object.assign({},c,{web:true})}}
aplicarCursosDin();
/* Horarios de cursos: texto canónico "Lunes 09:00–11:00" (también se lee el viejo "Martes 18:00"). */
const DIAS_H=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
const sinT=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const BLOQ_H=[['09:00','11:00'],['12:00','14:00'],['16:00','18:00'],['18:00','20:00']];
const HORARIOS_STD=DIAS_H.slice(0,6).flatMap(d=>(d==='Sábado'?BLOQ_H.slice(0,3):BLOQ_H).map(([a,b])=>d+' '+a+'–'+b));
/** → {dia, dow (0=domingo, como getDay), ini, fin} o null */
function leerH(t){const m=String(t||'').trim().match(/^([A-Za-zÁÉÍÓÚáéíóú]+)\.?\s+(\d{1,2}):(\d{2})(?:\s*(?:–|—|-|a)\s*(\d{1,2}):(\d{2}))?/i);if(!m)return null;
 const k=DIAS_H.findIndex(d=>sinT(d)===sinT(m[1]));if(k<0)return null;return{dia:DIAS_H[k],dow:(k+1)%7,ini:m[2].padStart(2,'0')+':'+m[3],fin:m[4]?m[4].padStart(2,'0')+':'+m[5]:''}}
/** Varios días por semana: "Lunes 09:00–11:00; Jueves 16:00–18:00" → ['Lunes 09:00–11:00','Jueves 16:00–18:00'] */
const partesH=t=>String(t||'').split(/\s*;\s*/).filter(Boolean);
/** Clases por semana del curso (lo carga Tania en el panel web; sin dato = 1). */
const clasesCurso=id=>{const m=DB.cfg&&DB.cfg.cursosWeb,n=parseInt(m&&m[id]&&m[id].clases,10);return n>=1&&n<=3?n:1};
const claveH=t=>{const p=leerH(t);return p?p.dia+'|'+p.ini:sinT(t).trim()};
const ordH=t=>{const p=leerH(t);return p?((p.dow+6)%7)*1e4+mins(p.ini):9e4};
/** Horarios del curso cargados en la web; si todavía no hay, los estándar de Tania. */
const horariosWeb=id=>{const m=DB.cfg&&DB.cfg.cursosWeb;return (m&&m[id]&&m[id].horarios)||[]};
const horariosCurso=id=>{const w=horariosWeb(id);return (w.length?w:HORARIOS_STD).slice().sort((a,b)=>ordH(a)-ordH(b))};
/** Clases de un día: alumnas activas/pendientes cuyo horario cae ese día de la semana, agrupadas por curso + horario. */
function clasesDel(f){const dw=pd(f).getDay(),G=new Map(),RCx=window.RC;
 for(const a of DB.alumnas){if(a.estado==='baja'||a.estado==='finalizada'||a.susp||!a.horario)continue;if(a.inicio&&a.inicio>f)continue;
  for(const h of partesH(a.horario)){const p=leerH(h);if(!p||p.dow!==dw)continue;
  const k=a.curso+'|'+p.ini;if(!G.has(k))G.set(k,{curso:a.curso,p,horario:h,al:[],aus:[],f});const g=G.get(k);if(RCx&&RCx.aus(a,f))g.aus.push(a);else g.al.push(a)}}
 // Cursos de un día (Perfeccionamiento y Actualización): aparecen el día del curso, con las inscriptas
 for(const c of (window.CURSOS_1DIA||[])){if(c.fecha!==f)continue;const T=DB.alumnas.filter(a=>a.curso===c.id&&a.estado!=='baja'&&a.estado!=='finalizada');
  G.set('1d|'+c.id,{curso:c.id,p:{ini:c.ini,fin:c.fin,dow:dw},horario:c.fecha,dia1:c,al:T.filter(a=>!(RCx&&RCx.aus(a,f))),aus:T.filter(a=>RCx&&RCx.aus(a,f)),f})}
 // Reagendar una sola clase: la alumna ausente sale de su clase de siempre y aparece el día/hora nuevos (recuperacion.js)
 if(RCx)for(const g of RCx.grupos(f))G.set('rc|'+g.rc.id,g);
 return [...G.values()].filter(g=>g.dia1||g.al.length||g.aus.length).sort((x,y)=>mins(x.p.ini)-mins(y.p.ini))}
function cardClase(g){if(g.rc)return RC.card(g);if(g.dia1)return cardCurso1Dia(g);const c=cur(g.curso);return `<div class="card clase" data-clase="${esc(g.curso)}"><div class="bar" style="background:#9b6bd6"></div><div class="tm"><b>${g.p.ini}</b><small>${g.p.fin?'a '+g.p.fin:'clase'}</small></div>
 <div class="bd"><b>🎓 ${esc(c.nombre||'Curso')}</b><p>${g.al.map(a=>`<button type="button" class="alu" data-a="${a.id}">${esc(a.nombre.split(/\s+/).slice(0,2).join(' '))}</button>`).join(' ')}</p>${window.RC?RC.extra(g):''}</div><div class="rt"><small>Alumnas</small><div class="money">${g.al.length}</div></div></div>`}
function cardCurso1Dia(g){const c=g.dia1;return `<div class="card clase" data-clase="${esc(g.curso)}"><div class="bar" style="background:#c9a24a"></div><div class="tm"><b>${g.p.ini}</b><small>a ${g.p.fin}</small></div>
 <div class="bd"><b>🎓 ${esc(c.nombre)}</b><p><small>Curso de un día · con certificado · ${g.al.length} de ${c.cupo} cupos</small></p><p>${g.al.map(a=>`<button type="button" class="alu" data-a="${a.id}">${esc(a.nombre.split(/\s+/).slice(0,2).join(' '))}</button>`).join(' ')}</p>${window.RC?RC.extra(g):''}</div><div class="rt"><small>Inscriptas</small><div class="money">${g.al.length}</div></div></div>`}
const cat=id=>CATEGORIAS.find(c=>c.id===id)||CATEGORIAS[0];
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),2200)}
function telWa(t){let d=String(t||'').replace(/\D/g,'');if(d.startsWith('595'))return d;if(d.startsWith('0'))d=d.slice(1);return '595'+d}
function wa(tel,txt){const p=telWa(tel);if(N)N.whatsapp(p,txt);else window.open('https://wa.me/'+p+'?text='+encodeURIComponent(txt))}
const nom1=n=>String(n||'').trim().split(/\s+/)[0];

/* ---------- Turnos (clientas) ---------- */
const pagadoT=t=>(t.pagos||[]).reduce((a,p)=>a+num(p.monto),0);
const saldoT=t=>Math.max(0,num(t.precio)-pagadoT(t));
function estadoPago(t){const p=pagadoT(t);if(p>=num(t.precio)&&num(t.precio)>0)return['Pagado','ok'];if(p>=num(t.sena)&&p>0)return['Seña ok','warn'];if(p>0)return['Seña parcial','warn'];return['Sin seña','bad']}
const ESTT={pendiente:['Pendiente','warn'],confirmada:['Confirmada','ok'],realizada:['Concluido','ok'],cancelada:['Cancelada','bad']};
const activos=()=>DB.turnos.filter(t=>t.estado!=='cancelada');
/** t191u + t197u/t198u · Maquillaje ocupa 30 min por persona sin peinado y 60 min (1 h) con peinado.
 *  Si hay detallePersonas (2+ personas o distintos servicios), se suma la duracion de todas.
 *  Estetica/eventos y cursos de perfeccionamiento siguen ocupando su duracion real. */
const BLOQUE_MAQUILLAJE_MIN=30;
const ONDAS_GS=130000;
function fmtDurMin(m){const n=Math.max(0,Math.round(Number(m)||0)),h=Math.floor(n/60),r=n%60;return !h?n+' min':(r?h+' h '+r+' min':h+' h')}
function durHM(m){const n=Math.max(0,Math.round(Number(m)||0));return{h:Math.floor(n/60),m:n%60}}
function esMaquillajeSvc(id){if(!id)return false;const s=svc(id);return !!s&&s.cat==='maquillaje'&&!s.curso1d}
function esMaquillajeTurno(t){if(!t||!t.servicio)return false;return esMaquillajeSvc(t.servicio)}
function normDetallePersonas(det,defSvc){if(!Array.isArray(det)||!det.length)return null;
 return det.map(it=>{const sid=(it&&it.servicio_id)||defSvc||'maquillaje-social',s=svc(sid),cant=Math.max(1,Math.min(500,num(it&&it.cantidad)||1)),ondas=!!(it&&it.ondas)&&s.cat!=='academia';
  const esMaq=esMaquillajeSvc(sid),durUnit=esMaq?(ondas?60:30):(num(s.dur)||60)+(ondas?30:0),pUnit=num(s.precio),sUnit=num(s.sena),oUnit=ondas?ONDAS_GS:0;
  return{servicio_id:sid,nombre:s.nombre,cantidad:cant,ondas,precio_unit:pUnit,sena_unit:sUnit,ondas_gs:oUnit,dur_min:durUnit}})}
function calcMultipersona(t){const s=svc(t&&t.servicio),rec=num(t&&t.recargo),det=normDetallePersonas(t&&t.detallePersonas,t&&t.servicio);
 if(det){let personas=0,dur=0,base=0,ondas=0,sena=0;const partes=[];
  det.forEach(it=>{personas+=it.cantidad;dur+=it.cantidad*it.dur_min;base+=it.cantidad*it.precio_unit;ondas+=it.cantidad*it.ondas_gs;sena+=it.cantidad*it.sena_unit;
   partes.push((it.cantidad>1?it.cantidad+'× ':'')+it.nombre+(it.ondas?' + peinado':''))});
  const resumen=personas>1||det.length>1?(personas+' personas: '+partes.join(' + ')):(partes[0]||s.nombre);
  return{personas,dur,base,ondas,sena,total:base+ondas+rec,det,resumen}}
 if(esMaquillajeTurno(t)){const cant=Math.max(1,Math.min(500,num(t&&t.personas)||1)),conO=num(t&&t.ondas)>0||t&&t.ondas===true;
  const dur=cant*(conO?60:30),base=num(s.precio)*cant,ondas=conO?ONDAS_GS*cant:0,sena=num(s.sena)*cant;
  const resumen=cant>1?(cant+' personas: '+s.nombre+(conO?' + peinado':'')):(s.nombre+(conO?' + peinado':''));
  return{personas:cant,dur,base,ondas,sena,total:base+ondas+rec,det:null,resumen}}
 const d=num(t&&t.dur)||num(s.dur)||60,conO=num(t&&t.ondas)>0||t&&t.ondas===true,ondas=conO&&s.cat!=='academia'?ONDAS_GS:0;
 const base=s.porHora?num(s.precio)*Math.max(1,Math.round(d/60)):num(s.precio);
 return{personas:Math.max(1,num(t&&t.personas)||1),dur:d,base,ondas,sena:num(s.sena),total:base+ondas+rec,det:null,resumen:s.nombre+(conO?' + peinado':'')}}
function durOcupa(t){if(!t)return 60;const det=normDetallePersonas(t.detallePersonas,t.servicio);
 if(det)return Math.max(30,det.reduce((a,it)=>a+it.cantidad*it.dur_min,0));
 if(esMaquillajeTurno(t)){const cant=Math.max(1,Math.min(500,num(t.personas)||1));return cant*((num(t.ondas)>0||t.ondas===true)?60:BLOQUE_MAQUILLAJE_MIN)}
 return num(t.dur)||60}
function conflictos(t){const a=mins(t.hora),b=a+durOcupa(t);return activos().filter(o=>o.id!==t.id&&o.fecha===t.fecha&&mins(o.hora)<b&&a<mins(o.hora)+durOcupa(o))}
/** t135u · Clases presenciales que chocan con [hora, hora+dur) ese día (las virtuales no ocupan horario). */
function clasesChoque(t){if(!t.fecha||!t.hora)return[];const a=mins(t.hora),b=a+durOcupa(t);
 return clasesDel(t.fecha).map(g=>({g,al:g.al.filter(x=>x.modalidad!=='virtual')})).filter(x=>x.al.length).map(({g,al})=>{const i=mins(g.p.ini),fi=g.p.fin?mins(g.p.fin):i+120;
  return{clase:true,id:'clase|'+g.curso+'|'+g.p.ini,nombre:'Clase de '+cur(g.curso).nombre+' ('+al.length+' alumna'+(al.length>1?'s':'')+')',hora:g.p.ini,hasta:g.p.fin||'',i,fi}}).filter(o=>o.i<b&&a<o.fi)}
/** Lista corta de lo ocupado ese día (para elegir hora sin chocar). */
function ocupDia(t){const L=activos().filter(o=>o.id!==t.id&&o.fecha===t.fecha&&o.hora&&!(typeof sinHora==='function'&&sinHora(o))).map(o=>({i:mins(o.hora),txt:o.hora+'–'+hm(mins(o.hora)+durOcupa(o))+' '+esc(o.nombre)}))
  .concat(clasesDel(t.fecha).filter(g=>g.al.some(x=>x.modalidad!=='virtual')).map(g=>({i:mins(g.p.ini),txt:g.p.ini+(g.p.fin?'–'+g.p.fin:'')+' 🎓 '+esc(cur(g.curso).nombre)}))).sort((x,y)=>x.i-y.i);
 return L.length?`<div class="ocup-dia"><b>Ocupado ese día:</b> ${L.map(x=>x.txt).join(' · ')}</div>`:''}
const hm=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
/** Todo lo que ocupa ese horario: turnos + clases. */
const choques=t=>conflictos(t).concat(clasesChoque(t));
function fueraHorario(f,h,dur){const d=pd(f).getDay(),r=NEGOCIO.horario[d];if(!r)return 'Domingo: solo con turno previo y costo adicional.';if(mins(h)<mins(r[0])||mins(h)+dur>mins(r[1]))return 'Fuera del horario habitual ('+r[0]+'–'+r[1]+'): aplica costo adicional.';return ''}
function msgTurno(t){const s=svc(t.servicio),c=calcMultipersona(t),lbl=(t.detallePersonas&&t.detallePersonas.length||num(t.personas)>1)?c.resumen:(s.nombre+(t.ondas?' + peinado en ondas':''));return `¡Hola ${nom1(t.nombre)}! 💄 Soy Tania Sanabria. Te recuerdo tu turno de *${lbl}* el *${fLarga(t.fecha)}* a las *${t.hora} hs*.\n📍 ${NEGOCIO.direccion}.`+(NEGOCIO.mapa?`\n🗺️ Ubicación: ${NEGOCIO.mapa}`:'')+`\nRecordá venir con el rostro limpio. 10 min de tolerancia. ¡Te espero! ✨`}

/* ---------- Alumnas ---------- */
function genCuotas(a){const c=cur(a.curso);const out=[];const n=c.tipo==='mensual'?num(a.meses||c.meses):1;const d0=pd(a.inicio);const dia=c.tipo==='mensual'?(num(a.diaVenc)||d0.getDate()):d0.getDate();
 for(let i=0;i<n;i++){const d=new Date(d0.getFullYear(),d0.getMonth()+i,1);const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();const v=new Date(d.getFullYear(),d.getMonth(),Math.min(dia,last));
  const prev=(a.cuotas||[])[i];if(prev&&prev.pagado){out.push(prev);continue}out.push({mes:iso(d).slice(0,7),venc:num(a.pausaDias)?addD(iso(v),num(a.pausaDias)):iso(v),monto:num(a.cuota),pagado:false,fp:''})}
 return out}
const deudaA=a=>(a.cuotas||[]).filter(q=>!q.pagado).reduce((s,q)=>s+num(q.monto),0)+(!a.matPagada?num(a.matricula):0);
const vencidas=a=>a.susp?[]:(a.cuotas||[]).filter(q=>!q.pagado&&q.venc<today());
const suspendida=a=>!!(a&&a.susp&&a.estado!=='baja');
const prox=a=>(a.cuotas||[]).find(q=>!q.pagado);
const mesTxt=m=>{const[y,mm]=m.split('-');return MES[mm-1]+' '+y};
function msgCuota(a,q){const c=cur(a.curso);const v=vencidas(a);return `¡Hola ${nom1(a.nombre)}! ✨ Soy Tania Sanabria, de la Academia. Te recuerdo `+(v.length?`que tenés pendiente la cuota de *${v.map(x=>mesTxt(x.mes)).join(', ')}* del curso *${c.nombre}* (total ${gs(v.reduce((s,x)=>s+num(x.monto),0))}).`:`que la cuota de *${mesTxt(q.mes)}* del curso *${c.nombre}* (${gs(q.monto)}) vence el *${fLarga(q.venc)}*.`)+`\nPodés abonar por transferencia o QR y enviarme el comprobante por aquí. ¡Gracias! 💛`}

/* ---------- Recordatorios nativos ---------- */
function hash(s){let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))|0;return Math.abs(h)%2000000000}
function schedule(){const c=DB.cfg,L=[],[hh,mm]=c.hora.split(':').map(Number);
 const at=(f,n)=>{const d=pd(addD(f,-n));d.setHours(hh,mm,0,0);return d.getTime()};
 activos().filter(t=>t.estado!=='realizada'&&!(typeof sinHora==='function'&&sinHora(t))).forEach(t=>{const s=svc(t.servicio);
  [num(c.diasTurno),num(c.diasTurno2)].filter((x,i)=>i===0||x>0).forEach((n,i)=>{L.push({id:hash(t.id+'t'+i),at:at(t.fecha,n),title:'💄 Turno '+(n===0?'hoy':n===1?'mañana':'en '+n+' días')+' · '+t.hora,body:t.nombre+' — '+s.nombre+(saldoT(t)?' · Saldo '+gs(saldoT(t)):'')})});
  const d=pd(t.fecha);d.setHours(...t.hora.split(':').map(Number));d.setMinutes(d.getMinutes()-60);L.push({id:hash(t.id+'h'),at:d.getTime(),title:'⏰ En 1 hora: '+t.nombre,body:s.nombre+' a las '+t.hora})});
 DB.alumnas.filter(a=>a.estado!=='baja'&&!a.susp).forEach(a=>(a.cuotas||[]).forEach((q,i)=>{if(q.pagado)return;
  L.push({id:hash(a.id+'c'+i),at:at(q.venc,num(c.diasCuota)),title:'🎓 Vence cuota de '+a.nombre,body:cur(a.curso).nombre+' · '+mesTxt(q.mes)+' · '+gs(q.monto)+' — vence '+fCorta(q.venc)});
  L.push({id:hash(a.id+'v'+i),at:at(q.venc,-1),title:'⚠️ Cuota vencida: '+a.nombre,body:cur(a.curso).nombre+' · '+mesTxt(q.mes)+' · '+gs(q.monto)})}));
 if(window.RC)try{L.push(...RC.recordatorios())}catch(e){}
 if(N)try{N.schedule(JSON.stringify(L))}catch(e){}return L.length}

/* ---------- Calendario compartido (Google) ---------- */
function calItems(){const c=DB.cfg,L=[],[hh,mm]=c.hora.split(':').map(Number);
 const remAt=(f,n,start)=>Math.max(0,Math.round((start-(()=>{const d=pd(addD(f,-n));d.setHours(hh,mm,0,0);return d.getTime()})())/60000));
 activos().filter(t=>!t.calKey&&!(typeof sinHora==='function'&&sinHora(t))).forEach(t=>{const s=svc(t.servicio),d=pd(t.fecha);d.setHours(...t.hora.split(':').map(Number));const st=d.getTime(),sal=saldoT(t);
  const rem=[60,remAt(t.fecha,num(c.diasTurno),st)];if(num(c.diasTurno2))rem.push(remAt(t.fecha,num(c.diasTurno2),st));
  L.push({key:'t:'+t.id,title:'💄 '+s.nombre+' · '+t.nombre,start:st,end:st+num(t.dur||60)*60000,rem:[...new Set(rem)],
   desc:`Clienta: ${t.nombre}\nTel: ${t.tel||''}\nServicio: ${s.nombre} (${cat(s.cat).titulo})\nEstado: ${(ESTT[t.estado]||ESTT.pendiente)[0]}\nTotal: ${gs(t.precio)} · Pagado: ${gs(pagadoT(t))} · Saldo: ${gs(sal)}${t.personas>1?'\nPersonas: '+t.personas:''}${t.notas?'\nNotas: '+t.notas:''}\n— Tania Agenda`})});
 DB.alumnas.filter(a=>a.estado!=='baja'&&!a.susp).forEach(a=>(a.cuotas||[]).forEach((q,i)=>{if(q.pagado)return;const d=pd(q.venc);d.setHours(hh,mm,0,0);const st=d.getTime();
  L.push({key:'c:'+a.id+':'+i,title:'🎓 Cuota '+mesTxt(q.mes)+' · '+a.nombre,start:st,end:st+30*60000,rem:[...new Set([0,num(c.diasCuota)*1440])],
   desc:`Alumna: ${a.nombre}\nTel: ${a.tel||''}\nCurso: ${cur(a.curso).nombre}\nCuota: ${gs(q.monto)} — vence ${fLarga(q.venc)}\nDeuda total: ${gs(deudaA(a))}\n— Tania Agenda`})}));
 if(window.RC)try{L.push(...RC.calItems())}catch(e){}
 return L}
/* 1.15.0 · UN solo evento por turno/cuota: el servidor dice cuál es el calendario compartido y qué celular escribe en él;
   los demás celulares no crean nada y todos quitan las copias viejas de la app en otros calendarios (nunca lo escrito a mano). */
let calT=null;
function calSync(report,elegir){const c=DB.cfg;if(!N||!N.calSync)return;if(!N.calOk()){if(report&&c.calOn)N.calAsk();return}
 clearTimeout(calT);calT=setTimeout(()=>{const on=!!(c.calOn&&c.calId);N.calSync(JSON.stringify({cal:String(c.calId||''),on,elegir:!!elegir}),JSON.stringify(on?calItems():[]),!!report)},report?0:2500)}
window.onCalSync=(r,report)=>{if(r.error){if(report)toast('Calendario: '+r.error);return}const c=DB.cfg;c.calLast=new Date().toLocaleString('es-PY');
 c.calInfo={cal:r.cal||'',soy:!!r.soy,tengo:!!r.tengo,escritor:r.escritor||'',offline:!!r.offline};if(c.calOn&&r.calLocal!=null&&String(r.calLocal)!==String(c.calId))c.calId=String(r.calLocal);
 localStorage.setItem(KEY,JSON.stringify(DB));const lim=(r.limpiados||0)+(r.borrados||0);
 if(report)toast(r.soy?`Calendario ✓ ${r.nuevos} nuevos · ${r.actualizados} actualizados · ${lim} duplicados quitados`:`Calendario ✓ ${r.tengo?'lo escribe el otro celular':'este celular no tiene “'+(r.cal||'el calendario compartido')+'”'}${r.limpiados?' · '+r.limpiados+' copias viejas quitadas':''}`);
 else if(lim>3)toast(`Calendario ordenado: ${lim} eventos repetidos quitados ✓`);if(V==='ajustes')render()};
window.onCalPerm=()=>{if(V==='ajustes')render();if(N.calOk())toast('Permiso de calendario concedido ✓');else toast('Sin permiso de calendario')};
function calBlock(){const c=DB.cfg;if(!N||!N.calList)return '<div class="set"><div class="it"><small>Disponible en la app Android.</small></div></div>';
 const ok=N.calOk();let cals=[];if(ok)try{cals=JSON.parse(N.calList())}catch(e){}
 const g=cals.filter(k=>/google/i.test(k.type));const list=(g.length?g:cals);
 return `<div class="set"><div class="it"><span>Sincronizar con calendario<br><small style="color:var(--suave)">Lo que cargás aparece en el calendario compartido y notifica a ambos teléfonos.</small></span><input type="checkbox" id="calOn" ${c.calOn?'checked':''} style="width:22px;height:22px"></div>
 ${!ok?'<div class="it"><button class="tg no" id="calPerm">Dar permiso de calendario</button></div>':`<div class="it"><span>Calendario</span><select id="calSel" style="max-width:60%"><option value="">— Elegir —</option>${list.map(k=>`<option value="${k.id}" ${String(c.calId)===String(k.id)?'selected':''}>${esc(k.name)} (${esc(k.account)})</option>`).join('')}</select></div>`}
 <div class="it"><small style="color:var(--suave)">Elegí el calendario <b>“Agenda Tania”</b> de Google que compartiste con tu señora (con permiso para “hacer cambios”). ${c.calLast?'Última sincronización: '+esc(c.calLast):''}</small></div>
 ${c.calOn&&c.calInfo?`<div class="it"><small>${c.calInfo.soy?'✅ Este celular escribe los eventos en <b>'+esc(c.calInfo.cal)+'</b> (uno solo por turno y por cuota).':c.calInfo.tengo?'👀 Los eventos de <b>'+esc(c.calInfo.cal)+'</b> los escribe el otro celular'+(c.calInfo.escritor?' ('+esc(c.calInfo.escritor)+')':'')+'; acá se ven por Google Calendar y no se duplican.':'⚠️ Este celular no tiene el calendario compartido <b>'+esc(c.calInfo.cal||'Agenda Tania')+'</b>: agregá esa cuenta o pedile a quien lo comparte que te dé permiso.'}</small></div>`:''}</div>
 <button class="btn gold" id="calNow">Sincronizar todo ahora</button>${c.calId?'<button class="btn danger" id="calDel">Quitar eventos de la app del calendario</button>':''}`}
/* ---------- Render ---------- */
const TT={hoy:'Hoy',agenda:'Agenda',clientas:'Clientas',alumnas:'Alumnas',ajustes:'Ajustes'};
function go(v){V=v;document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));$('#ttl').textContent=TT[v];$('#fab').classList.toggle('hidden',v==='ajustes');render();scrollTo(0,0)}
let _renderHtml=null,_renderV=null;
/* 2026-12-14 · Si la vista queda igual, no se vuelve a pintar: así un toque no se pierde porque la sincronización reemplazó la tarjeta justo entre apoyar y levantar el dedo. */
function render(){const h=({hoy:vHoy,agenda:vAgenda,clientas:vClientas,alumnas:vAlumnas,ajustes:vAjustes})[V]();const v=$('#view');
 if(h===_renderHtml&&V===_renderV&&v.childNodes.length)return;_renderHtml=h;_renderV=V;v.innerHTML=h}
function renderForzar(){_renderHtml=null;render()}
function cardT(t,showDate){const s=svc(t.servicio),c=cat(s.cat),[ep,ec]=estadoPago(t),[et,etc]=ESTT[t.estado]||ESTT.pendiente,sal=saldoT(t),late=t.fecha<today()&&sal>0&&t.estado!=='cancelada',durM=durOcupa(t),pers=Math.max(1,num(t.personas)||1);
 const det=normDetallePersonas(t.detallePersonas,t.servicio);
 const srvTxt=det&&det.length>1?det.map(x=>(x.cantidad>1?x.cantidad+'× ':'')+x.nombre+(x.ondas?' + peinado':'')).join(' · '):(SERVICIOS.find(x=>x.id===t.servicio)?s.nombre:(t.servicioNombre||s.nombre))+(num(t.ondas)>0&&!det?' + peinado':'');
 return `<div class="card ${late?'over':''}" data-t="${t.id}"><div class="bar" style="background:${c.color}"></div><div class="tm">${typeof sinHora==='function'&&sinHora(t)?'<b style="font-size:12px;line-height:1.1">A coor-<br>dinar</b>':'<b>'+t.hora+'</b>'}<small>${showDate?fCorta(t.fecha):fmtDurMin(durM)}</small></div>
 <div class="bd"><b>${esc(t.nombre)}</b><p>${esc(srvTxt)}</p><p style="margin-top:5px"><span class="chip ${etc}">${et}</span> <span class="chip ${ec}">${ep}</span>${pers>1?' <span class="chip">👥 '+pers+' pers.</span>':''}${t.webId?' <span class="chip">🌐 Web</span>':''}${typeof chipComp==='function'?chipComp(t):''}</p></div>
 <div class="rt">${sal?`<small>Saldo</small><div class="money">${gs(sal)}</div>`:'<span class="chip ok">✓</span>'}</div>
 <button class="wa" data-wat="${t.id}" aria-label="WhatsApp">✆</button></div>`}
/** 1.14.0 · Modalidad: 'presencial' (en la academia) o 'virtual' (aula online). Sin dato → la de la web, si no presencial. */
const modA=a=>a.modalidad||(a.web&&a.web.mod)||'presencial';
function cardA(a){const c=cur(a.curso),v=vencidas(a),p=prox(a),tot=(a.cuotas||[]).length,pg=(a.cuotas||[]).filter(q=>q.pagado).length,dd=deudaA(a);
 return `<div class="card ${v.length?'over':''}" data-a="${a.id}"><div class="bar" style="background:${v.length?'var(--bad)':'#9b6bd6'}"></div><div class="bd"><b>${esc(a.nombre)}</b><p>${esc(c.nombre)}</p>${a.horario?`<p class="hor">🕒 ${partesH(a.horario).map(esc).join('<br>🕒 ')}</p>`:'<p class="hor sin">🕒 Sin horario asignado</p>'}
 <p style="margin-top:5px">${a.susp&&a.estado!=='baja'?'<span class="chip pausa">⏸ Suspendida</span> ':''}${a.efectivo&&!a.matPagada&&a.estado!=='baja'?'<span class="chip efec">💵 Efectivo al inicio</span> ':''}${a.susp?'':v.length?`<span class="chip bad">${v.length} cuota${v.length>1?'s':''} vencida${v.length>1?'s':''}</span>`:p?`<span class="chip warn">Vence ${fCorta(p.venc)}</span>`:'<span class="chip ok">Al día</span>'} ${!a.matPagada&&num(a.matricula)?'<span class="chip bad">Matrícula</span>':''} ${a.estado==='baja'?'<span class="chip mut">Baja</span>':''}${modA(a)==='virtual'?' <span class="chip mod-v">💻 Aula virtual</span>':' <span class="chip mod-p">🏫 Presencial</span>'}${a.webId?(a.web&&a.web.origen==='app'?' <span class="chip">☁️ En la web</span>':' <span class="chip">🌐 Web</span>'):''}${typeof chipComp==='function'?chipComp(a):''}</p>
 <div class="prog"><i style="width:${tot?pg/tot*100:0}%"></i></div><p>${pg}/${tot} pagadas</p></div><div class="rt">${dd?`<small>Debe</small><div class="money">${gs(dd)}</div>`:''}</div><button class="wa" data-waa="${a.id}">✆</button></div>`}
function vHoy(){const h=today(),hoyT=activos().filter(t=>t.fecha===h).sort((a,b)=>a.hora.localeCompare(b.hora));
 const sem=activos().filter(t=>t.fecha>h&&t.fecha<=addD(h,7)).sort((a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora));
 const venc=DB.alumnas.filter(a=>a.estado!=='baja'&&vencidas(a).length);
 const proxC=DB.alumnas.filter(a=>a.estado!=='baja'&&!a.susp&&!vencidas(a).length&&prox(a)&&prox(a).venc<=addD(h,num(DB.cfg.diasCuota)+4));
 const deben=activos().filter(t=>t.fecha<h&&saldoT(t)>0);
 const m=h.slice(0,7);const ing=DB.turnos.reduce((s,t)=>s+(t.pagos||[]).filter(p=>(p.fecha||'').startsWith(m)).reduce((a,p)=>a+num(p.monto),0),0)+DB.alumnas.reduce((s,a)=>s+(a.cuotas||[]).filter(q=>q.pagado&&(q.fp||'').startsWith(m)).reduce((x,q)=>x+num(q.monto),0)+(a.matPagada&&(a.matFp||'').startsWith(m)?num(a.matricula):0),0);
 const porCobrar=activos().reduce((s,t)=>s+saldoT(t),0)+DB.alumnas.filter(a=>a.estado!=='baja'&&!a.susp).reduce((s,a)=>s+vencidas(a).reduce((x,q)=>x+num(q.monto),0),0);
 return `<div class="hero"><div class="d">${fLarga(h)}</div><h2>${saludo()}, Tania ✨</h2><div class="kpis"><div class="kpi"><b>${hoyT.length}</b><span>turnos hoy${clasesDel(h).length?' · '+clasesDel(h).length+' clase'+(clasesDel(h).length>1?'s':''):''}</span></div><div class="kpi"><b>${(ing/1e6).toFixed(ing>=1e7?0:1)}M</b><span>cobrado en ${MES[new Date().getMonth()]}</span></div><div class="kpi"><b>${(porCobrar/1e6).toFixed(1)}M</b><span>por cobrar</span></div></div></div>
 <div class="sec"><h3>Turnos de hoy</h3><a data-go="agenda">Ver agenda ›</a></div>${hoyT.map(t=>cardT(t)).join('')||'<div class="empty">No hay turnos para hoy. Tocá ＋ para agendar.</div>'}
 ${(()=>{const cl=clasesDel(h);return cl.length?'<div class="sec"><h3>🎓 Clases de hoy</h3></div>'+cl.map(cardClase).join(''):''})()}
 ${venc.length?`<div class="sec"><h3>⚠️ Cuotas vencidas</h3></div>`+venc.map(cardA).join(''):''}
 ${deben.length?`<div class="sec"><h3>Saldos pendientes de clientas</h3></div>`+deben.map(t=>cardT(t,1)).join(''):''}
 <div class="sec"><h3>Próximos 7 días</h3></div>${sem.map(t=>cardT(t,1)).join('')||'<div class="empty">Sin turnos en la semana.</div>'}
 ${proxC.length?`<div class="sec"><h3>Cuotas por vencer</h3></div>`+proxC.map(cardA).join(''):''}`}
function saludo(){const h=new Date().getHours();return h<12?'Buen día':h<19?'Buenas tardes':'Buenas noches'}
function vAgenda(){const h=today();calSel=calSel||h;const m=calM||h.slice(0,7);calM=m;const[y,mo]=m.split('-').map(Number);const first=new Date(y,mo-1,1);let st=(first.getDay()+6)%7;
 let cells='';['L','M','M','J','V','S','D'].forEach(d=>cells+=`<div class="wd">${d}</div>`);
 for(let i=0;i<42;i++){const d=new Date(y,mo-1,1-st+i),s=iso(d);if(i>=35&&d.getMonth()!==mo-1)break;const nt=activos().filter(t=>t.fecha===s).length,nv=DB.alumnas.some(a=>a.estado!=='baja'&&(a.cuotas||[]).some(q=>!q.pagado&&q.venc===s)),nc=d.getMonth()===mo-1&&clasesDel(s).length>0;
  cells+=`<div class="dy ${d.getMonth()!==mo-1?'o':''} ${s===h?'t':''} ${s===calSel?'s':''}" data-day="${s}">${d.getDate()}<div class="dots">${'<i></i>'.repeat(Math.min(nt,3))}${nc?'<i class="c"></i>':''}${nv?'<i class="v"></i>':''}</div></div>`}
 const L=activos().filter(t=>t.fecha===calSel).sort((a,b)=>a.hora.localeCompare(b.hora));
 const C=[];DB.alumnas.forEach(a=>(a.cuotas||[]).forEach(q=>{if(!q.pagado&&q.venc===calSel)C.push(a)}));
 return `<div class="cal"><div class="calh"><button data-mv="-1">‹</button><h3>${MES[mo-1]} ${y}</h3><button data-mv="1">›</button></div><div class="grid">${cells}</div></div>
 <div class="sec"><h3 style="text-transform:capitalize">${fLarga(calSel)}</h3><a data-newday="${calSel}">＋ Agregar</a></div>${(()=>{const cl=clasesDel(calSel),X=L.map(t=>[t.hora,cardT(t)]).concat(cl.map(g=>[g.p.ini,cardClase(g)])).sort((a,b)=>a[0].localeCompare(b[0]));return X.map(x=>x[1]).join('')||(C.length?'':`<div class="empty dia-libre">Día libre. ¿Qué querés agregar?<div class="dia-acc"><button class="btn gold" data-nt="${calSel}">💄 Reservar turno</button><button class="btn ghost" data-na="${calSel}">🎓 Nueva alumna</button></div></div>`)})()}
 ${C.length?'<div class="sec"><h3>Vencimientos de cuotas</h3></div>'+C.map(cardA).join(''):''}`}
function match(o,extra){if(!Q)return true;return (o.nombre+' '+o.tel+' '+(o.email||'')+' '+extra).toLowerCase().includes(Q.toLowerCase())}
function vClientas(){const h=today();let L=DB.turnos.filter(t=>match(t,svc(t.servicio).nombre));
 if(segC==='prox')L=L.filter(t=>t.fecha>=h&&t.estado!=='cancelada').sort((a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora));
 else if(segC==='saldo')L=L.filter(t=>saldoT(t)>0&&t.estado!=='cancelada').sort((a,b)=>a.fecha.localeCompare(b.fecha));
 else L=L.sort((a,b)=>(b.fecha+b.hora).localeCompare(a.fecha+a.hora));
 const byCat=CATEGORIAS.filter(c=>!c.esCurso).map(c=>[c,L.filter(t=>svc(t.servicio).cat===c.id)]).filter(x=>x[1].length);
 return `<div class="seg">${[['prox','Próximos'],['saldo','Con saldo'],['todos','Historial']].map(([k,l])=>`<button data-segc="${k}" class="${segC===k?'on':''}">${l}</button>`).join('')}</div>
 ${byCat.map(([c,l])=>`<div class="grp" style="color:${c.color}">${c.titulo} · ${l.length}</div>`+l.map(t=>cardT(t,1)).join('')).join('')||'<div class="empty">Sin turnos'+(Q?' para “'+esc(Q)+'”':'')+'.</div>'}`}
function vAlumnas(){let L=DB.alumnas.filter(a=>match(a,cur(a.curso).nombre));
 if(segA==='venc')L=L.filter(a=>vencidas(a).length||(!a.matPagada&&num(a.matricula)));else if(segA==='activas')L=L.filter(a=>a.estado!=='baja'&&a.estado!=='finalizada');
 const g=CURSOS.map(c=>[c,L.filter(a=>a.curso===c.id)]).filter(x=>x[1].length);
 return `<div class="seg">${[['todas','Todas'],['activas','Activas'],['venc','Con deuda']].map(([k,l])=>`<button data-sega="${k}" class="${segA===k?'on':''}">${l}</button>`).join('')}</div>
 ${g.map(([c,l])=>`<div class="grp">${esc(c.nombre)} · ${l.length}</div>`+l.map(cardA).join('')).join('')||'<div class="empty">Sin alumnas'+(Q?' para “'+esc(Q)+'”':'')+'. Tocá ＋ para inscribir.</div>'}`}
function vAjustes(){const c=DB.cfg,o=(a,v)=>a.map(([k,l])=>`<option value="${k}" ${String(v)===String(k)?'selected':''}>${l}</option>`).join('');
 const dd=[[0,'El mismo día'],[1,'1 día antes'],[2,'2 días antes'],[3,'3 días antes'],[5,'5 días antes'],[7,'1 semana antes']];
 return `<div class="grp">Recordatorios (funcionan sin internet)</div><div class="set">
 <div class="it"><span>Aviso de turnos</span><select data-cfg="diasTurno">${o(dd,c.diasTurno)}</select></div>
 <div class="it"><span>Segundo aviso de turnos</span><select data-cfg="diasTurno2">${o([[0,'Desactivado']].concat(dd.slice(1)),c.diasTurno2)}</select></div>
 <div class="it"><span>Aviso de cuotas</span><select data-cfg="diasCuota">${o(dd,c.diasCuota)}</select></div>
 <div class="it"><span>Hora del aviso</span><input type="time" data-cfg="hora" value="${c.hora}"></div>
 <div class="it"><small style="color:var(--suave)">Además: aviso 1 hora antes de cada turno y aviso al día siguiente de una cuota vencida. Programados: <b id="nrem">${schedule()}</b></small></div></div>
 <div class="grp">Calendario compartido</div>${calBlock()}
 <div class="grp">Copia de seguridad</div><div class="set"><div class="it"><span>${DB.turnos.length} turnos · ${DB.alumnas.length} alumnas</span></div></div>
 <button class="btn gold" id="exp">Exportar copia (.json)</button><button class="btn ghost" id="imp">Restaurar desde archivo</button><button class="btn ghost" id="csv">Exportar planilla (.csv)</button>${!DB.turnos.length&&!DB.alumnas.length?'<button class="btn ghost" id="demo">Cargar datos de ejemplo</button>':''}
 <div class="grp">Servicios y cursos (del sitio web)</div><div class="set">${CATEGORIAS.map(k=>`<div class="it"><span><b>${k.titulo}</b><br><small style="color:var(--suave)">${(k.esCurso?CURSOS:SERVICIOS.filter(s=>s.cat===k.id)).map(s=>s.nombre).join(' · ')}</small></span></div>`).join('')}</div>
 <p style="color:var(--suave);font-size:12px;margin:8px 4px">➕ Para <b>agregar, editar u ocultar cursos</b> (nombre, precio, matrícula, meses, foto y horarios) entrá al panel web: <b>/admin/ → Cursos → Nuevo curso</b>. Los cursos nuevos aparecen acá solos en unos minutos.</p>
 <p style="text-align:center;color:var(--suave);font-size:12px;margin-top:20px">Tania Agenda ${N&&N.web?"web":"(app)"} · v2026.12.05 · ${NEGOCIO.direccion}</p>`}

/* ---------- Sheets ---------- */
let stack=[];
function sheet(t,html,bind){$('#sheetT').textContent=t;$('#sheetB').innerHTML=html;$('#sheet').classList.remove('hidden');$('#sheetB').scrollTop=0;stack=[1];bind&&bind($('#sheetB'))}
function close(){$('#sheet').classList.add('hidden');stack=[];render()}
window.goBack=()=>{if(!$('#sheet').classList.contains('hidden')){close();return true}if(!$('#sb').classList.contains('hidden')){$('#sbX').click();return true}if(V!=='hoy'){go('hoy');return true}return false};

function formTurno(t){const nuevo=!t;const fN=nuevoFecha||(calSel&&V==='agenda'?calSel:today());nuevoFecha=null;t=t?JSON.parse(JSON.stringify(t)):{id:uid(),fecha:fN,hora:'10:00',servicio:'',estado:'pendiente',pagos:[],personas:1,pagoOp:'sena'};
 let selCat=t.servicio?svc(t.servicio).cat:'maquillaje';
 const maqSvcs=()=>SERVICIOS.filter(s=>s.cat==='maquillaje'&&!s.curso1d);
 const aplicarRecalc=(b)=>{const c=calcMultipersona(t);t.personas=c.personas;t.dur=c.dur;t.precio=c.total;t.sena=c.sena;t.ondas=c.ondas;
  if(c.det){t.detallePersonas=c.det;t.servicio=c.det[0].servicio_id;t.servicioNombre=c.resumen}else if(t.servicio){t.servicioNombre=c.resumen}
  if(!b)return;const fp=b.querySelector('#fp'),fd=b.querySelector('#fd'),fpr=b.querySelector('#fpr'),fse=b.querySelector('#fse');
  if(fp)fp.value=t.personas;if(fd)fd.value=t.dur;const dh=b.querySelector('#fdh'),dm=b.querySelector('#fdm'),dl=b.querySelector('#fd-leg');if(dh)dh.value=durHM(t.dur).h;if(dm)dm.value=durHM(t.dur).m;if(dl)dl.textContent='= '+fmtDurMin(t.dur);if(fpr)fpr.value=t.precio?num(t.precio).toLocaleString('es-PY'):'';if(fse)fse.value=t.sena!=null?num(t.sena).toLocaleString('es-PY'):''};
 const hayDet=()=>Array.isArray(t.detallePersonas)&&t.detallePersonas.length>0;
 const refrescarMp=(b)=>{if(!hayDet())return;const det=normDetallePersonas(t.detallePersonas,t.servicio)||[];const box=b.querySelector('#mp-box');if(!box)return;
  const tot=det.reduce((a,x)=>a+x.cantidad,0),dur=det.reduce((a,x)=>a+x.cantidad*x.dur_min,0);
  const hb=box.querySelector('.mp-top b'),hs=box.querySelector('.mp-top small');if(hb)hb.textContent='Personas en esta reserva ('+tot+')';if(hs)hs.textContent='Tiempo total: '+fmtDurMin(dur);
  det.forEach((it,i)=>{const row=box.querySelector('.mp-row[data-mi="'+i+'"]');if(!row)return;const sp=row.querySelector('.mp-row-h span');if(sp)sp.textContent=it.cantidad>1?'Grupo '+(i+1)+' ('+it.cantidad+' pers.)':'Persona '+(i+1);
   const sub=row.querySelector('.mp-sub');if(sub)sub.textContent=fmtDurMin(it.cantidad*it.dur_min)+' · '+gs(it.cantidad*(it.precio_unit+it.ondas_gs))})};
 const leerCantidades=(b)=>{if(hayDet()){const det=normDetallePersonas(t.detallePersonas,t.servicio)||[];b.querySelectorAll('[data-mcant]').forEach(inp=>{const i=+inp.dataset.mcant;if(det[i])det[i].cantidad=Math.max(1,Math.min(500,num(inp.value)||1))});t.detallePersonas=det}};
 let recalcHecho=false;
 const recalcular=(b,desdePersonas)=>{recalcHecho=true;const fp=b.querySelector('#fp');const nP=Math.max(1,Math.min(500,num(fp&&fp.value)||1));
  if(desdePersonas){read(b);
   if(hayDet()){const det=normDetallePersonas(t.detallePersonas,t.servicio)||[];const otros=det.slice(1).reduce((a,x)=>a+x.cantidad,0);
    if(det.length===1||nP-otros>=1)det[0].cantidad=Math.max(1,nP-otros);else{det.splice(1);det[0].cantidad=nP}
    t.detallePersonas=det}
   else t.personas=nP;
  }else{if(hayDet())leerCantidades(b);else{t.nombre=b.querySelector('#fn').value.trim();t.personas=nP}}
  if(esMaquillajeTurno(t)||hayDet())aplicarRecalc();
  b.innerHTML=H();upd(b);
  const box=b.querySelector('#mp-recalc-ok');if(box){box.hidden=false}
  toast('✓ Recalculado: '+t.personas+' persona'+(t.personas>1?'s':'')+' · '+fmtDurMin(durOcupa(t))+' · '+gs(t.precio))};
 const bloqueMp=()=>{const esMaq=esMaquillajeTurno(t)||(Array.isArray(t.detallePersonas)&&t.detallePersonas.length>0);if(!esMaq)return '';
  const det=normDetallePersonas(t.detallePersonas,t.servicio),ops=maqSvcs();
  if(!det){const conO=num(t.ondas)>0||t.ondas===true;
   return `<div class="mp-box" id="mp-box"><div class="mp-top"><b>Personas y peinado</b><small>30 min sin peinado · 1 h con peinado</small></div>
    <label class="mp-chk"><input type="checkbox" id="f-ondas" ${conO?'checked':''}><span>💇‍♀️ Peinado en ondas (rulos) · + ${gs(ONDAS_GS)} c/u</span></label>
    <button type="button" class="mp-btn" id="mp-init">＋ Agregar otra persona (distinto maquillaje o peinado)</button></div>`}
  return `<div class="mp-box" id="mp-box"><div class="mp-top"><b>Personas en esta reserva (${det.reduce((a,x)=>a+x.cantidad,0)})</b><small>Tiempo total: ${fmtDurMin(det.reduce((a,x)=>a+x.cantidad*x.dur_min,0))}</small></div>
   <div class="mp-list">${det.map((it,i)=>`<div class="mp-row" data-mi="${i}">
    <div class="mp-row-h"><span>${it.cantidad>1?'Grupo '+(i+1)+' ('+it.cantidad+' pers.)':'Persona '+(i+1)}</span>${det.length>1?`<button type="button" class="mp-del" data-mdel="${i}">✕ Quitar</button>`:''}</div>
    <div class="mp-grid"><select data-msvc="${i}">${ops.map(o=>`<option value="${o.id}" ${o.id===it.servicio_id?'selected':''}>${esc(o.nombre)} (${gs(o.precio)})</option>`).join('')}</select>
     <div class="mp-cant"><label class="mp-cant-l">Cant.</label><input type="number" min="1" max="500" inputmode="numeric" data-mcant="${i}" value="${it.cantidad}" aria-label="Cantidad"></div>
     <button type="button" class="mp-recalc" data-mrecalc="${i}" aria-label="Recalcular cantidad">↻ Recalcular</button></div>
    <div class="mp-pie"><label class="mp-chk"><input type="checkbox" data-mondas="${i}" ${it.ondas?'checked':''}><span>Peinado (+ ${gs(ONDAS_GS)})</span></label>
     <span class="mp-sub">${fmtDurMin(it.cantidad*it.dur_min)} · ${gs(it.cantidad*(it.precio_unit+it.ondas_gs))}</span></div>
   </div>`).join('')}</div>
   <button type="button" class="mp-btn" id="mp-add">＋ Agregar otra persona</button></div>`};
 const H=()=>`<label class="f">Categoría</label><div class="cats">${CATEGORIAS.filter(c=>!c.esCurso).map(c=>`<button class="cat ${c.id===selCat?'on':''}" data-cat="${c.id}">${c.titulo}<small>${c.desc}</small></button>`).join('')}</div>
 <label class="f">Servicio</label><div id="svcs">${SERVICIOS.filter(s=>s.cat===selCat).map(s=>`<button class="svc ${s.id===t.servicio?'on':''}" data-svc="${s.id}">${s.nombre}<small>${s.txt} · Seña ${s.sena?gs(s.sena):'a convenir'}</small></button>`).join('')}</div>
 ${bloqueMp()}
 <div class="mp-ok" id="mp-recalc-ok" role="status" ${recalcHecho?'':'hidden'}>✓ Recalculado: ${Math.max(1,num(t.personas)||1)} persona${(num(t.personas)||1)>1?'s':''} · ${fmtDurMin(durOcupa(t))} · ${gs(t.precio)}</div>
 <label class="f">Clienta</label><input id="fn" placeholder="Nombre y apellido" value="${esc(t.nombre)}" list="clis"><datalist id="clis">${[...new Set(DB.turnos.map(x=>x.nombre))].map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
 <div class="row"><div><label class="f">Teléfono / WhatsApp</label><div style="display:flex;gap:6px"><input id="ft" type="tel" placeholder="0981 123 456" value="${esc(t.tel)}"><button class="pick" data-pick aria-label="Elegir de contactos">👤</button></div></div><div><label class="f">Personas</label><div class="fp-wrap"><input id="fp" type="number" min="1" max="500" inputmode="numeric" value="${t.personas||1}"><button type="button" class="mp-recalc" id="fp-recalc" aria-label="Recalcular personas, tiempo y precio">↻ Recalcular</button></div></div></div>
 <div class="row"><div><label class="f">Fecha</label><input id="ff" type="date" value="${t.fecha}"></div><div><label class="f">Hora</label><input id="fh" type="time" step="900" value="${t.hora}"></div></div>
 <div class="row"><div><label class="f">Duración (horas y minutos)</label><input id="fd" type="hidden" value="${durOcupa(t)}"><div class="dur-hm"><span class="dur-hm-c"><input id="fdh" type="number" min="0" max="250" inputmode="numeric" value="${durHM(durOcupa(t)).h}" aria-label="Horas"><small>h</small></span><span class="dur-hm-c"><input id="fdm" type="number" min="0" max="59" inputmode="numeric" value="${durHM(durOcupa(t)).m}" aria-label="Minutos"><small>min</small></span></div><small class="dur-leg" id="fd-leg">= ${fmtDurMin(durOcupa(t))}</small></div><div><label class="f">Estado</label><select id="fs">${Object.entries(ESTT).map(([k,v])=>`<option value="${k}" ${t.estado===k?'selected':''}>${v[0]}</option>`).join('')}</select></div></div>
 <div id="warn"></div>${typeof bloqueComp==='function'?bloqueComp(t,'reservas'):''}
 <div class="row"><div><label class="f">Precio total (Gs.)</label><input id="fpr" inputmode="numeric" value="${t.precio?num(t.precio).toLocaleString('es-PY'):''}"></div><div><label class="f">Seña requerida</label><input id="fse" inputmode="numeric" value="${t.sena!=null?num(t.sena).toLocaleString('es-PY'):''}"></div></div>
 <label class="f">Opción de pago elegida</label><div class="seg" id="pop"><button data-pop="sena" class="${t.pagoOp!=='total'?'on':''}">Solo la seña</button><button data-pop="total" class="${t.pagoOp==='total'?'on':''}">El total</button></div>
 <label class="f">Pagos recibidos</label><div id="pays"></div>
 <div class="row"><div><input id="pm" inputmode="numeric" placeholder="Monto"></div><div><select id="pt"><option>Seña</option><option>Pago</option><option>Saldo</option><option>Recargo</option></select></div><div style="flex:.6"><select id="pme"><option>Transferencia</option><option>QR</option><option>Efectivo</option></select></div></div>
 <button class="btn ghost" id="addp" style="margin-top:8px">＋ Registrar pago</button>
 <div class="sum" id="sum"></div>
 <label class="f">Notas</label><textarea id="fno" rows="3" placeholder="Detalles, tocado, dirección del evento…">${esc(t.notas)}</textarea>
 <button class="btn gold" id="ok">${nuevo?'Agendar turno':'Guardar cambios'}</button>
 ${nuevo?'':btnApr(t,'r')+'<button class="btn wab" id="wab">✆ Enviar recordatorio por WhatsApp</button><button class="btn danger" id="del">Eliminar turno</button>'}`;
 const read=b=>{t.nombre=b.querySelector('#fn').value.trim();t.tel=b.querySelector('#ft').value.trim();t.personas=Math.max(1,Math.min(500,num(b.querySelector('#fp').value)||1));t.fecha=b.querySelector('#ff').value;t.hora=b.querySelector('#fh').value;{const dh=b.querySelector('#fdh'),dm=b.querySelector('#fdm');t.dur=dh&&dm?(Math.max(0,num(dh.value))*60+Math.max(0,num(dm.value))||60):(num(b.querySelector('#fd').value)||60);const fd0=b.querySelector('#fd');if(fd0)fd0.value=t.dur}t.estado=b.querySelector('#fs').value;t.precio=num(b.querySelector('#fpr').value);t.sena=num(b.querySelector('#fse').value);t.notas=b.querySelector('#fno').value};
 const upd=b=>{read(b);const s=svc(t.servicio),durBloq=durOcupa(t);let w='';if(t.servicio&&t.fecha&&t.hora){const cf=choques(t);if(cf.length)w+=`<div class="alert bad">⚠️ Ese horario ya está ocupado: ${cf.map(o=>esc(o.nombre)+' ('+(o.clase?o.hora+(o.hasta?'–'+o.hasta:''):o.hora+', '+svc(o.servicio).nombre)+')').join('; ')}</div>`;const fh=fueraHorario(t.fecha,t.hora,durBloq);if(fh)w+=`<div class="alert warn">${fh}</div>`;if(t.fecha<today()&&t.estado==='pendiente')w+=`<div class="alert warn">La fecha ya pasó.</div>`;if(!w)w=`<div class="alert ok">✓ Horario disponible (${fmtDurMin(durBloq)})</div>`}
  if(t.fecha&&typeof ocupDia==='function')w+=ocupDia(t);
  b.querySelector('#warn').innerHTML=w;
  b.querySelector('#pays').innerHTML=(t.pagos||[]).map((p,i)=>`<div class="pay"><span>${esc(p.tipo)} · ${esc(p.metodo)} · ${fCorta(p.fecha)}</span><span class="money">${gs(p.monto)} <button data-dp="${i}">✕</button></span></div>`).join('')||'<div style="font-size:13px;color:var(--suave)">Aún no se registraron pagos.</div>';
  const pg=pagadoT(t),sal=saldoT(t),[ep,ec]=estadoPago(t);if(typeof horariosLibresDe==='function'&&typeof sinHora==='function'&&sinHora(t)&&t.fecha)horariosLibresDe(t);
  const det=normDetallePersonas(t.detallePersonas,t.servicio);
  const detHtml=det?det.map(it=>`<div><span>${it.cantidad}× ${esc(it.nombre)}${it.ondas?' + peinado':''} (${fmtDurMin(it.cantidad*it.dur_min)})</span><span>${gs(it.cantidad*(it.precio_unit+it.ondas_gs))}</span></div>`).join(''):'';
  b.querySelector('#sum').innerHTML=detHtml+(det?'':(num(t.ondas)>0?`<div><span>💇‍♀️ Peinado en ondas (rulos)</span><span>+ ${gs(t.ondas)}</span></div>`:''))+(t.recargo?`<div><span>⏰ Domingo/feriado/fuera de horario</span><span>+ ${gs(t.recargo)}</span></div>`:'')+`<div><span>Tiempo bloqueado</span><span>${fmtDurMin(durBloq)}</span></div><div><span>Total${t.personas>1?' ('+t.personas+' pers.)':(t.ondas||t.recargo?' (incluye adicionales)':'')}</span><span>${gs(t.precio)}</span></div><div><span>Seña requerida</span><span>${gs(t.sena)}</span></div><div><span>Pagado</span><span style="color:var(--ok)">${gs(pg)}</span></div><div class="tot"><span>Saldo <span class="chip ${ec}">${ep}</span></span><span>${gs(sal)}</span></div>`};
 const bind=b=>{b.addEventListener('pointerdown',e=>{const x=e.target.closest('button');if(x&&(x.id==='fp-recalc'||x.dataset.mrecalc!==undefined))e.preventDefault()});
  b.onclick=e=>{const x=e.target.closest('button');if(!x)return;if(x.hasAttribute('data-pick')){N?N.pickContact():toast('Disponible en Android');return}
  if(x.dataset.cat){read(b);selCat=x.dataset.cat;b.innerHTML=H();upd(b)}
  else if(x.dataset.svc){read(b);t.servicio=x.dataset.svc;if(!esMaquillajeSvc(t.servicio))delete t.detallePersonas;else if(Array.isArray(t.detallePersonas)&&t.detallePersonas.length)t.detallePersonas[0].servicio_id=t.servicio;
   aplicarRecalc();b.innerHTML=H();upd(b)}
  else if(x.id==='mp-init'){read(b);const sid=t.servicio||'maquillaje-social';t.detallePersonas=[{servicio_id:sid,cantidad:Math.max(1,num(t.personas)||1),ondas:num(t.ondas)>0},{servicio_id:sid,cantidad:1,ondas:false}];aplicarRecalc();b.innerHTML=H();upd(b)}
  else if(x.id==='mp-add'){read(b);const det=normDetallePersonas(t.detallePersonas,t.servicio)||[];const last=det[det.length-1];det.push({servicio_id:(last&&last.servicio_id)||t.servicio||'maquillaje-social',cantidad:1,ondas:false});t.detallePersonas=det;aplicarRecalc();b.innerHTML=H();upd(b)}
  else if(x.dataset.mdel!==undefined){read(b);const det=normDetallePersonas(t.detallePersonas,t.servicio)||[];det.splice(+x.dataset.mdel,1);
   if(det.length<=1){const u=det[0];t.servicio=(u&&u.servicio_id)||t.servicio;t.personas=(u&&u.cantidad)||1;t.ondas=(u&&u.ondas)?ONDAS_GS*t.personas:0;delete t.detallePersonas}else{t.detallePersonas=det}
   aplicarRecalc();b.innerHTML=H();upd(b)}
  else if(x.id==='fp-recalc'){recalcular(b,true)}
  else if(x.dataset.mrecalc!==undefined){recalcular(b,false)}
  else if(x.dataset.pop){read(b);t.pagoOp=x.dataset.pop;b.querySelectorAll('[data-pop]').forEach(y=>y.classList.toggle('on',y===x))}
  else if(x.id==='addp'){read(b);const m=num(b.querySelector('#pm').value);if(!m)return toast('Ingresá el monto');t.pagos.push({monto:m,tipo:b.querySelector('#pt').value,metodo:b.querySelector('#pme').value,fecha:today()});b.querySelector('#pm').value='';upd(b);toast('Pago registrado')}
  else if(x.dataset.dp){read(b);t.pagos.splice(+x.dataset.dp,1);upd(b)}
  else if(x.id==='ok'){read(b);if(!t.servicio)return toast('Elegí un servicio');if(!t.nombre)return toast('Falta el nombre');if(!t.tel&&!t.calKey)return toast('Falta el teléfono');if(t.completar)delete t.completar;
   const cf=choques(t);if(cf.length&&t.estado!=='cancelada'&&!confirm('Ese horario ya está ocupado: '+cf[0].nombre+' a las '+cf[0].hora+'. ¿Guardar igual?'))return;
   const i=DB.turnos.findIndex(o=>o.id===t.id);if(i<0)DB.turnos.push(t);else DB.turnos[i]=t;save();close();toast(nuevo?'Turno agendado ✓ Recordatorio programado':'Guardado ✓')}
  else if(x.id==='apr'){read(b);aprobarYAvisar('r',t);close()}
  else if(x.id==='rech'){read(b);if(rechazarYAvisar(t))close()}
  else if(x.id==='dep'){read(b);avisarDeposito('r',t)}
  else if(x.id==='wab'){read(b);wa(t.tel,msgTurno(t))}
  else if(x.id==='del'){if(borrarItem('r',t)){close();toast(t.webId?'Eliminado · cancelado también en la web':'Eliminado')}}};
  b.onchange=e=>{const el=e.target;
   if(el.id==='f-ondas'){read(b);t.ondas=el.checked?ONDAS_GS*Math.max(1,num(t.personas)||1):0;aplicarRecalc(b);upd(b)}
   else if(el.dataset.msvc!==undefined){read(b);const det=normDetallePersonas(t.detallePersonas,t.servicio)||[];if(det[+el.dataset.msvc])det[+el.dataset.msvc].servicio_id=el.value;t.detallePersonas=det;aplicarRecalc();b.innerHTML=H();upd(b)}
   else if(el.dataset.mondas!==undefined){read(b);const det=normDetallePersonas(t.detallePersonas,t.servicio)||[];if(det[+el.dataset.mondas])det[+el.dataset.mondas].ondas=el.checked;t.detallePersonas=det;aplicarRecalc();b.innerHTML=H();upd(b)}
   else if(el.dataset.mcant!==undefined){read(b);const det=normDetallePersonas(t.detallePersonas,t.servicio)||[];if(det[+el.dataset.mcant])det[+el.dataset.mcant].cantidad=Math.max(1,Math.min(500,num(el.value)||1));t.detallePersonas=det;aplicarRecalc();b.innerHTML=H();upd(b)}};
  b.oninput=e=>{const el=e.target;
   if(el.dataset.mcant!==undefined){const det=normDetallePersonas(t.detallePersonas,t.servicio)||[];const i=+el.dataset.mcant;if(det[i]){if(String(el.value).trim()==='')return;det[i].cantidad=Math.max(1,Math.min(500,num(el.value)||1));t.detallePersonas=det;aplicarRecalc(b);refrescarMp(b);upd(b)}return}
   if(el.id==='fp'){if(String(el.value).trim()==='')return;const nP=Math.max(1,Math.min(500,num(el.value)||1));
    if(hayDet()){const det=normDetallePersonas(t.detallePersonas,t.servicio)||[];const otros=det.slice(1).reduce((a,x)=>a+x.cantidad,0);
     if(det.length===1||nP-otros>=1)det[0].cantidad=Math.max(1,nP-otros);else{det.splice(1);det[0].cantidad=nP}
     t.detallePersonas=det;aplicarRecalc(b);const fp=b.querySelector('#fp');if(fp&&fp.value!==String(nP))fp.value=nP;if(hayDet()){b.querySelectorAll('[data-mcant]').forEach(inp=>{const d2=normDetallePersonas(t.detallePersonas,t.servicio)||[];const k=+inp.dataset.mcant;if(d2[k]&&document.activeElement!==inp)inp.value=d2[k].cantidad})}refrescarMp(b);if(!hayDet())b.innerHTML=H()}
    else{t.personas=nP;if(esMaquillajeTurno(t))aplicarRecalc(b)}
    upd(b);return}
   if(el.id==='fdh'||el.id==='fdm'){const fd=b.querySelector('#fd');read(b);if(fd)fd.value=t.dur;const dl=b.querySelector('#fd-leg');if(dl)dl.textContent='= '+fmtDurMin(t.dur);
    if(!hayDet()&&esMaquillajeTurno(t)){}upd(b);return}
   if(['ff','fh','fpr','fse','fs'].includes(el.id))upd(b);
   if(el.id==='fn'){const p=DB.turnos.find(o=>o.nombre===el.value&&o.id!==t.id);if(p&&!b.querySelector('#ft').value){b.querySelector('#ft').value=p.tel}}};
  b.innerHTML=H();upd(b)};
 sheet(nuevo?'Nuevo turno':'Turno de '+t.nombre,'',bind)}

/** Selector de horario: días y horarios del curso (de la web, o los estándar), agrupados por día, + "Otro horario". */
function pickerHorario(a){const L=a.curso?horariosCurso(a.curso):[],n=a.curso?clasesCurso(a.curso):1,P=partesH(a.horario),sels=P.map(t=>L.find(h=>claveH(h)===claveH(t))),
  conocido=P.length>0&&P.length<=n&&sels.every(Boolean),otro=P.length>0&&!conocido,act=a.horario||'',G=new Map();
 L.forEach(h=>{const p=leerH(h),k=p?p.dia:'Otros';if(!G.has(k))G.set(k,[]);G.get(k).push(h)});
 const lleno=h=>DB.alumnas.filter(x=>x.id!==a.id&&x.curso===a.curso&&x.estado!=='baja'&&x.estado!=='finalizada'&&partesH(x.horario).some(t=>claveH(t)===claveH(h))).length;
 const ops=sel=>[...G].map(([d,l])=>`<optgroup label="${esc(d)}">${l.map(h=>{const k=lleno(h);return `<option value="${esc(h)}" ${h===sel?'selected':''}>${esc(h)}${k?' · '+k+' alumna'+(k>1?'s':''):''}</option>`}).join('')}</optgroup>`).join('');
 const extra=Array.from({length:n-1},(_,i)=>`<label class="f">Día ${i+2}</label><select class="ahx"><option value="">Elegí el día ${i+2}</option>${ops(conocido?sels[i+1]:null)}</select>`).join('');
 return `<label class="f">${n>1?'Días y horarios de clase · '+n+' por semana':'Día y horario de clase'}${a.curso&&!horariosWeb(a.curso).length?' <small style="color:var(--suave)">(estándar)</small>':''}</label>
 ${n>1?`<p class="hint" style="font-size:12px;color:var(--suave);margin:2px 0 6px">Elegí ${n} días distintos. Es su horario fijo todas las semanas hasta terminar.</p><label class="f">Día 1</label>`:''}
 <select id="ahs"><option value="">${a.curso?'Sin horario asignado':'Elegí primero el curso'}</option>${ops(conocido?sels[0]:null)}<option value="__otro" ${otro?'selected':''}>✎ Otro horario…</option></select>
 <div id="ahm" class="${otro?'hidden':''}">${extra}</div>
 <div id="ahw" class="${otro?'':'hidden'}"><input id="ah" maxlength="80" placeholder="Ej: Lunes 09:00–11:00${n>1?'; Jueves 16:00–18:00':''}" value="${esc(otro?act:'')}"></div>`}
/** Lee el selector: varios días → "Lunes 09:00–11:00; Jueves 16:00–18:00" (orden de la semana). Devuelve error o ''. */
function leerPicker(b,a){const g=b.querySelector('#ahs');if(!g)return '';if(g.value==='__otro'){a.horario=b.querySelector('#ah').value.trim().slice(0,80);return ''}
 if(!g.value){a.horario='';return ''}
 const L=[g.value,...[...b.querySelectorAll('.ahx')].map(x=>x.value)];a.horario=L.filter(Boolean).sort((x,y)=>ordH(x)-ordH(y)).join('; ');
 if(L.some(x=>!x))return 'Este curso es de '+L.length+' clases por semana: elegí los '+L.length+' días';
 const d=L.map(x=>(leerH(x)||{dia:x}).dia);if(new Set(d).size!==d.length)return 'Elegí días distintos (un horario por día)';return ''}
function formAlumna(a){const nuevo=!a;const fN=nuevoFecha||(calSel&&V==='agenda'?calSel:today());nuevoFecha=null;a=a?JSON.parse(JSON.stringify(a)):{id:uid(),curso:'',inicio:fN,diaVenc:+fN.slice(8,10),estado:'activa',cuotas:[],matPagada:false,senaP:0,modalidad:'presencial'};
 const H=()=>{const c=cur(a.curso);return `<label class="f">Curso / sección</label>${CURSOS.map(k=>`<button class="svc ${k.id===a.curso?'on':''}" data-cur="${k.id}">${k.nombre}<small>${k.txt} · ${k.modalidad}</small></button>`).join('')}
 <label class="f">Alumna</label><input id="an" placeholder="Nombre y apellido" value="${esc(a.nombre)}">
 <div class="row"><div><label class="f">Teléfono / WhatsApp</label><div style="display:flex;gap:6px"><input id="at" type="tel" value="${esc(a.tel)}"><button class="pick" data-pick aria-label="Elegir de contactos">👤</button></div></div><div><label class="f">Estado</label><select id="as">${[['pendiente','Pendiente'],['activa','Activa'],['finalizada','Finalizada'],['baja','Baja']].map(([k,l])=>`<option value="${k}" ${a.estado===k?'selected':''}>${l}</option>`).join('')}</select></div></div>
 <label class="f">Email (acceso al aula)</label><input id="ae" type="email" value="${esc(a.email)}">
 <label class="f">Modalidad</label><div class="seg mod-seg">${[['presencial','🏫 Presencial'],['virtual','💻 Aula virtual']].map(([k,l])=>`<button type="button" data-mod="${k}" class="${modA(a)===k?'on':''}">${l}</button>`).join('')}</div><p class="hint" style="margin:4px 0 0;font-size:12px;color:var(--suave)">${modA(a)==='virtual'?'Online: en el aula avanza por mérito y semanas; examen por videollamada.':'En la academia: en el aula ve los meses ya pagados; examen presencial.'}</p>
 ${pickerHorario(a)}
 <div class="row"><div><label class="f">${c.tipo==='mensual'?'Inicio':'Fecha del curso'}</label><input id="ai" type="date" value="${a.inicio}"></div>${c.tipo==='mensual'?`<div><label class="f">Meses</label><input id="am" type="number" min="1" max="24" value="${a.meses||c.meses||1}"></div><div><label class="f">Vence día</label><input id="ad" type="number" min="1" max="31" value="${a.diaVenc}"></div>`:''}</div>
 <div class="row"><div><label class="f">${c.tipo==='mensual'?'Cuota mensual':'Precio'} (Gs.)</label><input id="ac" inputmode="numeric" value="${a.cuota!=null?num(a.cuota).toLocaleString('es-PY'):''}"></div><div><label class="f">Matrícula (Gs.)</label><input id="amt" inputmode="numeric" value="${a.matricula!=null?num(a.matricula).toLocaleString('es-PY'):''}"></div></div>
 ${a.efectivo&&!a.matPagada?'<div class="pausa-box" style="background:#eef8ef;border-color:#bfe0c5;color:#1d4f2a"><b>💵 Efectivo al inicio</b><p>Eligió pagar la matrícula en efectivo cuando empiece el curso. Cuando la cobres, tocá “Marcar pagada”.</p></div>':""} ${typeof bloqueComp==='function'?bloqueComp(a,'inscripciones'):''} ${num(a.matricula)?`<div class="cuota"><div class="bd"><b>Matrícula</b><p>${gs(a.matricula)}${a.matPagada?' · pagada '+fCorta(a.matFp):''}</p></div><button class="tg ${a.matPagada?'ok':'no'}" data-mat>${a.matPagada?'✓ Pagada':'Marcar pagada'}</button></div>`:''}
 <label class="f">${c.tipo==='mensual'?'Cuotas por mes':'Pago'}</label><div id="cuotas">${(a.cuotas||[]).map((q,i)=>`<div class="cuota" style="${!q.pagado&&q.venc<today()?'border-color:#f0b9b4;background:#fffafa':''}"><div class="bd"><b>${c.tipo==='mensual'?mesTxt(q.mes):'Pago único'}</b><p>${gs(q.monto)} · vence ${fCorta(q.venc)}${q.pagado?' · pagado '+fCorta(q.fp):!q.pagado&&q.venc<today()?' · <span style="color:var(--bad);font-weight:700">VENCIDA</span>':''}</p></div><button class="tg ${q.pagado?'ok':'no'}" data-q="${i}">${q.pagado?'✓ Pagada':'Cobrar'}</button></div>`).join('')||'<div class="empty">Elegí un curso para generar las cuotas.</div>'}</div>
 ${nuevo||!window.RC?'':RC.seccionAlumna(a)}
 <div class="sum"><div><span>Pagado</span><span style="color:var(--ok)">${gs((a.cuotas||[]).filter(q=>q.pagado).reduce((s,q)=>s+num(q.monto),0)+(a.matPagada?num(a.matricula):0))}</span></div><div class="tot"><span>Pendiente</span><span>${gs(deudaA(a))}</span></div></div>
 ${nuevo||a.estado==='baja'?'':(a.susp?`<div class="pausa-box"><b>⏸ Cursada suspendida desde ${fCorta(a.susp)}</b><p>No se cobran cuotas ni se abren clases en el aula. Al reanudar sigue donde quedó y sus fechas se corren ${diff(today(),a.susp)} día(s) más${num(a.pausaDias)?' (ya acumula '+num(a.pausaDias)+')':''}.</p><button class="btn gold" id="reanudar">▶ Reanudar cursada</button></div>`
 :`<div class="pausa-box"><b>Suspensión</b><p>Pausa la cursada momentáneamente: se frenan las cuotas y las clases del aula. Al volver, sigue exactamente donde quedó${num(a.pausaDias)?' (ya estuvo '+num(a.pausaDias)+' día(s) en pausa)':''}.</p><button class="btn ghost" id="suspender">⏸ Suspender cursada</button></div>`)}
 <label class="f">Notas</label><textarea id="ano" rows="3" placeholder="Horario, consultas…">${esc(a.notas)}</textarea>
 <button class="btn gold" id="ok">${nuevo?'Inscribir alumna':'Guardar cambios'}</button>
 ${nuevo?'':btnApr(a,'i')+'<button class="btn wab" id="wab">✆ Recordar cuota por WhatsApp</button><button class="btn danger" id="del">Eliminar alumna</button>'}`};
 const read=b=>{const g=id=>b.querySelector(id);a.nombre=g('#an').value.trim();a.tel=g('#at').value.trim();a.email=g('#ae').value.trim();a.estado=g('#as').value;const ni=g('#ai').value||today();const cambio=ni!==a.inicio;a.inicio=ni;if(g('#am'))a.meses=num(g('#am').value)||1;if(g('#ad'))a.diaVenc=num(g('#ad').value)||pd(ni).getDate();if(cambio||!a.diaVenc)a.diaVenc=pd(ni).getDate();a.cuota=num(g('#ac').value);a.matricula=num(g('#amt').value);a.notas=g('#ano').value;a._errH=leerPicker(b,a);if(a.curso)a.cuotas=genCuotas(a)};
 const bind=b=>{b.innerHTML=H();b.onclick=e=>{const x=e.target.closest('button');if(!x)return;if(x.hasAttribute('data-pick')){N?N.pickContact():toast('Disponible en Android');return}
  if(x.dataset.cur){read(b);a.curso=x.dataset.cur;const c=cur(a.curso);a.cuota=c.precio;a.matricula=c.matricula;a.meses=c.meses;a.diaVenc=pd(a.inicio).getDate();a.cuotas=(a.cuotas||[]).filter(q=>q.pagado).length?a.cuotas:[];a.cuotas=genCuotas(a);b.innerHTML=H()}
  else if(x.dataset.q!=null&&x.dataset.q!==undefined&&x.hasAttribute('data-q')){read(b);const q=a.cuotas[+x.dataset.q];q.pagado=!q.pagado;q.fp=q.pagado?today():'';b.innerHTML=H();toast(q.pagado?'Cuota cobrada ✓':'Marcada pendiente')}
  else if(x.hasAttribute('data-mat')){read(b);a.matPagada=!a.matPagada;a.matFp=a.matPagada?today():'';b.innerHTML=H()}
  else if(x.dataset.mod){read(b);a.modalidad=x.dataset.mod;b.innerHTML=H()}
  else if(x.id==='ok'){read(b);if(!a.curso)return toast('Elegí un curso');if(!a.nombre)return toast('Falta el nombre');if(!a.tel)return toast('Falta el teléfono');if(a._errH)return toast(a._errH);delete a._errH;const i=DB.alumnas.findIndex(o=>o.id===a.id);if(i<0)DB.alumnas.push(a);else DB.alumnas[i]=a;save();close();toast(nuevo?'Alumna inscripta ✓':'Guardado ✓')}
  else if(x.id==='suspender'||x.id==='reanudar'){read(b);if(a._errH)return toast(a._errH);delete a._errH;
   if(x.id==='suspender'){if(!confirm('¿Suspender la cursada de '+a.nombre+'?\n\nQueda en pausa: no se cobran cuotas ni se abren clases nuevas. Cuando la reanudes sigue donde quedó.'))return;a.susp=today()}
   else{const dd=Math.max(0,diff(today(),a.susp));if(!confirm('¿Reanudar la cursada de '+a.nombre+'?\n\nSus cuotas pendientes y las clases del aula se corren '+dd+' día(s), el tiempo que estuvo en pausa.'))return;a.pausaDias=num(a.pausaDias)+dd;a.susp='';if(a.curso)a.cuotas=genCuotas(a)}
   const i=DB.alumnas.findIndex(o=>o.id===a.id);if(i<0)DB.alumnas.push(a);else DB.alumnas[i]=a;save();close();toast(x.id==='suspender'?'Cursada suspendida ⏸':'Cursada reanudada ▶')}
  else if(x.id==='apr'){read(b);aprobarYAvisar('i',a);close()}
  else if(x.id==='dep'){read(b);avisarDeposito('i',a)}
  else if(x.id==='wab'){read(b);const q=prox(a);if(!q)return toast('No tiene cuotas pendientes');wa(a.tel,msgCuota(a,q))}
  else if(x.id==='del'){if(borrarItem('i',a)){close();toast(a.webId?'Eliminada · cancelada también en la web':'Eliminada')}}};
  b.onchange=e=>{if(e.target.id==='ahs'){const o=e.target.value==='__otro';b.querySelector('#ahw').classList.toggle('hidden',!o);const m=b.querySelector('#ahm');if(m)m.classList.toggle('hidden',o);if(o)b.querySelector('#ah').focus();return}if(['ai','am','ad','ac','amt'].includes(e.target.id)){read(b);b.innerHTML=H()}}};
 sheet(nuevo?'Nueva inscripción':esc(a.nombre),'',bind)}

/* 2026-12 · Agenda web: el + y el toque en una fecha ofrecen las dos cosas, con la fecha elegida. */
function nuevo(fecha){fecha=fecha||(V==='agenda'&&calSel)||today();const hoyF=fecha===today();
 sheet(hoyF?'¿Qué querés agregar?':'Agregar · '+fCorta(fecha),`<button class="cat" style="width:100%;padding:18px;margin-bottom:10px" data-n="t">💄 Reservar turno<small>Maquillaje, estética, eventos VIP${hoyF?'':' · '+fLarga(fecha)}</small></button><button class="cat" style="width:100%;padding:18px" data-n="a">🎓 Agregar nueva alumna<small>Cursos y talleres de La Academia${hoyF?'':' · empieza el '+fCorta(fecha)}</small></button>`,
  b=>b.onclick=e=>{const x=e.target.closest('[data-n]');if(!x)return;nuevoFecha=fecha;calSel=fecha;x.dataset.n==='t'?formTurno():formAlumna()})}
let nuevoFecha=null;

function telPy(t){let d=String(t||'').replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);if(!d)return '';if(!d.startsWith('595')){if(d.startsWith('0'))d=d.slice(1);d='595'+d}const r=d.slice(3);return '+595 '+(r.length===9?r.slice(0,3)+' '+r.slice(3,6)+' '+r.slice(6):r)}
window.onContact=(n,ph)=>{const b=$('#sheetB'),t=b.querySelector('#ft')||b.querySelector('#at'),nm=b.querySelector('#fn')||b.querySelector('#an');if(!t)return;t.value=telPy(ph);if(nm&&!nm.value.trim())nm.value=n;t.dispatchEvent(new Event('input',{bubbles:true}));toast('Contacto cargado ✓')};
/* ---------- Backup ---------- */
function exportar(){const s=JSON.stringify({app:'tania-agenda',v:1,fecha:new Date().toISOString(),data:DB},null,1),n='tania-agenda-'+today()+'.json';if(N)N.exportFile(n,s);else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s]));a.download=n;a.click()}}
function csv(){const r=[['Tipo','Nombre','Teléfono','Servicio/Curso','Fecha','Hora','Estado','Total/Cuota','Pagado','Saldo']];
 DB.turnos.forEach(t=>r.push(['Clienta',t.nombre,t.tel,svc(t.servicio).nombre,t.fecha,t.hora,t.estado,t.precio,pagadoT(t),saldoT(t)]));
 DB.alumnas.forEach(a=>(a.cuotas||[]).forEach(q=>r.push(['Alumna',a.nombre,a.tel,cur(a.curso).nombre,q.venc,'',q.pagado?'pagada':'pendiente',q.monto,q.pagado?q.monto:0,q.pagado?0:q.monto])));
 const s=r.map(x=>x.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\n');if(N)N.exportFile('tania-agenda-'+today()+'.csv','\ufeff'+s)}
window.onImport=txt=>{try{const o=JSON.parse(txt);const d=o.data||o;if(!d.turnos||!d.alumnas)throw 0;if(!confirm('Se reemplazarán los datos actuales por la copia ('+d.turnos.length+' turnos, '+d.alumnas.length+' alumnas). ¿Continuar?'))return;DB=d;DB.cfg=Object.assign(load().cfg,d.cfg||{});save();render();toast('Copia restaurada ✓')}catch(e){toast('Archivo no válido')}};

/* ---------- Eventos ---------- */
document.querySelector('.tabs').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.v)};
$('#fab').onclick=()=>nuevo(V==='agenda'?calSel:null);
$('[data-close]').onclick=close;$('#sheet').onclick=e=>{if(e.target.id==='sheet')close()};
$('#btnBuscar').onclick=()=>{$('#sb').classList.remove('hidden');$('#q').focus();if(V!=='clientas'&&V!=='alumnas')go('clientas'),segC='todos',render()};
$('#sbX').onclick=()=>{Q='';$('#q').value='';$('#sb').classList.add('hidden');render()};
$('#q').oninput=e=>{Q=e.target.value;render()};
$('#view').onclick=e=>{const x=e.target.closest('[data-wat],[data-waa],[data-t],[data-a],[data-clase],[data-go],[data-day],[data-mv],[data-newday],[data-nt],[data-na],[data-segc],[data-sega],#exp,#imp,#csv,#demo,#calPerm,#calNow,#calDel');if(!x)return;const d=x.dataset;
 if(d.wat){const t=DB.turnos.find(o=>o.id===d.wat);wa(t.tel,msgTurno(t))}
 else if(d.waa){const a=DB.alumnas.find(o=>o.id===d.waa);const q=prox(a);q?wa(a.tel,msgCuota(a,q)):toast('Sin cuotas pendientes')}
 else if(d.t)formTurno(JSON.parse(JSON.stringify(DB.turnos.find(o=>o.id===d.t))));
 else if(d.a){const al=DB.alumnas.find(o=>o.id===d.a);if(al)formAlumna(al)}
 else if(d.clase!==undefined){const ids=[...x.querySelectorAll('.alu[data-a]')].map(s=>s.dataset.a);if(ids.length===1){const al=DB.alumnas.find(o=>o.id===ids[0]);if(al)formAlumna(al)}else if(ids.length>1)toast('Tocá el nombre de la alumna para abrir su ficha')}
 else if(d.go)go(d.go);else if(d.day){calSel=d.day;render()}
 else if(d.mv){const[y,m]=calM.split('-').map(Number);const n=new Date(y,m-1+(+d.mv),1);calM=iso(n).slice(0,7);render()}
 else if(d.newday){calSel=d.newday;nuevo(d.newday)}else if(d.nt){calSel=nuevoFecha=d.nt;formTurno()}else if(d.na){calSel=nuevoFecha=d.na;formAlumna()}
 else if(d.segc){segC=d.segc;render()}else if(d.sega){segA=d.sega;render()}
 else if(x.id==='exp')exportar();else if(x.id==='imp'){N?N.importFile():toast('Disponible en Android')}else if(x.id==='csv')csv();else if(x.id==='calPerm')N.calAsk();else if(x.id==='calNow'){if(!DB.cfg.calOn||!DB.cfg.calId)return toast('Activá la sincronización y elegí un calendario');calSync(true);toast('Sincronizando…')}else if(x.id==='calDel'){if(confirm('¿Quitar del calendario todos los eventos creados por la app?')){N.calRemoveAll();DB.cfg.calOn=false;localStorage.setItem(KEY,JSON.stringify(DB));render()}}else if(x.id==='demo'){demo();go('hoy')}};
$('#view').onchange=e=>{if(e.target.id==='calOn'){DB.cfg.calOn=e.target.checked;localStorage.setItem(KEY,JSON.stringify(DB));if(e.target.checked&&!N.calOk())N.calAsk();render();if(DB.cfg.calOn&&DB.cfg.calId)calSync(true);return}if(e.target.id==='calSel'){const ant=DB.cfg.calId;DB.cfg.calId=e.target.value;if(DB.cfg.calOn&&DB.cfg.calId&&ant&&ant!==DB.cfg.calId&&!confirm('¿Usar este calendario como el calendario compartido para los dos celulares?\n\nLos eventos de la app se pasan a este calendario y se quitan del anterior.')){DB.cfg.calId=ant;render();return}localStorage.setItem(KEY,JSON.stringify(DB));if(DB.cfg.calOn&&DB.cfg.calId){calSync(true,true);toast('Sincronizando…')}return}const k=e.target.dataset.cfg;if(k){DB.cfg[k]=k==='hora'?e.target.value:num(e.target.value);save();const n=$('#nrem');if(n)n.textContent=schedule();toast('Recordatorios actualizados')}};
if(location.hash==='#demo'||(!DB.turnos.length&&!DB.alumnas.length&&location.search.includes('demo')))demo();
function demo(){const h=today();DB.turnos=[
 {id:uid(),nombre:'María López',tel:'0981 123 456',servicio:'maquillaje-social',fecha:h,hora:'10:00',dur:60,precio:250000,sena:100000,estado:'confirmada',pagos:[{monto:100000,tipo:'Seña',metodo:'Transferencia',fecha:h}],personas:1},
 {id:uid(),nombre:'Ana Benítez',tel:'0971 555 222',servicio:'maquillaje-novias',fecha:h,hora:'14:30',dur:150,precio:1200000,sena:200000,estado:'confirmada',pagos:[{monto:1200000,tipo:'Pago',metodo:'QR',fecha:h}],personas:1},
 {id:uid(),nombre:'Lucía Giménez',tel:'0982 444 111',servicio:'cejas',fecha:addD(h,1),hora:'09:30',dur:45,precio:80000,sena:40000,estado:'pendiente',pagos:[],personas:1},
 {id:uid(),nombre:'Fiesta Rocío (15 años)',tel:'0985 777 888',servicio:'neon-party',fecha:addD(h,3),hora:'20:00',dur:120,precio:850000,sena:150000,estado:'confirmada',pagos:[{monto:150000,tipo:'Seña',metodo:'Transferencia',fecha:h}],personas:30},
 {id:uid(),nombre:'Sofía Duarte',tel:'0991 321 654',servicio:'maquillaje-alta-gama',fecha:addD(h,-2),hora:'16:00',dur:90,precio:350000,sena:100000,estado:'realizada',pagos:[{monto:100000,tipo:'Seña',metodo:'QR',fecha:addD(h,-5)}],personas:1}];
 const a1={id:uid(),nombre:'Camila Ortiz',tel:'0981 909 090',email:'camila@gmail.com',curso:'curso-maquillador-inicial',inicio:addD(h,-70),meses:7,cuota:450000,matricula:100000,matPagada:true,matFp:addD(h,-70),estado:'activa',cuotas:[]};a1.cuotas=genCuotas(a1);a1.cuotas[0].pagado=true;a1.cuotas[0].fp=addD(h,-60);
 const a2={id:uid(),nombre:'Valeria Rojas',tel:'0972 123 987',curso:'curso-maquillador-avanzado',inicio:addD(h,-20),meses:4,cuota:500000,matricula:100000,matPagada:true,matFp:addD(h,-20),estado:'activa',cuotas:[]};a2.cuotas=genCuotas(a2);a2.cuotas[0].pagado=true;a2.cuotas[0].fp=addD(h,-15);
 const a3={id:uid(),nombre:'Florencia Vera',tel:'0983 456 123',curso:'curso-fotografia-beauty',inicio:addD(h,6),cuota:350000,matricula:100000,matPagada:false,estado:'pendiente',cuotas:[]};a3.cuotas=genCuotas(a3);
 DB.alumnas=[a1,a2,a3];save()}
go('hoy');schedule();
// 1.15.0 · al abrir: ordena el calendario (quita repetidos de la app) aunque no haya cambios
setTimeout(()=>{try{calSync(false)}catch(e){}},1500);
