/* panel.js · 2026-12-07 · La agenda es el lugar único: Menú con TODO lo del panel (/admin/).
 * Cada sección del panel se abre dentro de la agenda (pantalla completa, con ← volver) usando el MISMO código del panel
 * (/agenda-admin/ carga el /admin/ publicado) y la MISMA sesión de la agenda: no se ingresa dos veces.
 * La sesión la renueva solo la agenda (o la app de Android); el panel incrustado pide el token cuando lo necesita. */
(function(){
const SECC=[
 {g:'Reservas y clientas'},
 {k:'citas',i:'📥',t:'Reservas de la web',d:'Solicitudes por confirmar, incompletas (sin comprobante), citas y códigos de alumnas'},
 {k:'resumen',i:'📊',t:'Resumen',d:'Números del mes, recordatorios, lista de espera y certificados'},
 {g:'Horarios'},
 {k:'horarios',i:'🗓️',t:'Horarios, feriados y días cerrados',d:'Horario de cada semana, días cerrados/feriados y turnos especiales'},
 {g:'Servicios y academia'},
 {k:'servicios',i:'💄',t:'Servicios y precios',d:'Agregar, editar o quitar servicios, precios, seña y PDF'},
 {k:'cursos',i:'🎓',t:'Cursos, inscripciones y aula',d:'Inscripciones, alumnas del aula, clases, exámenes y pagos del aula'},
 {g:'Sitio web'},
 {k:'fotos',i:'🖼️',t:'Galería y álbumes',d:'Fotos del sitio, álbumes y portadas'},
 {k:'flyers',i:'🎨',t:'Flyers y Tarjetas',d:'Crear flyers para redes y tarjetas para imprimir'},
 {g:'Cobros y mensajes'},
 {k:'ajustes',a:'a-datos-pago',i:'💳',t:'Datos de pago y QR',d:'Cuenta, alias y QR que ven las clientas al pagar'},
 {k:'ajustes',a:'a-msg-ok',i:'💬',t:'Mensajes de WhatsApp',d:'Plantillas: confirmación, rechazo, “Si no recibiste el depósito”, acceso al aula'},
 {k:'ajustes',i:'⚙️',t:'Ajustes del sitio y mi cuenta',d:'WhatsApp, textos del sitio, agenda online y contraseña'},
];
window.PANEL_SECCIONES=SECC;
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const conectado=()=>{try{return !!(N&&N.webStatus&&JSON.parse(N.webStatus()).conectado)}catch(e){return false}};
/* ---------- Sesión compartida (la usa el panel incrustado) ---------- */
const expOk=t=>{try{const d=JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return d.exp*1000-Date.now()>90000}catch(e){return false}};
let esperan=[];const _prev=window.onWebToken;
window.onWebToken=t=>{const w=esperan;esperan=[];w.forEach(r=>r(t||''));_prev&&_prev(t)};
function tokenNuevo(){return new Promise(res=>{esperan.push(res);if(esperan.length===1){try{N.webTokenAsync()}catch(e){res('')}}setTimeout(()=>res(''),15000)})}
let cacheT='';
window.agendaSesion={
 async token(){if(cacheT&&expOk(cacheT))return cacheT;let t='';try{t=N&&N.webToken?N.webToken():''}catch(e){}
  if(!t||!expOk(t))t=await tokenNuevo();cacheT=t||'';return cacheT},
 /** Enlaces del panel que salen de la agenda: WhatsApp con la app de WhatsApp; lo demás en el navegador. */
 abrir(u){try{const x=new URL(u,location.href);
   if(N&&!N.web&&/(^|\.)whatsapp\.com$|^wa\.me$/.test(x.hostname)&&N.whatsapp){const ph=x.searchParams.get('phone')||x.pathname.replace(/\D/g,'');N.whatsapp(ph,x.searchParams.get('text')||'');return}
   if(N&&!N.web){location.href=x.href;return}   // app de Android: lo abre fuera (WhatsApp, navegador)
   window.open(x.href,'_blank','noopener')}catch(e){}},
 evento(ev){if(ev==='listo'){$('#admCarga').classList.add('hidden')}else if(ev==='sinSesion'){$('#admCarga').classList.add('hidden');toast('Primero conectá la agenda con la web (Ajustes → Conexión).')}else if(ev==='error'){$('#admCarga').classList.add('hidden')}}
};
/* ---------- Pantalla del panel dentro de la agenda ---------- */
const capa=document.createElement('div');capa.id='adm';capa.className='adm hidden';capa.setAttribute('role','dialog');capa.setAttribute('aria-modal','true');
capa.innerHTML='<div class="adm-h"><button class="ic" id="admX" aria-label="Volver a la agenda">←</button><h2 id="admT">Panel</h2><button class="ic" id="admR" aria-label="Recargar sección">⟳</button></div><div id="admCarga" class="adm-carga">Cargando…</div><iframe id="admF" title="Panel de Tania"></iframe>';
document.body.appendChild(capa);
const F=()=>$('#admF');let cargado=false,abierto=null;
function abrirSec(i,sinHist){const s=SECC[i];if(!s||!s.k)return;
 if(!conectado()){toast('Primero conectá la agenda con la web (Ajustes → Conexión con la web).');return}
 abierto=s;$('#admT').textContent=s.t;capa.classList.toggle('adm-ancho',s.k==='flyers');capa.classList.remove('hidden');document.body.classList.add('adm-on');
 const ir=()=>{try{F().contentWindow.embedIr(s.k,s.a||'')}catch(e){}};
 if(!cargado){cargado=true;$('#admCarga').classList.remove('hidden');F().src='/agenda-admin/?embed=1#'+s.k;
  const t=setInterval(()=>{try{const w=F().contentWindow;if(w&&w.embedIr&&!w.document.getElementById('vista-panel').hidden){clearInterval(t);$('#admCarga').classList.add('hidden');if(s.a)ir()}}catch(e){}},300);setTimeout(()=>clearInterval(t),60000)}
 else ir();
 if(!sinHist)try{history.pushState({adm:1},'')}catch(e){}}
function cerrar(){if(capa.classList.contains('hidden'))return false;capa.classList.add('hidden');document.body.classList.remove('adm-on');abierto=null;capa.classList.remove('adm-ancho');try{render()}catch(e){}return true}
let porX=false;$('#admX').onclick=()=>{if(history.state&&history.state.adm){porX=true;history.back();setTimeout(()=>{if(porX){porX=false;cerrar()}},400)}else cerrar()};
$('#admR').onclick=()=>{cargado=false;const s=SECC.indexOf(abierto);abrirSec(s,true)};
// Atrás: Android (goBack) y navegador (popstate). Primero cierra un diálogo abierto dentro del panel.
const atrasPanel=()=>{try{return !!F().contentWindow.embedAtras()}catch(e){return false}};
const _gb=window.goBack;window.goBack=()=>{if(!capa.classList.contains('hidden')){if(atrasPanel())return true;cerrar();return true}return _gb?_gb():false};
addEventListener('popstate',()=>{if(capa.classList.contains('hidden'))return;if(porX){porX=false;cerrar();return}if(atrasPanel()){try{history.pushState({adm:1},'')}catch(e){}return}cerrar()});
// Tocar una pestaña de abajo vuelve a la agenda
document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>{if(!capa.classList.contains('hidden')){cerrar()}},true));
/* ---------- Menú (pestaña de abajo "Menú") ---------- */
function menuHTML(){const on=conectado();let h='<div class="menu-panel">';
 if(!on)h+='<div class="alert warn" style="margin:0 0 10px">Para usar estas secciones conectá la agenda con la web (abajo, en <b>Conexión con la web</b>).</div>';
 SECC.forEach((s,i)=>{if(s.g){h+=`<div class="grp">${esc(s.g)}</div>`;return}
  h+=`<button class="mp-it" data-mp="${i}"><span class="mp-i">${s.i}</span><span class="mp-t"><b>${esc(s.t)}</b><small>${esc(s.d)}</small></span><span class="mp-f">›</span></button>`});
 return h+'</div><div class="grp">Ajustes de esta agenda</div>'}
const _vA=vAjustes;vAjustes=function(){return menuHTML()+_vA()};
TT.ajustes='Menú';
const bA=document.querySelector('.tabs [data-v="ajustes"]');if(bA)bA.innerHTML='<i>☰</i>Menú';
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-mp]');if(b){e.preventDefault();abrirSec(+b.dataset.mp)}});
window.abrirPanel=(k,a)=>{const i=SECC.findIndex(s=>s.k===k&&(!a||s.a===a));if(i>=0)abrirSec(i)};
// ?panel=horarios (atajos)
try{const q=new URLSearchParams(location.search).get('panel');if(q){go('ajustes');setTimeout(()=>window.abrirPanel(q),400)}}catch(e){}
if(V==='ajustes')render();
})();
