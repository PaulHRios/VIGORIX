import {starters,populate,exerciseOn} from './start.js'
let answers={},step=1
import {icon} from './icons.js'
import {uid,seal,keys,snapshot,openVault,parse} from './vault.js'
import {create as health} from './health.js'
import {create as food,firstWeek} from './food.js'
import {create as training} from './training.js'
import {create as reports} from './reports.js'
import {create as transfer} from './transfer.js'
import {create as profile} from './profile.js'
const $=q=>document.querySelector(q)
const modal=$('#sheet'),screen=$('#screen'),header=$('#header'),nav=$('#nav')
const ui={page:'home',lang:'es',first:true,storage:true}
let token=null,rev=null,confirmed='',busy=false,lastTouch=Date.now(),timeout,midnight,storeError=false
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pad=n=>String(n).padStart(2,'0')
const today=(v=new Date())=>`${v.getFullYear()}-${pad(v.getMonth()+1)}-${pad(v.getDate())}`
const shift=(s,n)=>{const date=new Date(s+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+n);return date.toISOString().slice(0,10)}
const lang=()=>ctx.d?.profile.lang||ui.lang
const t=(es,en)=>lang()==='en'?en:es
const num=(n,d=1)=>Number(n).toLocaleString(t('es-MX','en-US'),{maximumFractionDigits:d})
const date=key=>new Date(key+'T12:00:00').toLocaleDateString(t('es-MX','en-US'),{month:'short',day:'numeric',year:key?.slice(0,4)===today().slice(0,4)?undefined:'numeric'})
const btn=(label,a,style='')=>`<button type="button" data-a="${e(a)}" class="btn ${style}">${e(label)}</button>`
const row=(ic,h,desc,a)=>`<button type="button" class="row" data-a="${e(a)}"><span class="boxicon">${icon(ic)}</span><span class="words"><strong>${e(h)}</strong><small>${e(desc)}</small></span>${icon('next')}</button>`
const round=(ic,label,a)=>`<button type="button" class="round" aria-label="${e(label)}" title="${e(label)}" data-a="${e(a)}">${icon(ic)}</button>`
const link=(label,a)=>`<button type="button" class="link" data-a="${e(a)}">${e(label)}</button>`
const submit=label=>`<button class="btn" type="submit">${e(label)}</button>`
function toast(text){
 clearTimeout(timeout)
 const el=modal.open?$('#pop'):$('#toast')
 el.textContent=text
 timeout=setTimeout(()=>{el.textContent=''},4200)
}
function close(){$('#toast').textContent='';if(modal.open)modal.close();modal.replaceChildren()}
function sheet(title,html){
 $('#toast').textContent=''
 modal.innerHTML=`<div id="sheethead" class="between"><h2 id="sheet-title">${e(title)}</h2>${round('close',t('Cerrar','Close'),'close')}</div><div id="sheetbody">${html}</div><div class="pop" role="status" id="pop"></div>`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0;$('#sheethead button').focus({preventScroll:true})
}
function blank(){
 return {version:1,id:uid(),created:new Date().toISOString(),profile:{lang:ui.lang,unit:'kg',age:null,height:null,sex:'',goal:'general',level:'beginner',activity:'',risk:null,avoidAreas:[],equipment:['none'],pregnancy:false,mobility:'full',theme:'auto'},obs:[],health:{},food:{},training:{},late:false,discreet:false,imports:[],notes:[]}
}
const ctx={d:null,today,shift,e,num,t,btn,row,icon,round,link,submit,sheet,close,toast,save,go,render,id:uid,date,get page(){return ui.page},download, get persistent(){return Boolean(token)}}
let modules={}
function entryPage(){return location.hash==='#food'?'food':'home'}
function mount(){
 modules={h:health(ctx),f:food(ctx),t:training(ctx),p:profile(ctx),i:transfer(ctx)}
 modules.r=reports(ctx,modules)
}
function download(blob,name){
 const a=document.createElement('a');const url=URL.createObjectURL(blob)
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),65000)
}
async function save(){
 const text=JSON.stringify(ctx.d)
 if(token){
   const box=await seal(text,token)
   try{await snapshot(box,rev)}catch(err){storeError=true;throw err}
   rev=box.rev
 }
 confirmed=text
}
function applyTheme(){
 const v=ctx.d?.profile?.theme
 const dark=v==='dark'||(v==='auto'&&window.matchMedia('(prefers-color-scheme: dark)').matches)
 document.documentElement.dataset.theme=dark?'dark':'light'
 document.documentElement.lang=t('es-MX','en-US')
 $('meta[name="theme-color"]').content=dark?'#0c1d1a':'#f3f5ef'
}
const mark=`<span class="mark"><img src="./icon.svg" alt="">PULSO</span>`
function welcome(){
 const has=!!rev
 nav.hidden=true;nav.innerHTML=''
 header.innerHTML=mark+`<button class="pill" data-a="lang">${icon('globe')} ${t('English','Español')}</button>`
 screen.innerHTML=has?`<section class="cover"><div class="kicker">${icon('shield')} VIGORIX</div><h1>${t('Tu espacio privado','Your private space')}</h1><p>${t('Desbloquea tus registros en este dispositivo.','Unlock the records on this device.')}</p></section>
 <form class="card stack" data-f="unlock">${passField()}${submit(t('Desbloquear','Unlock'))}</form>
 <p class="muted small">${t('No podemos recuperar tu clave. Conserva una copia cifrada antes de limpiar el navegador.','We cannot recover your passphrase. Keep an encrypted backup before clearing your browser.')}</p>
 <div class="between wrap">${link(t('Descargar copia cifrada','Download encrypted copy'),'backup')}${link(t('Restaurar','Restore'),'restore')}</div>`:
 starters(ctx,answers,step,ui.storage)
 screen.insertAdjacentHTML('beforeend',`<div class="between wrap">${link(t('Privacidad y ayuda','Privacy and help'),'privacy')}<a class="small" href="../#/builder">VIGORIX ${t('clásico','classic')}</a></div>`)
}
const passField=(repeat=false,fresh=false)=>`<label>${repeat?t('Repite la clave','Repeat passphrase'):t('Clave local','Local passphrase')}<input name="${repeat?'again':'password'}" required type="password" autocomplete="${fresh?'new-password':'current-password'}" maxlength="256" ${fresh?'minlength="10"':''}></label>`
function privacy(){
 sheet(t('Privacidad y ayuda','Privacy and help'),`<div class="stack"><p>${t('Herramienta de bienestar para adultos. No diagnostica, vigila emergencias ni sustituye una consulta. En una emergencia en EE. UU. llama al 911.','Adult wellness tool. It does not diagnose, monitor emergencies or replace medical care. In a US emergency call 911.')}</p><div class="notice">${t('La app guarda un archivo cifrado con AES-GCM en IndexedDB. Tu clave y tus registros no se envían a GitHub. Al visitar el sitio, GitHub sirve los archivos públicos de la aplicación.','The app stores an AES-GCM encrypted record in IndexedDB. Your passphrase and records are not sent to GitHub. GitHub serves the public app files when you visit.')}</div>
 <p>${t('Las páginas bajo paulhrios.github.io comparten origen. Otras páginas de ese origen podrían acceder al archivo cifrado o afectar la app. Usa un dispositivo de confianza, una frase exclusiva y bloquea al salir. Evita identificadores y datos clínicos sensibles.','Pages under paulhrios.github.io share an origin. Other pages on that origin could access the encrypted file or affect the app. Use a trusted device, a unique passphrase and lock when done. Avoid identifiers and sensitive clinical details.')}</p>
 <p>${t('Safari puede borrar los datos locales. Una app añadida a Inicio puede tener almacenamiento separado. Instala primero o restaura tu copia ahí. Compartir o copiar un informe revela su contenido sin cifrar al destino.','Safari can clear local data. A Home Screen installation can have separate storage. Install first or restore your backup there. Sharing or copying a report exposes its unencrypted content at the destination.')}</p>
 <p>${t('Sin conexión, abre Pulso desde la misma dirección después de cargarlo en línea. Para instalar en iPhone usa Compartir y Añadir a pantalla de inicio.','For offline access, reopen the same address after loading online. On iPhone choose Share and Add to Home Screen.')}</p>
 <a href="https://github.com/PaulHRios/VIGORIX/tree/main/docs/pulso" rel="noreferrer" target="_blank">${t('Código y documentación','Source and documentation')}</a></div>`)
}
function createForm(){
 sheet(t('Crear mi espacio','Create my space'),`<form data-f="new" class="stack"><p>${t('Crea una frase única de 10 caracteres o más. La necesitarás para abrir Pulso y restaurar tus copias. Si la pierdes no puede recuperarse.','Choose a unique passphrase of 10 or more characters. You need it to unlock Pulso and restore backups. Lost keys cannot be recovered.')}</p>${passField(false,true)}${passField(true,true)}<label class="check"><input type="checkbox" required>${t('Soy adulto y entiendo que los datos se guardan en este navegador.','I am an adult and understand that records stay in this browser.')}</label>${submit(t('Guardar en este dispositivo','Save on this device'))}${link(t('Privacidad','Privacy'),'privacy')}</form>`)
}
function restoreForm(){
 sheet(t('Restaurar copia','Restore backup'),`<form data-f="openfile" class="stack"><label>${t('Copia cifrada de Pulso','Encrypted Pulso backup')}<input type="file" accept=".json,.pulso,application/json" required name="file"></label>${passField()}<p class="small muted">${t('Se verificará antes de reemplazar datos. Para migrar un archivo de VIGORIX clásico, abre Perfil → Importar.','Verify the file before replacing anything. To migrate classic VIGORIX, open Profile → Import.')}</p>${submit(t('Verificar archivo','Check backup'))}</form>`)
}
async function backup(){
 const box=await snapshot()
 if(!box||box.rev!==rev)throw Error('conflict')
 download(new Blob([JSON.stringify(box)],{type:'application/json'}),'Pulso-'+today()+'.json')
 toast(t('Guarda el archivo junto con una copia separada de tu clave.','Save the file and keep a separate copy of your key.'))
}
let restoring
async function auth(key,v){
 if(key==='openfile'){
  if(!v.file?.size||v.file.size>65000000)throw Error('format')
  const box=parse(await v.file.text())
  const ready=await openVault(box,v.password)
  const a=ready.data
  restoring=ready
  sheet(t('Revisar copia','Review backup'),`<form data-f="restoreConfirm" class="stack"><p>${a.obs.length} ${t('mediciones','measurements')} · ${a.food.logs?.length||0} ${t('comidas','meals')} · ${a.training.logs?.length||0} ${t('series','sets')}</p>${rev?`<div class="warn">${t('Esto reemplazará todos los datos actuales y usará la clave del archivo. Descarga antes una copia si quieres conservarlos.','This will replace current records and use the passphrase from this backup. Download a copy first to keep them.')}</div>${btn(t('Descargar datos actuales','Back up current space'),'backup','alt')}${passField()}<small>${t('Confirma la clave del espacio actual.','Confirm your current local passphrase.')}</small>`:''}<label class="check"><input type="checkbox" required>${t('Confirmo la restauración completa','I confirm full restoration')}</label>${submit(t('Restaurar copia','Restore backup'))}</form>`)
  return
 }
 if(key==='restoreConfirm'){
  if(!restoring)throw Error('format')
  if(rev)await openVault(await snapshot(),v.password)
  const box=await seal(JSON.stringify(restoring.data),restoring.token)
  await snapshot(box,rev);rev=box.rev;token=restoring.token;ctx.d=restoring.data;restoring=null
 }else if(key==='unlock'){
  const box=await snapshot(),a=await openVault(box,v.password)
  token=a.token;ctx.d=a.data;rev=box.rev
 }else if(key==='new'){
  if(v.password!==v.again||v.password.trim().length<10)return toast(t('Comprueba ambas claves y usa al menos 10 caracteres.','Check both passphrases and use at least 10 characters.'))
  if(rev)return
  const access=await keys(v.password),data=ctx.d||initialProfile()
  const box=await seal(JSON.stringify(data),access)
  await snapshot(box,null);token=access;ctx.d=data;rev=box.rev
  navigator.storage?.persist?.().catch(()=>{})
 }else if(key==='delete'){
  if(rev)await openVault(await snapshot(),v.password)
  if(rev)await snapshot(null,rev)
  location.reload();return
 }
 confirmed=JSON.stringify(ctx.d);mount();go(entryPage())
 answers={};step=1
}
function render(top=false){
 applyTheme()
 if(!ctx.d){welcome();if(top){screen.focus({preventScroll:true});window.scrollTo(0,0)}return}
 const d=ctx.d
 if(d.lateDate!==today())d.late=false
 const training=ui.page==='training'
 header.innerHTML=`<button type="button" data-a="go.home">${mark}</button><div class="line">${token?round('lock',t('Bloquear','Lock'),'lock'):link(t('Temporal','Temporary'),'create')}${`<button class="pill" data-a="go.settings">${icon('settings')} ${t('Perfil','Profile')}</button>`}</div>`
 nav.hidden=false;nav.setAttribute('aria-label',t('Principal','Main'))
 nav.innerHTML=[['home',t('Hoy','Today'),'home'],['health',t('Salud','Health'),'heart'],['plus',t('Registrar','Record'),'plus'],['food',t('Comida','Meals'),'meal'],['report',t('Informe','Report'),'report']].map(([key,label,ic])=>`<button type="button" aria-label="${label}" data-a="${ic==='plus'?'quick':'go.'+key}" ${key===ui.page?'class="on" aria-current="page"':''}>${ic==='plus'?`<span class="add">${icon('plus')}</span>`:icon(ic)+label}</button>`).join('')
 const prefix=training?`<div class="between"><h1>${t('Ejercicio','Exercise')}</h1>${modules.p.shiftButton()}</div><div class="between">${link(t('Volver a Hoy','Back to Today'),'go.home')}${link(t('Equipo y nivel','Equipment & level'),'p.workout')}</div>`:''
 const page={health:'h',food:'f',training:'t',settings:'p',report:'r'}[ui.page]
 screen.innerHTML=prefix+(page?modules[page].view():modules.p.home(modules))
 if(top){window.scrollTo(0,0);screen.classList.remove('appear');void screen.offsetWidth;screen.classList.add('appear');screen.focus({preventScroll:true})}
}
function go(page){
 close()
 ui.page=page
 if(page==='food')modules.f.resetDay()
 render(true)
}
function quick(){
 sheet(t('Registrar','Record'),`<div class="stack">${row('heart',t('Presión','Blood pressure'),t('Medir o transcribir','Measure or transcribe'),'h.bp')}${row('scale',t('Peso','Weight'),ctx.d.profile.unit,'h.weight')}${row('meal',t('Comida','Meal'),t('Registrar una porción','Log a serving'),'f.add')}${exerciseOn(ctx.d)?row('gym',t('Ejercicio','Exercise'),t('Comenzar o continuar','Start or resume'),'t.start'):''}${row('moon',t('Sueño','Sleep'),t('Duración del descanso','Sleep duration'),'h.sleep')}${row('plus',t('Más mediciones','More measurements'),t('Pulso, cintura, laboratorio y más','Pulse, waist, labs and more'),'h.add')}${row('note',t('Nota del día','Daily note'),t('Energía y contexto','Energy and context'),'p.note')}</div>`)
}
function blurLock(){
 if(!token||busy)return
 location.reload()
}
function remember(form){
 if(!form)return
 const values=Object.fromEntries(new FormData(form))
 for(const key of form.querySelectorAll('input[type=checkbox]'))values[key.name]=key.checked
 Object.assign(answers,values)
}
function initialProfile(){
 const d=populate(blank(),answers,ctx)
 if(d.profile.meals)firstWeek(d,today(),shift)
 return d
}
function begin(data){
 ctx.d=data;answers={};step=1
 confirmed=JSON.stringify(ctx.d);mount();go(entryPage())
}
async function perform(k,el,form){
 if(busy||!k)return
 busy=true;lastTouch=Date.now();storeError=false
 try{
  const values=form?Object.fromEntries(new FormData(form)):null
  if(k==='close'){restoring=null;return close()}
  if(k==='basics'&&!rev){
   remember(form)
   if(answers.measured&&!answers.weight)return toast(t('Añade el peso o desmarca la medición de hoy.','Enter your weight or uncheck today’s measurement.'))
   step=2;return render(true)
  }
  if(k==='backStart'){remember(screen.querySelector('form'));step=1;return render(true)}
  if(k==='interests'&&!rev){
   remember(form)
   if(el?.value==='temporary'||!ui.storage)return begin(initialProfile())
   return createForm()
  }
  if(k==='lang'){if(!rev)remember(screen.querySelector('form'));ui.lang=ui.lang==='es'?'en':'es';return render()}
  if(k==='privacy')return privacy()
  if(k==='guest'&&!rev)return begin(blank())
  if(k==='create')return createForm()
  if(k==='restore')return restoreForm()
  if(k==='backup')return await backup()
  if(form&&!k.includes('.'))return await auth(k,values)
  if(!ctx.d)return
  if(k==='lock'){location.reload();return}
  if(k==='wipe')return sheet(t('Borrar este espacio','Erase this space'),`<form data-f="delete" class="stack"><p class="warn">${t('Borrarás todas las mediciones, perfil, planes y registros de este navegador. No se puede deshacer. Se conservan las copias externas.','This permanently deletes measurements, profile, plans and logs in this browser. External copies remain.')}</p>${token?passField():''}<label class="check"><input required type="checkbox">${t('Borrar todo el contenido local','Erase all local content')}</label><button class="btn danger">${t('Borrar definitivamente','Erase permanently')}</button></form>`)
  if(k==='quick')return quick()
  if(k.startsWith('go.'))return go(k.slice(3))
  const mod=modules[k.split('.')[0]],sub=k.slice(k.indexOf('.')+1)
  if(mod)await (form?mod.submit(sub,values,form):mod.action(sub,el))
 }catch(error){
  if(confirmed&&ctx.d){ctx.d=parse(confirmed)}
  const message=error?.message==='conflict'?t('Los datos cambiaron en otra pestaña. Recarga antes de continuar.','Data changed in another tab. Reload to continue.'):storeError?t('No se guardó. Comprueba el espacio libre y reintenta.','Not saved. Check free storage and retry.'):['unlock','delete','openfile','restoreConfirm'].includes(k)?t('Revisa la clave y el archivo. No se modificaron datos.','Check the passphrase and file. No data changed.'):t('No se pudo completar. Revisa los datos e inténtalo de nuevo.','Could not complete. Check the data and retry.')
  toast(message)
 }finally{busy=false}
}
export async function boot(){
 try{rev=(await snapshot())?.rev||null}catch{ui.storage=false}
 document.addEventListener('click',evt=>{const el=evt.target.closest('[data-a]');if(el){evt.preventDefault();perform(el.dataset.a,el)}})
 document.addEventListener('input',evt=>{
  const f=evt.target.form
  if(f?.dataset.f!=='interests')return
  $('#meal-options').disabled=$('#meal-options').hidden=!f.elements.meals.checked
  $('#target-options').hidden=!f.elements.target.value
 })
 document.addEventListener('submit',evt=>{evt.preventDefault();const form=evt.target;if(form.dataset.f)perform(form.dataset.f,evt.submitter,form)})
 modal.addEventListener('cancel',evt=>{if(busy)evt.preventDefault()})
 modal.addEventListener('close',()=>{if(!modal.open){restoring=null;modules.i?.discard?.();modal.replaceChildren()}})
 for(const k of ['pointerdown','keyup','scroll'])document.addEventListener(k,()=>{lastTouch=Date.now()},{passive:true})
 midnight=today()
 const tick=()=>{
  if(!ctx.d||busy)return
  if(token&&Date.now()-lastTouch>1000*60*(ctx.d.profile.autolock||15)){blurLock();return}
  if(midnight!==today()&&!modal.open){midnight=today();render()}
  for(const mod of Object.values(modules))mod.tick?.()
 }
 setInterval(tick,1000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})
 window.addEventListener('pageshow',evt=>{if(evt.persisted&&token)blurLock()})
 render()
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(()=>navigator.serviceWorker.ready).then(()=>{ui.offline=true}).catch(()=>{})
}
