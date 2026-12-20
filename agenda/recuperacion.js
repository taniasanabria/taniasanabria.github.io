'use strict';
/* recuperacion.js · Reagendar UNA clase de UNA alumna (clase de recuperacion) · 2026-12-14
 * La alumna falto a una clase: Tania la marca "ausente" y la pasa a otro dia/hora SOLO para esa alumna.
 * No cambia el curso, el horario fijo semanal ni a las demas alumnas.
 * Datos: tabla public.clases_recuperacion (supabase/migracion-reagendar-clase-2026-12-14.sql), solo para Tania (RLS).
 * Se lee/escribe con la sesion de administradora de la agenda (igual que el panel) y se actualiza en tiempo real.
 * Sin la migracion la agenda sigue igual y, al tocar "Reagendar", explica que falta activarla. */
(function(){
const CACHE='taniaAgenda.web.recup',BASE0='https://wfngdgqihtiqkokhxjqv.supabase.co',TABLA='clases_recuperacion';
let rows=[];try{rows=JSON.parse(localStorage.getItem(CACHE)||'[]')||[]}catch(e){}
let falta=false,cargando=false,ultimo=JSON.stringify(rows);
const st=()=>{try{return JSON.parse(N.webStatus())}catch(e){return{}}};
const conectado=()=>!!st().conectado;
const enLin=()=>navigator.onLine!==false;
const E_ESTADO={ausente:'Ausente · sin reagendar',reagendada:'Reagendada',recuperada:'Recuperada ✓'};
const cap=s=>String(s||'').charAt(0).toUpperCase()+String(s||'').slice(1);
const hh=h=>String(h||'').slice(0,5);
const nom2=n=>String(n||'').trim().split(/\s+/).slice(0,2).join(' ');
const nomCurso=(a,r)=>{const c=CURSOS.find(x=>x.id===a.curso);return (c&&c.nombre)||(r&&r.curso_nombre)||a.cursoNombre||'Curso'};
const alumnaDe=r=>DB.alumnas.find(x=>x.webId===r.inscripcion_id);

/* ---------- Acceso a Supabase ---------- */
async function token(){if(window.agendaSesion){try{const t=await agendaSesion.token();if(t)return t}catch(e){}}let t='';try{t=N.webToken()}catch(e){}return t||''}
async function api(method,path,body,prefer){
 if(!conectado())throw{cod:'sin-web'};if(!enLin())throw{cod:'offline'};
 const t=await token();if(!t)throw{cod:'sin-sesion'};const s=st();let r;
 try{r=await fetch((s.url||BASE0)+'/rest/v1/'+path,{method,headers:Object.assign({apikey:s.anon||window.SUPABASE_ANON_KEY||'',Authorization:'Bearer '+t,Accept:'application/json'},body?{'Content-Type':'application/json'}:{},prefer?{Prefer:prefer}:{}),body:body?JSON.stringify(body):undefined})}catch(e){throw{cod:'offline'}}
 const txt=await r.text();let j=null;try{j=txt?JSON.parse(txt):null}catch(e){}
 if(!r.ok){const e={cod:'http',status:r.status,msg:String((j&&(j.message||j.msg))||txt||''),code:j&&j.code};
  if((r.status===404||r.status===400)&&/PGRST205|42P01|PGRST200|does not exist|schema cache/.test(txt))e.cod='falta';throw e}
 return j}
function persistir(){const h=JSON.stringify(rows);ultimo=h;try{localStorage.setItem(CACHE,h)}catch(e){}}
function refrescar(){try{if(typeof render==='function'&&$('#sheet').classList.contains('hidden'))render();if(typeof schedule==='function')schedule();if(typeof calSync==='function')calSync(false)}catch(e){}}
async function leer(){if(cargando||!conectado()||!enLin())return;cargando=true;
 try{const j=await api('GET',TABLA+'?select=*&order=creado.desc&limit=2000');falta=false;const h=JSON.stringify(j||[]);if(h!==ultimo){rows=j||[];persistir();refrescar()}}
 catch(e){if(e&&e.cod==='falta')falta=true}finally{cargando=false}}
/* Tiempo real: cualquier cambio (hecho en otro celular o en el panel) se ve al instante */
let ws=null,hb=null,rf=0,reint=0;
async function rt(){if(ws||falta||!conectado()||!window.WebSocket||!enLin())return;const tok=await token();if(!tok||ws)return;const s=st();let w;
 try{w=new WebSocket((s.url||BASE0).replace(/^http/,'ws')+'/realtime/v1/websocket?apikey='+encodeURIComponent(s.anon||'')+'&vsn=1.0.0')}catch(e){return}ws=w;
 const send=(topic,event,payload)=>{try{w.send(JSON.stringify({topic,event,payload,ref:String(++rf),join_ref:'1'}))}catch(x){}};
 w.onopen=()=>{reint=0;send('realtime:agenda-recup','phx_join',{config:{broadcast:{self:false},presence:{key:''},postgres_changes:[{event:'*',schema:'public',table:TABLA}]},access_token:tok});
  clearInterval(hb);hb=setInterval(async()=>{send('phoenix','heartbeat',{});const t=await token();if(t)send('realtime:agenda-recup','access_token',{access_token:t})},25000)};
 w.onmessage=e=>{try{let m=JSON.parse(e.data);if(Array.isArray(m))m={event:m[3]};if(m.event==='postgres_changes')setTimeout(leer,250)}catch(x){}};
 w.onclose=()=>{clearInterval(hb);ws=null;if(!document.hidden&&conectado()&&!falta){reint++;setTimeout(rt,Math.min(60000,2000*reint))}};
 w.onerror=()=>{try{w.close()}catch(x){}}}
function pararRt(){clearInterval(hb);if(ws){const w=ws;ws=null;w.onclose=null;try{w.close()}catch(e){}}}
{const s0=window.onWebSync;window.onWebSync=function(r){const x=s0&&s0.apply(this,arguments);leer();return x};
 const r0=window.onWebResume;window.onWebResume=function(){const x=r0&&r0.apply(this,arguments);leer();rt();return x};
 const p0=window.onWebPause;window.onWebPause=function(){const x=p0&&p0.apply(this,arguments);pararRt();return x}}
addEventListener('online',()=>{leer();rt()});
setTimeout(()=>{leer();rt()},1800);setInterval(()=>{if(!document.hidden)leer()},90000);

/* ---------- Consultas ---------- */
const filaDe=(a,f)=>a&&a.webId?rows.find(r=>r.inscripcion_id===a.webId&&r.fecha_original===f):null;
/** ¿La alumna faltó a la clase de ese dia? → la fila o null */
const aus=(a,f)=>filaDe(a,f)||null;
/** Clases de recuperacion de ese dia, con la forma de los grupos de clasesDel() */
function grupos(f){const dw=pd(f).getDay();return rows.filter(r=>r.nueva_fecha===f&&r.nueva_hora&&r.estado!=='ausente').map(r=>{const a=alumnaDe(r);
  if(!a||a.estado==='baja')return null;return{curso:a.curso||r.servicio_id,p:{ini:hh(r.nueva_hora),fin:hh(r.nueva_hora_fin),dow:dw},horario:f,al:[a],aus:[],rc:r,f}}).filter(Boolean)}
/** Fechas de clase de la alumna (su horario fijo semanal desde que empezo) → [{f,ini,fin,nro}] */
function fechasClase(a){const c1=(window.CURSOS_1DIA||[]).find(c=>c.id===a.curso);
 if(c1)return[{f:c1.fecha,ini:c1.ini,fin:c1.fin,nro:1,uno:true}];
 if(!c1){const m=String(a.horario||'').match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}:\d{2})(?:\s*[–—-]\s*(\d{2}:\d{2}))?/);if(m)return[{f:m[3]+'-'+m[2]+'-'+m[1],ini:m[4],fin:m[5]||'',nro:1,uno:true}]}
 const P=partesH(a.horario).map(leerH).filter(Boolean);if(!P.length||!a.inicio)return[];
 const c=cur(a.curso),meses=c.tipo==='mensual'?(parseInt(a.meses||c.meses,10)||0):0;
 let hasta=addD(today(),42);
 if(meses>0){const d=pd(a.inicio);d.setMonth(d.getMonth()+meses);const finC=addD(iso(d),-1);if(finC>hasta)hasta=finC}
 if(diff(hasta,a.inicio)>1500)hasta=addD(a.inicio,1500);
 const out=[],larga=diff(hasta,a.inicio)>1500;let n=0;
 for(let f=a.inicio;f<=hasta;f=addD(f,1)){if(a.susp&&f>=a.susp)break;const dw=pd(f).getDay();
  P.filter(p=>p.dow===dw).sort((x,y)=>mins(x.ini)-mins(y.ini)).forEach(p=>{n++;out.push({f,ini:p.ini,fin:p.fin,nro:larga?null:n})})}
 rows.filter(r=>r.inscripcion_id===a.webId&&!out.some(x=>x.f===r.fecha_original)).forEach(r=>out.push({f:r.fecha_original,ini:hh(r.hora_original)||'',fin:'',nro:r.clase_nro||null,extra:true}));
 return out.sort((x,y)=>x.f.localeCompare(y.f)||mins(x.ini||'0:0')-mins(y.ini||'0:0'))}
const itemDe=(a,f)=>fechasClase(a).find(x=>x.f===f)||null;
const durDe=it=>it&&it.fin&&mins(it.fin)>mins(it.ini||'0:0')?mins(it.fin)-mins(it.ini):120;
const guion=n=>n?' – clase '+n:'';

/* ---------- Mensajes y avisos ---------- */
function msgRecup(a,r){const c=nomCurso(a,r);
 return '¡Hola '+nom1(a.nombre)+'! 💄 Soy Tania Sanabria. Te reagendé tu clase de *'+c+'*'+(r.clase_nro?' (clase '+r.clase_nro+')':'')+' del '+fLarga(r.fecha_original)+' para el *'+fLarga(r.nueva_fecha)+'* de *'+hh(r.nueva_hora)+' a '+hh(r.nueva_hora_fin)+' hs*.\n📍 '+NEGOCIO.direccion+'.'+(NEGOCIO.mapa?'\n🗺️ Ubicación: '+NEGOCIO.mapa:'')+'\n¡Te espero! ✨'}
function calItems(){const c=DB.cfg,out=[],[h0,m0]=String(c.hora||'09:00').split(':').map(Number);
 rows.filter(r=>r.estado!=='ausente'&&r.nueva_fecha&&r.nueva_hora).forEach(r=>{const a=alumnaDe(r);if(!a||a.estado==='baja')return;
  const d=pd(r.nueva_fecha);d.setHours(...hh(r.nueva_hora).split(':').map(Number),0,0);const st0=d.getTime(),en=st0+(mins(hh(r.nueva_hora_fin))-mins(hh(r.nueva_hora)))*60000;
  const dv=pd(addD(r.nueva_fecha,-1));dv.setHours(h0||9,m0||0,0,0);const antes=Math.max(0,Math.round((st0-dv.getTime())/60000));
  out.push({key:'rc:'+r.id,title:'🔁 Recuperación: '+nomCurso(a,r)+guion(r.clase_nro)+' – '+a.nombre,start:st0,end:en,rem:[...new Set([60,antes])],
   desc:'Clase de recuperación (solo esta alumna)\nAlumna: '+a.nombre+'\nTel: '+(a.tel||'')+'\nCurso: '+nomCurso(a,r)+guion(r.clase_nro)+'\nClase original: '+fLarga(r.fecha_original)+(r.nota?'\nNota: '+r.nota:'')+'\n— Tania Agenda'})});
 return out}
function recordatorios(){const c=DB.cfg,L=[],[h0,m0]=String(c.hora||'09:00').split(':').map(Number),ahora=Date.now();
 rows.filter(r=>r.estado==='reagendada'&&r.nueva_fecha&&r.nueva_hora).forEach(r=>{const a=alumnaDe(r);if(!a||a.estado==='baja')return;
  const d=pd(r.nueva_fecha);d.setHours(...hh(r.nueva_hora).split(':').map(Number),0,0);const dv=pd(addD(r.nueva_fecha,-1));dv.setHours(h0||9,m0||0,0,0);
  const t=nomCurso(a,r)+guion(r.clase_nro);
  if(d.getTime()-3600000>ahora)L.push({id:hash(r.id+'rc1'),at:d.getTime()-3600000,title:'🔁 En 1 hora: recuperación de '+a.nombre,body:t+' a las '+hh(r.nueva_hora)});
  if(dv.getTime()>ahora)L.push({id:hash(r.id+'rc0'),at:dv.getTime(),title:'🔁 Mañana: recuperación de '+a.nombre,body:t+' a las '+hh(r.nueva_hora)})});
 return L}

/* ---------- Tarjetas del calendario ---------- */
function chipEstado(r){return r.estado==='recuperada'?'<span class="chip ok">✓ Asistió</span>':r.estado==='reagendada'?'<span class="chip rc-re">🔁 Reagendada</span>':'<span class="chip warn">Ausente · sin reagendar</span>'}
function card(g){const r=g.rc,a=g.al[0];
 return '<div class="card clase recup" data-rc-edit="'+r.id+'"><div class="bar" style="background:#b8860b"></div><div class="tm"><b>'+g.p.ini+'</b><small>a '+g.p.fin+'</small></div>'
 +'<div class="bd"><b>🔁 Recuperación: '+esc(nomCurso(a,r))+guion(r.clase_nro)+'</b><p><span class="alu">'+esc(nom2(a.nombre))+'</span></p>'
 +'<p>'+chipEstado(r)+' <small>Faltó el '+fCorta(r.fecha_original)+'</small></p>'+(r.nota?'<p class="rc-nota">'+esc(r.nota)+'</p>':'')+'</div>'
 +'<div class="rt"><small>Alumna</small><div class="money">1</div></div><button class="wa" data-rc-wa="'+r.id+'" aria-label="Avisar por WhatsApp">✆</button></div>'}
/** Pie de la tarjeta de una clase normal: ausentes de ese dia + boton para marcar una ausencia */
function extra(g){if(g.rc||!g.f)return '';let h='';
 if(g.aus&&g.aus.length)h+='<p class="rc-aus">'+g.aus.map(a=>{const r=aus(a,g.f);if(!r)return '';
  const t=r.estado==='ausente'?'faltó · sin reagendar':r.estado==='recuperada'?'faltó · recuperó el '+fCorta(r.nueva_fecha):'faltó · reagendada al '+fCorta(r.nueva_fecha)+' '+hh(r.nueva_hora);
  return '<button type="button" class="alu aus" data-rc-edit="'+r.id+'">'+esc(nom2(a.nombre))+' · '+t+'</button>'}).join(' ')+'</p>';
 if(g.al&&g.al.length&&!(g.al.every(a=>!a.webId)))h+='<button type="button" class="rc-btn" data-rc-clase="'+g.f+'|'+esc(g.curso)+'|'+g.p.ini+'">🔁 Ausencia / reagendar</button>';
 return h}
/* ---------- Seccion "Clases y asistencia" dentro de la ficha de la alumna ---------- */
let todasAbierto=false;
const DIA_C=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
function estadoClase(a,it){const r=filaDe(a,it.f),hoy=today();
 if(r){if(r.estado==='ausente')return{k:'falto',r};if(r.estado==='recuperada')return{k:'recuperada',r};return{k:'reagendada',r}}
 return{k:it.f<hoy?'asistio':it.f===hoy?'hoy':'proxima'}}
function chipClase(e){const r=e.r;
 if(e.k==='falto')return '<span class="chip warn">Faltó · sin reagendar</span>';
 if(e.k==='reagendada')return '<span class="chip rc-re">🔁 Reagendada al '+fCorta(r.nueva_fecha)+' '+hh(r.nueva_hora)+'</span>';
 if(e.k==='recuperada')return '<span class="chip ok">Recuperada ✓ '+fCorta(r.nueva_fecha)+'</span>';
 if(e.k==='asistio')return '<span class="chip ok">Asistió</span>';
 if(e.k==='hoy')return '<span class="chip">Hoy</span>';
 return '<span class="chip mut">Próxima</span>'}
function accionesClase(a,it,e){const f=it.f,b=(cls,atr,txt)=>'<button type="button" class="rc-a '+cls+'" '+atr+'="'+f+'">'+txt+'</button>';
 if(e.k==='falto')return b('','data-rc-cl-re','🔁 Reagendar')+b('ok','data-rc-cl-ok','✓ Asistió');
 if(e.k==='reagendada')return b('','data-rc-cl-re','✎ Editar')+b('ok','data-rc-cl-asis','✅ Asistió')+b('','data-rc-cl-quitar','Quitar');
 if(e.k==='recuperada')return b('','data-rc-cl-re','Ver');
 return b('bad','data-rc-cl-falto','✗ Faltó')+b('','data-rc-cl-re','🔁 Reagendar')}
function filaSec(a,it){const e=estadoClase(a,it),d=pd(it.f),r=e.r;
 return '<div class="rc-cl e-'+e.k+'"><div class="rc-cl-t"><b>'+DIA_C[d.getDay()]+' '+d.getDate()+'</b><small>'+(it.nro?'Clase '+it.nro:'Clase')+(it.ini?' · '+esc(fHora(it)):'')+'</small></div>'
 +'<div class="rc-cl-e">'+chipClase(e)+(r&&r.nota?'<small class="rc-nota">'+esc(r.nota)+'</small>':'')+'</div>'
 +'<div class="rc-cl-a">'+accionesClase(a,it,e)+'</div></div>'}
function seccionAlumna(a){if(!a||a.estado==='baja')return '';if(seccionAlumna._id!==a.id){seccionAlumna._id=a.id;todasAbierto=false}
 const cab='<section class="rc-sec" id="rc-sec" data-aid="'+esc(a.id)+'"><div class="rc-sec-h"><b>📅 Clases y asistencia</b></div>';
 if(!a.webId)return cab+'<p class="rc-ayuda">Esta alumna todavía no se sincronizó con la web. Esperá unos segundos y volvé a abrir su ficha.</p></section>';
 const F=fechasClase(a),hoy=today();
 let aviso='';
 if(!conectado())aviso='<div class="alert warn">Para guardar faltas y reagendamientos la agenda tiene que estar conectada con la web (Menú → Conexión con la web).</div>';
 else if(falta)aviso='<div class="alert warn">Falta activar el reagendamiento de clases en el servidor. Avisale a Harold.</div>';
 else if(!enLin())aviso='<div class="alert warn">📴 Sin conexión: se muestran los últimos datos guardados. Para cambiar algo hace falta internet.</div>';
 if(!F.length)return cab+aviso+'<p class="rc-ayuda">Esta alumna no tiene día y horario de clase asignado, así que no se pueden calcular las fechas. Asignale el horario arriba y guardá.</p><div class="row rc-otra"><input type="date" id="rc-otra" value="'+hoy+'" aria-label="Fecha de la clase"><button type="button" class="btn ghost" data-rc-cl-otra style="margin-top:0">Marcar esa clase</button></div></section>';
 const mias=F.map(it=>({it,e:estadoClase(a,it)}));
 const cnt=(k)=>mias.filter(x=>x.e.k===k).length;
 const res=[cnt('asistio')+' asistió',cnt('falto')+' faltó',cnt('reagendada')+' reagendada'+(cnt('reagendada')===1?'':'s'),cnt('recuperada')+' recuperada'+(cnt('recuperada')===1?'':'s'),(cnt('proxima')+cnt('hoy'))+' próxima'+((cnt('proxima')+cnt('hoy'))===1?'':'s')].join(' · ');
 const mes=hoy.slice(0,7),meses=[...new Set(F.map(x=>x.f.slice(0,7)))].sort();
 let idx=meses.findIndex(m=>m>=mes);if(idx<0)idx=meses.length-1;
 const vis=new Set(meses.slice(Math.max(0,idx-2),idx+3));
 const mostrar=todasAbierto?F:F.filter(x=>vis.has(x.f.slice(0,7)));
 let cuerpo='',mAct='';
 mostrar.forEach(it=>{const m=it.f.slice(0,7);if(m!==mAct){mAct=m;cuerpo+='<div class="rc-mes'+(m===mes?' hoy':'')+'">'+esc(mesTxt(m))+(m===mes?' · mes actual':'')+'</div>'}cuerpo+=filaSec(a,it)});
 const mas=F.length>mostrar.length||todasAbierto?'<button type="button" class="rc-mas" data-rc-cl-todas>'+(todasAbierto?'Ver menos':'Ver todas las clases ('+F.length+')')+'</button>':'';
 const c1=(window.CURSOS_1DIA||[]).find(c=>c.id===a.curso);
 return cab+'<p class="rc-res">'+F.length+' clase'+(F.length===1?'':'s')+' · '+res+'</p>'+aviso
  +'<p class="rc-ayuda">'+(c1?'Curso de un día. ':'')+'Las clases pasadas figuran como <b>Asistió</b> salvo que marques <b>✗ Faltó</b>. Si faltó, tocá <b>🔁 Reagendar</b> para pasar solo esa clase a otro día.</p>'
  +'<div class="rc-lista">'+cuerpo+'</div>'+mas
  +'<details class="rc-otra-d"><summary>Otra fecha (clase que no figura en la lista)</summary><div class="row rc-otra"><input type="date" id="rc-otra" value="'+hoy+'" aria-label="Fecha de la clase"><button type="button" class="btn ghost" data-rc-cl-otra style="margin-top:0">Marcar esa clase</button></div></details></section>'}
function refrescarSeccion(a){const el=document.getElementById('rc-sec');if(!el||!a)return;const t=document.createElement('div');t.innerHTML=seccionAlumna(a);if(t.firstElementChild)el.replaceWith(t.firstElementChild)}
function alumnaActual(){const el=document.getElementById('rc-sec');return el&&el.dataset.aid?DB.alumnas.find(x=>x.id===el.dataset.aid):null}
function volverFicha(a){return()=>{const viva=DB.alumnas.find(x=>x.id===a.id)||a;formAlumna(viva)}}
async function accionRapida(a,f,tipo,btn){
 if(!listo()||sinSync(a))return;const it=itemDe(a,f)||{f,ini:'09:00',fin:'',nro:null},row=filaDe(a,f);
 const refrescar2=()=>{persistir();refrescar();refrescarSeccion(a)};
 try{btn.disabled=true;
  if(tipo==='falto'){const res=await api('POST',TABLA+'?on_conflict=inscripcion_id,fecha_original&select=*',{inscripcion_id:a.webId,fecha_original:f,hora_original:it.ini||null,clase_nro:it.nro||null,estado:'ausente'},'resolution=merge-duplicates,return=representation');const r=res&&res[0];if(r)rows=rows.filter(y=>y.id!==r.id&&!(y.inscripcion_id===r.inscripcion_id&&y.fecha_original===r.fecha_original)).concat(r);toast('Falta registrada ✓');refrescar2();return}
  if(!row)return;
  if(tipo==='ok'){if(!confirm('¿'+nom1(a.nombre)+' sí vino a la clase del '+fLarga(f)+'? Se borra la falta'+(row.nueva_fecha?' y la clase de recuperación.':'.')))return;
   await api('DELETE',TABLA+'?id=eq.'+row.id);rows=rows.filter(y=>y.id!==row.id);toast('Marcada como asistió ✓');refrescar2();return}
  const parchar=async d=>{const res=await api('PATCH',TABLA+'?id=eq.'+row.id+'&select=*',d,'return=representation');const r=res&&res[0];if(r)rows=rows.map(y=>y.id===r.id?r:y);else throw{cod:'http',msg:'no'}};
  if(tipo==='asis'){await parchar({estado:'recuperada'});toast('Asistió a la recuperación ✓');refrescar2();return}
  if(tipo==='quitar'){if(!confirm('¿Quitar el reagendamiento? La alumna sigue marcada como ausente y la clase de recuperación se elimina del calendario.'))return;await parchar({estado:'ausente',nueva_fecha:null,nueva_hora:null,nueva_hora_fin:null});toast('Reagendamiento quitado');refrescar2();return}
 }catch(er){btn.disabled=false;if(er&&er.cod==='falta'){falta=true;avisoFalta()}else toast(errTxt(er))}}

/* ---------- Pantallas (sheets) ---------- */
function errTxt(e){if(!e)return 'No se pudo guardar. Probá de nuevo.';
 if(e.cod==='sin-web')return 'Primero conectá la agenda con la web (Ajustes → Conexión con la web).';
 if(e.cod==='sin-sesion')return 'La sesión con la web venció. Abrí Ajustes → Conexión con la web y volvé a entrar.';
 if(e.cod==='offline')return '📴 Sin conexión: para reagendar una clase hace falta internet. Probá de nuevo cuando vuelva la señal.';
 if(e.cod==='falta')return 'Todavía no está activada la función de reagendar clases en el servidor.';
 if(/INSCRIPCION_CANCELADA/.test(e.msg||''))return 'La inscripción de esta alumna está cancelada.';
 if(/INSCRIPCION_NO_EXISTE/.test(e.msg||''))return 'Esa inscripción ya no existe en la web.';
 if(/hora_fin|coherente/.test(e.msg||''))return 'La hora de fin tiene que ser posterior a la de inicio.';
 return 'No se pudo guardar'+(e.status?' (error '+e.status+')':'')+'. Probá de nuevo.'}
function avisoFalta(){sheet('Reagendar clase','<div class="alert warn"><b>Falta activar esta función en el servidor.</b><br>Para poder reagendar clases hay que aplicar una vez la actualización de la base de datos (<small>supabase/migracion-reagendar-clase-2026-12-14.sql</small>). Avisale a Harold: es un paso único y no se pierde nada.</div><button class="btn ghost" data-close2>Entendido</button>',b=>{b.onclick=e=>{if(e.target.closest('[data-close2]'))close()}})}
function listo(){if(!conectado()){toast('Primero conectá la agenda con la web (Ajustes → Conexión con la web).');return false}
 if(falta){avisoFalta();return false}return true}
function sinSync(a){if(a&&a.webId)return false;toast('Esta alumna todavía no se sincronizó con la web. Esperá unos segundos y probá de nuevo.');return true}
const fHora=it=>(it.ini||'')+(it.fin?'–'+it.fin:'');
function filaClase(it,r){return '<button type="button" class="rc-fila'+(r?' tiene':'')+'" data-k="'+it.f+'"><span class="rc-n">'+(it.nro?'Clase '+it.nro:'Clase')+'</span><span class="rc-d">'+esc(cap(fLarga(it.f)))+'<small>'+esc(fHora(it))+'</small></span>'+(r?chipEstado(r):'<span class="rc-go">Ausente ›</span>')+'</button>'}
function itemDeFila(a,r){return itemDe(a,r.fecha_original)||{f:r.fecha_original,ini:hh(r.hora_original)||'09:00',fin:'',nro:r.clase_nro}}
/** Pantalla "Clases de <alumna>": pendientes, proximas, anteriores y otra fecha */
function abrirClases(a){if(!listo()||sinSync(a))return;const hoy=today(),F=fechasClase(a),mias=rows.filter(r=>r.inscripcion_id===a.webId);
 const pend=mias.filter(r=>r.estado!=='recuperada').sort((x,y)=>(x.nueva_fecha||x.fecha_original).localeCompare(y.nueva_fecha||y.fecha_original));
 const prox=F.filter(x=>x.f>=hoy).slice(0,6),pas=F.filter(x=>x.f<hoy&&x.f>=addD(hoy,-60)).slice(-6).reverse();
 const rec=mias.filter(r=>r.estado==='recuperada').sort((x,y)=>y.nueva_fecha.localeCompare(x.nueva_fecha)).slice(0,3);
 const cab='<div class="rc-head"><b>'+esc(a.nombre)+'</b><span>'+esc(nomCurso(a))+'</span><span class="rc-h">🕒 '+(partesH(a.horario).map(esc).join(' · ')||'Sin horario fijo')+'</span></div>'
  +'<p class="rc-ayuda">Elegí la clase a la que <b>faltó</b> y pasala a otro día y hora. Solo se mueve esa clase de esa alumna: su horario fijo y el curso no cambian.</p>';
 const sec=(t,l)=>l?'<div class="grp">'+t+'</div>'+l:'';
 const pf=pend.map(r=>'<button type="button" class="rc-fila tiene" data-k="'+r.fecha_original+'"><span class="rc-n">'+(r.clase_nro?'Clase '+r.clase_nro:'Clase')+'</span><span class="rc-d">Faltó el '+esc(fLarga(r.fecha_original))+'<small>'+(r.estado==='reagendada'?'Nueva: '+esc(cap(fLarga(r.nueva_fecha)))+' · '+hh(r.nueva_hora)+'–'+hh(r.nueva_hora_fin):'Todavía sin nueva fecha')+'</small></span>'+chipEstado(r)+'</button>').join('');
 const html=cab+sec('Ausencias y reagendadas',pf)+sec('Próximas clases',prox.map(x=>filaClase(x,filaDe(a,x.f))).join('')||'<div class="empty">No hay próximas clases con horario fijo.</div>')
  +sec('Clases anteriores',pas.map(x=>filaClase(x,filaDe(a,x.f))).join(''))
  +sec('Ya recuperadas',rec.map(r=>'<div class="rc-fila hecha"><span class="rc-n">'+(r.clase_nro?'Clase '+r.clase_nro:'Clase')+'</span><span class="rc-d">Faltó el '+esc(fCorta(r.fecha_original))+'<small>Recuperó el '+esc(fLarga(r.nueva_fecha))+'</small></span><span class="chip ok">✓</span></div>').join(''))
  +'<div class="grp">Otra fecha</div><p class="rc-ayuda">Para una clase que no figura arriba (horario no fijo o fecha distinta).</p><div class="row"><input type="date" id="rc-otra" value="'+hoy+'"><button type="button" class="btn ghost" id="rc-otrab" style="margin-top:0">Marcar esa clase</button></div>';
 sheet('Clases de '+nom2(a.nombre),html,b=>{b.oninput=null;b.onchange=null;b.onclick=e=>{const x=e.target.closest('button');if(!x)return;
  if(x.id==='rc-otrab'){const f=b.querySelector('#rc-otra').value;if(!/^\d{4}-\d{2}-\d{2}$/.test(f))return toast('Elegí la fecha de la clase');const p=partesH(a.horario).map(leerH).filter(Boolean)[0];
   formReagendar(a,itemDe(a,f)||{f,ini:p?p.ini:'09:00',fin:p?p.fin:'',nro:null},()=>abrirClases(a));return}
  if(x.dataset.k){const f=x.dataset.k,r=filaDe(a,f);formReagendar(a,r?itemDeFila(a,r):itemDe(a,f)||{f,ini:'09:00',fin:'',nro:null},()=>abrirClases(a))}}})}
/** Desde la tarjeta de una clase del dia: elegir cual alumna falto */
function abrirClaseDia(clave){const[f,curso,ini]=clave.split('|');if(!listo())return;const g=clasesDel(f).find(x=>!x.rc&&x.curso===curso&&x.p.ini===ini);if(!g)return toast('No encontré esa clase');
 if(g.al.length===1&&!(g.aus&&g.aus.length)){const a=g.al[0];if(sinSync(a))return;const r=filaDe(a,f);formReagendar(a,r?itemDeFila(a,r):{f,ini:g.p.ini,fin:g.p.fin||'',nro:(itemDe(a,f)||{}).nro||null},null);return}
 const fila=(a,r)=>'<button type="button" class="rc-fila'+(r?' tiene':'')+'" data-a="'+a.id+'"><span class="rc-d">'+esc(a.nombre)+'<small>'+(r?(r.estado==='ausente'?'Faltó · sin reagendar':r.estado==='recuperada'?'Faltó · ya recuperó':'Faltó · nueva clase '+esc(fCorta(r.nueva_fecha))+' '+hh(r.nueva_hora)):'Marcar que faltó y reagendar')+'</small></span>'+(r?chipEstado(r):'<span class="rc-go">Ausente ›</span>')+'</button>';
 const html='<div class="rc-head"><b>'+esc(nomCurso({curso}))+'</b><span>'+esc(fLarga(f))+' · '+g.p.ini+(g.p.fin?'–'+g.p.fin:'')+'</span></div><p class="rc-ayuda">Tocá a la alumna que <b>faltó</b> a esta clase. Solo se mueve su clase: el curso y las demás alumnas siguen igual.</p>'
  +'<div class="grp">Alumnas de esta clase</div>'+g.al.map(a=>fila(a,null)).join('')+(g.aus.length?'<div class="grp">Ya marcadas ausentes</div>'+g.aus.map(a=>fila(a,aus(a,f))).join(''):'');
 sheet('Ausencia · '+fCorta(f),html,b=>{b.oninput=null;b.onchange=null;b.onclick=e=>{const x=e.target.closest('[data-a]');if(!x)return;const a=DB.alumnas.find(y=>y.id===x.dataset.a);if(!a||sinSync(a))return;
  const r=filaDe(a,f);formReagendar(a,r?itemDeFila(a,r):{f,ini:g.p.ini,fin:g.p.fin||'',nro:(itemDe(a,f)||{}).nro||null},null)}})}
/** Ocupado ese dia (para elegir hora sin chocar) y choques con la nueva clase */
function analizar(S){const{a,nf,hi,hf,row}=S,A=mins(hi),B=mins(hf),malo=[],info=[],lista=[];
 activos().filter(o=>o.fecha===nf&&o.hora&&!(typeof sinHora==='function'&&sinHora(o))).forEach(o=>{const i=mins(o.hora),fi=i+(typeof durOcupa==='function'?durOcupa(o):num(o.dur||60)),t=o.hora+'–'+hm(fi)+' '+esc(o.nombre);lista.push({i,t});if(i<B&&A<fi)malo.push('turno de '+esc(o.nombre)+' ('+o.hora+'–'+hm(fi)+')')});
 clasesDel(nf).forEach(g=>{if(g.rc&&row&&g.rc.id===row.id)return;const pres=g.al.filter(x=>x.modalidad!=='virtual'&&x.id!==a.id);if(!pres.length)return;const i=mins(g.p.ini),fi=g.p.fin?mins(g.p.fin):i+120;
  lista.push({i,t:g.p.ini+(g.p.fin?'–'+g.p.fin:'')+' '+(g.rc?'🔁':'🎓')+' '+esc(cur(g.curso).nombre)});
  if(!(i<B&&A<fi))return;
  if(g.curso===a.curso&&!g.rc)info.push('Se suma a la clase regular de '+esc(cur(g.curso).nombre)+' ('+g.p.ini+(g.p.fin?'–'+g.p.fin:'')+') con '+pres.length+' alumna'+(pres.length>1?'s':''));
  else malo.push((g.rc?'clase de recuperación':'clase')+' de '+esc(cur(g.curso).nombre)+' ('+g.p.ini+(g.p.fin?'–'+g.p.fin:'')+')')});
 const d=pd(nf).getDay(),h=NEGOCIO.horario&&NEGOCIO.horario[d];let aviso='';
 if(nf<today())aviso='La fecha ya pasó.';else if(!h)aviso='Ese día el estudio no tiene horario habitual (domingo).';else if(A<mins(h[0])||B>mins(h[1]))aviso='Fuera del horario habitual del estudio ('+h[0]+'–'+h[1]+').';
 lista.sort((x,y)=>x.i-y.i);return{malo,info,lista,aviso}}
function pintarAviso(b,S){const r=analizar(S);let w='';
 if(r.malo.length)w+='<div class="alert bad">⚠️ Ese horario ya está ocupado: '+r.malo.join('; ')+'</div>';
 if(r.aviso)w+='<div class="alert warn">'+r.aviso+'</div>';
 if(r.info.length)w+='<div class="alert ok">✓ '+r.info.join('; ')+'</div>';
 if(!r.malo.length&&!r.aviso&&!r.info.length)w='<div class="alert ok">✓ Horario disponible</div>';
 if(r.lista.length)w+='<div class="ocup-dia"><b>Ocupado ese día:</b> '+r.lista.map(x=>x.t).join(' · ')+'</div>';
 b.querySelector('#rc-warn').innerHTML=w;return r}
/** Formulario: reagendar (o ver / editar / cancelar / marcar asistencia) la clase de UNA alumna */
function formReagendar(a,item,volver){if(!listo()||sinSync(a))return;let row=filaDe(a,item.f);const dur0=durDe(item);
 let nf=row&&row.nueva_fecha||addD(item.f,7),hi=row&&row.nueva_hora?hh(row.nueva_hora):(item.ini||'09:00'),dur=row&&row.nueva_hora?mins(hh(row.nueva_hora_fin))-mins(hi):dur0;
 if(!row||!row.nueva_fecha){if(nf<=today())nf=addD(today(),1)}
 let hf=row&&row.nueva_hora_fin?hh(row.nueva_hora_fin):hhmm(mins(hi)+dur);
 const nombreC=nomCurso(a,row),est=row?row.estado:null;
 const cabecera='<div class="rc-head"><b>'+esc(a.nombre)+'</b><span>'+esc(nombreC)+(item.nro?' – clase '+item.nro:'')+'</span><span class="rc-h">Clase original: '+esc(fLarga(item.f))+(item.ini?' · '+esc(fHora(item)):'')+'</span>'+(row?'<span>'+chipEstado(row)+'</span>':'')+'</div>'
  +'<p class="rc-ayuda">Solo se mueve <b>esta clase de esta alumna</b>. El horario fijo del curso y las demás alumnas no cambian.</p>';
 const H=()=>cabecera+(est==='recuperada'?'<div class="alert ok">✓ Asistió a la clase de recuperación del '+esc(fLarga(row.nueva_fecha))+' · '+hh(row.nueva_hora)+'–'+hh(row.nueva_hora_fin)+'.</div>':
  '<label class="f" for="rc-f">Nueva fecha</label><input type="date" id="rc-f" value="'+nf+'"><div class="row"><div><label class="f" for="rc-hi">Desde</label><input type="time" step="900" id="rc-hi" value="'+hi+'"></div><div><label class="f" for="rc-hf">Hasta</label><input type="time" step="900" id="rc-hf" value="'+hf+'"></div></div><div id="rc-warn"></div>'
  +'<label class="f" for="rc-no">Nota (opcional)</label><textarea id="rc-no" rows="2" maxlength="500" placeholder="Motivo de la falta, acuerdo con la alumna…">'+esc(row&&row.nota||'')+'</textarea>')
  +(est==='recuperada'?'<button type="button" class="btn ghost" id="rc-noasis">↩ Quitar asistencia</button>'
   :'<button type="button" class="btn gold" id="rc-ok">'+(est==='reagendada'?'Guardar cambios':'Guardar reagendamiento')+'</button>'
    +(est==='reagendada'?'<button type="button" class="btn" id="rc-asis">✅ Asistió a la clase de recuperación</button><button type="button" class="btn wab" id="rc-wa">✆ Avisar a '+esc(nom1(a.nombre))+' por WhatsApp</button><p class="rc-ayuda">Se abre WhatsApp con el mensaje escrito: lo enviás vos.</p><button type="button" class="btn ghost" id="rc-quitar">Quitar el reagendamiento (sigue ausente)</button>'
     :est==='ausente'?'':'<button type="button" class="btn ghost" id="rc-aus">Solo marcar ausente (la reagendo después)</button>')
    +(row?'<button type="button" class="btn danger" id="rc-anular">Anular la ausencia (sí vino a su clase)</button>':''));
 const S={a,nf,hi,hf,row};
 sheet(est==='reagendada'||est==='recuperada'?'Clase de recuperación':'Reagendar clase',H(),b=>{
  const leer2=()=>{const g=id=>b.querySelector(id);if(!g('#rc-f'))return;S.nf=g('#rc-f').value||S.nf;S.hi=g('#rc-hi').value||S.hi;S.hf=g('#rc-hf').value||S.hf;S.nota=g('#rc-no').value.trim()};
  if(b.querySelector('#rc-warn'))pintarAviso(b,S);
  b.onchange=null;b.oninput=e=>{const id=e.target.id;if(id==='rc-hi'){const v=e.target.value;if(/^\d{2}:\d{2}$/.test(v)){b.querySelector('#rc-hf').value=hhmm(mins(v)+dur)}}
   else if(id==='rc-hf'){const v=e.target.value,i=b.querySelector('#rc-hi').value;if(/^\d{2}:\d{2}$/.test(v)&&mins(v)>mins(i))dur=mins(v)-mins(i)}
   if(['rc-f','rc-hi','rc-hf'].includes(id)){leer2();if(S.nf&&S.hi&&S.hf)pintarAviso(b,S)}};
  b.onclick=async e=>{const x=e.target.closest('button');if(!x||x.disabled||!x.id||x.id.indexOf('rc-')!==0)return;
   const base={inscripcion_id:a.webId,fecha_original:item.f,hora_original:item.ini||null,clase_nro:item.nro||null};
   const fin=()=>{persistir();refrescar();if(volver)volver();else close()};
   const hecho=async(fn,msg)=>{x.disabled=true;try{await fn();toast(msg);fin()}catch(er){x.disabled=false;if(er&&er.cod==='falta'){falta=true;avisoFalta()}else toast(errTxt(er))}};
   const guardarFila=async d=>{const res=await api('POST',TABLA+'?on_conflict=inscripcion_id,fecha_original&select=*',Object.assign({},base,d),'resolution=merge-duplicates,return=representation');const r=res&&res[0];if(r){rows=rows.filter(y=>y.id!==r.id&&!(y.inscripcion_id===r.inscripcion_id&&y.fecha_original===r.fecha_original)).concat(r);row=r}};
   const parchar=async d=>{const res=await api('PATCH',TABLA+'?id=eq.'+row.id+'&select=*',d,'return=representation');const r=res&&res[0];if(r){rows=rows.map(y=>y.id===r.id?r:y);row=r}else throw{cod:'http',msg:'no'}};
   if(x.id==='rc-ok'){leer2();if(!/^\d{4}-\d{2}-\d{2}$/.test(S.nf))return toast('Elegí la nueva fecha');if(!/^\d{2}:\d{2}$/.test(S.hi)||!/^\d{2}:\d{2}$/.test(S.hf))return toast('Elegí la hora de inicio y de fin');if(mins(S.hf)<=mins(S.hi))return toast('La hora de fin tiene que ser posterior a la de inicio');
    if(S.nf===item.f&&S.hi===(item.ini||'')&&row==null&&!confirm('La nueva fecha y hora son las mismas de la clase original. ¿Guardar igual?'))return;
    const r=analizar(S);if(r.malo.length&&!confirm('Ese horario ya está ocupado: '+r.malo.join('; ').replace(/&amp;/g,'&')+'.\n\n¿Guardar igual?'))return;
    await hecho(()=>guardarFila({estado:'reagendada',nueva_fecha:S.nf,nueva_hora:S.hi,nueva_hora_fin:S.hf,nota:S.nota||null}),'Clase reagendada ✓ '+fLarga(S.nf)+' · '+S.hi);
    return}
   if(x.id==='rc-aus'){leer2();await hecho(()=>guardarFila({estado:'ausente',nota:S.nota||null}),'Marcada como ausente ✓');return}
   if(x.id==='rc-quitar'){if(!confirm('¿Quitar el reagendamiento? La alumna sigue marcada como ausente y la clase de recuperación se elimina del calendario.'))return;await hecho(()=>parchar({estado:'ausente',nueva_fecha:null,nueva_hora:null,nueva_hora_fin:null}),'Reagendamiento quitado');return}
   if(x.id==='rc-asis'){await hecho(()=>parchar({estado:'recuperada'}),'Asistió a la recuperación ✓');return}
   if(x.id==='rc-noasis'){await hecho(()=>parchar({estado:'reagendada'}),'Asistencia quitada');return}
   if(x.id==='rc-anular'){if(!confirm('¿Anular la ausencia de '+a.nombre+'? Se borra el reagendamiento y la clase de recuperación del calendario.'))return;
    await hecho(async()=>{await api('DELETE',TABLA+'?id=eq.'+row.id);rows=rows.filter(y=>y.id!==row.id);row=null},'Ausencia anulada');return}
   if(x.id==='rc-wa'){if(!row||row.estado!=='reagendada')return;wa(a.tel,msgRecup(a,row));return}}})}
function editarFila(id){const r=rows.find(x=>x.id===id);if(!r)return;const a=alumnaDe(r);if(!a)return toast('Esa alumna ya no está en la agenda');formReagendar(a,itemDeFila(a,r),null)}
function avisarFila(id){const r=rows.find(x=>x.id===id);if(!r||r.estado==='ausente'||!r.nueva_fecha)return;const a=alumnaDe(r);if(a)wa(a.tel,msgRecup(a,r))}
/* Toques en las tarjetas del calendario y en la ficha de la alumna (se atienden antes que el resto) */
function tocar(e){try{tocarImpl(e)}catch(err){console.log('recuperacion',err);try{toast('No se pudo abrir. Cerrá y volvé a abrir la agenda, y probá de nuevo.'+(err&&err.message?' ('+err.message+')':''))}catch(z){}}}
function tocarImpl(e){const x=e.target.closest&&e.target.closest('[data-rc-wa],[data-rc-edit],[data-rc-clase],[data-rc-alu],[data-rc-cl-falto],[data-rc-cl-re],[data-rc-cl-ok],[data-rc-cl-asis],[data-rc-cl-quitar],[data-rc-cl-todas],[data-rc-cl-otra]');if(!x)return;e.stopPropagation();e.preventDefault();
 const d=x.dataset;
 if(x.hasAttribute('data-rc-cl-todas')||x.hasAttribute('data-rc-cl-otra')||['data-rc-cl-falto','data-rc-cl-re','data-rc-cl-ok','data-rc-cl-asis','data-rc-cl-quitar'].some(k=>x.hasAttribute(k))){const a=alumnaActual();if(!a){toast('Abrí la ficha de la alumna para usar esta opción.');return}
  if(x.hasAttribute('data-rc-cl-todas')){todasAbierto=!todasAbierto;refrescarSeccion(a);return}
  if(x.hasAttribute('data-rc-cl-otra')){const f=(document.getElementById('rc-otra')||{}).value;if(!/^\d{4}-\d{2}-\d{2}$/.test(f||''))return toast('Elegí la fecha de la clase');if(!listo()||sinSync(a))return;const p=partesH(a.horario).map(leerH).filter(Boolean)[0],r=filaDe(a,f);
   formReagendar(a,r?itemDeFila(a,r):itemDe(a,f)||{f,ini:p?p.ini:'09:00',fin:p?p.fin:'',nro:null},volverFicha(a));return}
  const f=d.rcClFalto||d.rcClRe||d.rcClOk||d.rcClAsis||d.rcClQuitar;if(!f)return;
  if(d.rcClRe){if(!listo()||sinSync(a))return;const r=filaDe(a,f);formReagendar(a,r?itemDeFila(a,r):itemDe(a,f)||{f,ini:'09:00',fin:'',nro:null},volverFicha(a));return}
  accionRapida(a,f,d.rcClFalto?'falto':d.rcClOk?'ok':d.rcClAsis?'asis':'quitar',x);return}
 if(d.rcWa)avisarFila(d.rcWa);else if(d.rcEdit){if(listo())editarFila(d.rcEdit)}else if(d.rcClase)abrirClaseDia(d.rcClase);else if(d.rcAlu){const a=DB.alumnas.find(y=>y.id===d.rcAlu);if(a)abrirClases(a)}else toast('Esta opción no está disponible ahora. Probá de nuevo.');}
$('#view').addEventListener('click',tocar,true);$('#sheetB').addEventListener('click',tocar,true);
window.RC={aus,grupos,card,extra,seccionAlumna,calItems,recordatorios,abrirClases,leer,msgRecup,get filas(){return rows},get falta(){return falta},fechasClase,_set:r=>{rows=r;persistir()}};
})();
