import('./app.js').then(m=>m.boot()).catch(()=>{
  const box=document.querySelector('#screen');
  box.innerHTML='<div class="card stack"><h1>Pulso</h1><p>No se pudo abrir la app. Revisa la conexión y vuelve a intentar. No borres los datos del navegador.</p><p>Could not start. Reconnect and retry without clearing your data.</p><button class="btn">Reintentar / Retry</button></div>';
  box.querySelector('button').onclick=()=>location.reload();
});
