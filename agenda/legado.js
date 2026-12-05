'use strict';
/* App puente 2.0.0: la primera vez trae los datos que la app 1.x tenía guardados en el celular (antes de cargar la agenda). */
(function(){try{const N=window.Native;if(!N||!N.legado||localStorage.getItem('taniaAgenda.v1'))return;
  const s=N.legado();if(!s)return;const o=JSON.parse(s);let n=0;for(const k in o)if(/^taniaAgenda/.test(k)&&typeof o[k]==='string'){localStorage.setItem(k,o[k]);n++}
  if(n&&N.legadoHecho)N.legadoHecho();}catch(e){console.log('legado',e)}})();
