'use strict';
/* Agenda web (2026-12): entrada desde ?fecha=YYYY-MM-DD (widget / acceso directo), ?nuevo=turno|alumna,
   pantalla de ingreso en el navegador y resumen del mes para el widget de la app puente. */
(function(){
const okF=f=>/^\d{4}-\d{2}-\d{2}$/.test(f||'')&&!isNaN(new Date(f+'T12:00:00'));
const diaVacio=f=>!activos().some(t=>t.fecha===f)&&!clasesDel(f).length&&!DB.alumnas.some(a=>a.estado!=='baja'&&(a.cuotas||[]).some(q=>!q.pagado&&q.venc===f));
/** Abre la agenda en esa fecha: si tiene algo lo muestra; si está vacía ofrece Reservar turno / Nueva alumna. */
window.abrirFecha=(f,que)=>{if(!okF(f))f=today();if(!$('#sheet').classList.contains('hidden'))close();
  calSel=f;calM=f.slice(0,7);go('agenda');
  if(que==='turno'){nuevoFecha=f;formTurno()}else if(que==='alumna'){nuevoFecha=f;formAlumna()}else if(diaVacio(f))nuevo(f);
  return true};
function desdeUrl(){const q=new URLSearchParams(location.search),f=q.get('fecha'),n=q.get('nuevo');if(!f&&!n)return;
  try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}
  if(n==='calendario'&&!okF(f)){calSel=today();calM=calSel.slice(0,7);go('agenda');return}
  abrirFecha(okF(f)?f:today(),n==='turno'||n==='alumna'?n:null)}
// ---- Widget de la app puente: qué días tienen algo (3 meses) ----
let wT=null;function widget(){if(!N||!N.widgetDatos)return;clearTimeout(wT);wT=setTimeout(()=>{try{
  const d0=new Date();d0.setDate(1);d0.setMonth(d0.getMonth()-1);const o={};
  for(let i=0;i<160;i++){const d=new Date(d0);d.setDate(d0.getDate()+i);const f=iso(d);
    const t=activos().filter(x=>x.fecha===f).length,k=clasesDel(f).length,c=DB.alumnas.filter(a=>a.estado!=='baja'&&(a.cuotas||[]).some(q=>!q.pagado&&q.venc===f)).length;
    if(t||k||c)o[f]={t,k,c}}
  N.widgetDatos(JSON.stringify(o))}catch(e){}},800)}
const _render=render;render=function(){const r=_render.apply(this,arguments);widget();return r};
// ---- Ingreso en el navegador (en la app puente la sesión ya la guarda el celular) ----
function puerta(){if(!N||!N.web)return;const s=WEB.st();if(s.conectado)return;
  const d=document.createElement('div');d.id='puerta';d.className='puerta';
  d.innerHTML=`<form class="puerta-in" autocomplete="on"><img src="logo.png" alt=""><h1>Tania Agenda</h1><p>Entrá con tu cuenta de administradora (la misma del panel). Queda guardada en este dispositivo.</p>
   ${s.expirada?'<p class="err">La sesión venció. Volvé a entrar.</p>':''}
   <label class="f" for="pEm">Correo</label><input id="pEm" type="email" autocomplete="username" required value="${esc(s.email||'')}">
   <label class="f" for="pPw">Contraseña</label><input id="pPw" type="password" autocomplete="current-password" required>
   <p class="err" id="pErr" role="alert"></p><button class="btn gold" id="pIn" type="submit">Entrar</button></form>`;
  document.body.appendChild(d);
  d.querySelector('form').onsubmit=e=>{e.preventDefault();const b=d.querySelector('#pIn');b.disabled=true;b.textContent='Entrando…';d.querySelector('#pErr').textContent='';
    N.webLogin('','',d.querySelector('#pEm').value,d.querySelector('#pPw').value)};
  const prev=window.onWebLogin;window.onWebLogin=r=>{prev&&prev(r);const p=$('#puerta');if(!p)return;
    if(r&&r.error){const b=p.querySelector('#pIn');b.disabled=false;b.textContent='Entrar';p.querySelector('#pErr').textContent=r.error;return}
    p.remove();toast('Conectada ✓ · cargando tu agenda…');try{onWebResume()}catch(e){}}}
// ---- Service worker (network-first: siempre la última versión, sin internet la guardada) ----
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
puerta();desdeUrl();widget();
})();
