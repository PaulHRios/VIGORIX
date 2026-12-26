import {parse,uid} from './vault.js'
import {metrics} from './reports.js'
import {goals} from './profile.js'
import {gear,areas} from './training-data.js'
const arr=v=>Array.isArray(v)?v:[]
const string=(v,n=120)=>typeof v==='string'?v.trim().slice(0,n):''
const positive=(v,hi)=>Number.isFinite(+v)&&+v>0&&+v<=hi
const calendar=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
function at(s){
 if(typeof s!=='string'||!Number.isFinite(Date.parse(s)))return null
 const d=new Date(s),pad=n=>String(n).padStart(2,'0')
 return {date:`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,time:pad(d.getHours())+':'+pad(d.getMinutes()),sec:d.getSeconds()}
}
const kindList=['weight','waist','sleep','rest','hr','bp','steps','energy','vo2']
export function legacy(input){
 if(!input||typeof input!=='object'||![input.body,input.routines,input.logs,input.food,input.favorites,input.custom].some(Array.isArray)&&!input.profile)throw Error('format')
 const obs=[],logs=[],food=[],routines=[],p=input.profile
 let ignored=0
 for(const r of arr(input.body)){
  const when=at(r?.measured_at)
  if(!when||!positive(r.weight,1500)||!['lb','kg'].includes(r.unit)){ignored++;continue}
  const value=+r.weight*(r.unit==='lb'?0.45359237:1)
  if(value>700){ignored++;continue}
  obs.push({id:uid(),source:'legacy',externalId:'classic-weight-'+(string(r.id)||r.measured_at),type:'weight',value,unit:'kg',origValue:+r.weight,origUnit:r.unit,...when})
 }
 for(const r of arr(input.logs)){
  const when=at(r?.logged_at)
  if(!when||!positive(r.reps,10000)||!Number.isFinite(+r.weight)||+r.weight<0||+r.weight>2000||!['kg','lb'].includes(r.unit)){ignored++;continue}
  logs.push({id:uid(),date:when.date,externalId:'classic-set-'+(string(r.id)||[r.logged_at,r.exercise_id,r.set_index].join('/')),exercise_id:string(r.exercise_id),exercise_name:string(r.exercise_name),weight:+r.weight,reps:+r.reps,unit:r.unit,logged_at:r.logged_at,source:'legacy'})
 }
 for(const r of arr(input.food)){
  if(!calendar(r?.dateKey)||!(r.kcal>=0&&Number.isFinite(+r.kcal))){ignored++;continue}
  const totals=Object.fromEntries(['kcal','protein','carbs','fat'].map(k=>[k,r[k]!=null&&Number.isFinite(+r[k])&&r[k]>=0?+r[k]:null]))
  food.push({id:uid(),date:r.dateKey,name:string(r.name),externalId:'classic-food-'+(string(r.id)||[r.dateKey,r.when,r.name].join('/')),source:'legacy',...totals})
 }
 const sets=[...arr(input.routines),...arr(input.favorites).map((r,i)=>({routine:r,name:r?.name||'SinGym '+(i+1),id:r?.id})),...arr(input.custom).map(r=>({routine:{exercises:[r]},name:r?.name||r?.name_es,id:r?.id}))]
 for(const rec of sets){
  const r=rec?.routine
  if(!r||r.type==='diet_plan'){ignored++;continue}
  const items=[...arr(r.exercises),...arr(r.items),...arr(r.days).flatMap(day=>arr(day?.routine?.exercises||day?.exercises))].filter(Boolean).map(k=>{
   const ex=k.exercise||k
   return {id:string(ex.variant||ex.exercise_id||ex.id),name:string(ex.name?.es||ex.name||ex.name_es||ex.exercise_name||ex.id)}
  })
  if(!items.length){ignored++;continue}
  routines.push({id:uid(),name:string(rec.name)||'VIGORIX',routine:{items,...(r.days?.length?{days:[{}]}:{})},externalId:'classic-routine-'+(string(rec.id)||JSON.stringify(items)),createdAt:string(rec.createdAt)})
 }
 let profile
 if(p&&typeof p==='object'){
  const pregnancy=!!p.pregnancy&&p.pregnancy!=='none'
  profile={age:positive(p.age,115)?+p.age:null,height:positive(p.height,250)?+p.height:null,
   level:['beginner','balanced','advanced'].includes(p.level)?p.level:'beginner',sex:['male','female','other'].includes(p.sex)?p.sex:'',
   goal:Object.hasOwn(goals,p.goal)?p.goal:'general',risk:pregnancy?true:null,pregnancy,complete:false,
   avoidAreas:arr(p.avoidAreas).filter(k=>Object.hasOwn(areas,k)),mobility:['full','mild','severe'].includes(p.mobility)?p.mobility:'full',
   equipment:['none',...arr(p.equipment).filter(k=>Object.hasOwn(gear,k))]}
 }
 return {obs,food,logs,routines,profile,ignored}
}
function original(){
 const read=(key,fallback=[])=>{const str=localStorage.getItem(key);return str?parse(str):fallback}
 return legacy({profile:read('vigorix.userProfile.v1',null),body:read('gymai.bodyweight.v1'),logs:read('gymai.logs.v1'),routines:read('gymai.routines.v1'),food:read('vigorix.dietLog.v1'),favorites:read('favorite_plans_v2'),custom:read('custom_exercises_v1')})
}
export function prepare(d,pack){
 let duplicate=0,conflicts=0
 const pulse=r=>r.type==='hr'&&r.source==='apple'&&r.start?Date.parse(r.start)+'/'+r.value:null
 const pulses=new Set(d.obs.map(pulse).filter(Boolean))
 const filter=(previous,incoming)=>{
  const map=new Map(arr(previous).filter(a=>a.externalId).map(a=>[a.externalId,a]))
  return arr(incoming).filter(a=>{
   if(!map.has(a.externalId)){
    if(pulse(a)){if(pulses.has(pulse(a))){conflicts++;return false}pulses.add(pulse(a))}
    map.set(a.externalId,a);return true}
   const b=map.get(a.externalId)
   if(['value','dia','weight','reps','kcal'].some(key=>b[key]!==a[key]))conflicts++
   else duplicate++
   return false
  })
 }
 const obs=filter(d.obs,pack.obs),logs=filter(d.training.logs,pack.logs),food=filter(d.food.logs,pack.food),routines=filter(d.training.legacy,pack.routines)
 return {obs,logs,food,routines,duplicate,conflicts,total:obs.length+logs.length+food.length+routines.length,profile:pack.profile,ignored:pack.ignored||0}
}
export function merge(d,pack,source,day,withProfile){
 const id=uid(),mark=a=>({...a,importBatch:id})
 const batch={id,day,source,total:pack.total}
 if(pack.total){
  d.obs=d.obs.concat(pack.obs.map(mark))
  d.food.logs=[...pack.food.map(mark),...arr(d.food.logs)]
  d.training.logs=[...pack.logs.map(mark),...arr(d.training.logs)]
  d.training.legacy=[...pack.routines.map(mark),...arr(d.training.legacy)]
 }
 if(withProfile&&pack.profile){
  batch.profile=d.profile
  d.profile={...d.profile,...pack.profile}
  batch.snapshot=JSON.stringify(d.profile)
 }
 d.imports.unshift(batch)
}
export function undo(d,b){
 const keep=a=>a.importBatch!==b.id||a.revisions?.length
 d.obs=d.obs.filter(keep)
 d.food.logs=arr(d.food.logs).filter(keep)
 d.training.logs=arr(d.training.logs).filter(keep)
 d.training.legacy=arr(d.training.legacy).filter(keep)
 if(b.snapshot===JSON.stringify(d.profile))d.profile=b.profile
 d.imports=d.imports.filter(a=>a.id!==b.id)
}
export function create(ctx){
 const {e,t,row,sheet,btn,submit,today,date,shift,toast,link}=ctx
 let batch=null,source,worker
 function open(){
  const d=ctx.d
  sheet(t('Importar datos','Import data'),`<div class="stack"><p>${t('Se procesa aquí. Verás los resultados antes de guardarlos. El archivo original no se incorpora a la copia.','Processed here. Review results before saving. The original file is not stored in the backup.')}</p>
  ${row('apple','Apple Health',t('Exportación ZIP, XML o JSON de Atajos','ZIP export, XML or Shortcuts JSON'),'i.apple')}
  ${row('import','VIGORIX · SinGym',t('Leer datos locales anteriores en este navegador','Read older data in this browser'),'i.previous')}
  ${row('file',t('Archivo de VIGORIX clásico','Classic VIGORIX file'),t('Exportación JSON de cuenta','Account JSON export'),'i.file')}
  ${d.imports.length?`<h3>${t('Importaciones','Imports')}</h3>${d.imports.map(x=>row('reset',x.source+' · '+date(x.day),x.total+' · '+t('Revisar o deshacer','Review or undo'),'i.undo-'+x.id)).join('')}`:''}</div>`)
 }
 function preview(pack){
  batch=prepare(ctx.d,pack)
  const names=metrics(t)
  const totals={}
  for(const r of batch.obs)totals[r.type]=(totals[r.type]||0)+1
  const dates=[...batch.obs,...batch.logs,...batch.food].map(r=>r.date).sort()
  sheet(t('Revisar importación','Review import'),`<form class="stack" data-f="i.confirm"><div class="card stack"><h3>${e(source)} · ${batch.total} ${t('nuevos','new')}</h3>
  ${dates.length?`<small>${dates[0]} – ${dates.at(-1)}</small>`:''}
  ${Object.entries(totals).map(([k,n])=>`<p>${names[k][0]} · ${n}</p>`).join('')}
  ${batch.logs.length||batch.routines.length||batch.food.length?`<p>${batch.logs.length} ${t('series','sets')} · ${batch.routines.length} ${t('plantillas','templates')} · ${batch.food.length} ${t('comidas','meals')}</p>`:''}
  <p class="muted small">${batch.duplicate} ${t('repetidos','duplicates')} · ${batch.conflicts} ${t('cambios omitidos','conflicts skipped')} · ${batch.ignored} ${t('omitidos o fuera de selección','skipped or not selected')}</p></div>
  ${batch.conflicts?`<p class="warn">${t('Se conservarán los valores anteriores de la misma fuente. Corrige en Salud si hace falta.','Earlier values from the same source will be kept. Edit in Health if needed.')}</p>`:''}
  ${source==='Apple Health'?`<p class="small">${t('Los pasos y la energía se agregan por fuente y día. El pulso guarda mínimos por contexto. Revisa posibles coincidencias con entradas manuales.','Steps and energy are aggregated by source and day. Pulse uses context minima. Check for overlap with manual entries.')}</p>`:`<p class="small">${t('Se conservan series, peso, consumo y plantillas compatibles. Las dietas y notas antiguas permanecen en el original.','Keeps compatible sets, weight, food logs and templates. Old diets and notes stay in the original.')}</p>`}
  ${batch.profile?`<label class="check"><input type="checkbox" name="profile">${t('Usar perfil anterior. Revisar después las limitaciones.','Use older profile. Review restrictions afterwards.')}</label>`:''}
  ${batch.total||batch.profile?submit(t('Guardar selección','Save selection')):''}
  ${btn(t('Cancelar','Cancel'),'close','alt')}</form>`)
 }
 function action(k){
  const d=ctx.d
  if(k==='open')return open()
  if(k==='previous')return sheet(t('Migración local','Local migration'),`<p>${t('Se leerán solo las claves de VIGORIX y SinGym de este navegador. Los originales no se modifican.','Read only VIGORIX and SinGym keys in this browser. Originals stay intact.')}</p>${btn(t('Revisar datos locales','Review local data'),'i.read')}`)
  if(k==='read'){source='VIGORIX';return preview(original())}
  if(k==='apple'||k==='file'){
    const apple=k==='apple',m=metrics(t)
    return sheet(apple?'Apple Health':'VIGORIX',`<form data-f="i.${k}" class="stack">
    ${apple?`<p>${t('En Salud del iPhone, toca tu foto y elige Exportar todos los datos. Guarda el ZIP en Archivos y selecciónalo aquí.','In iPhone Health, tap your photo and choose Export All Health Data. Save the ZIP to Files, then select it here.')}</p><div class="duo"><label>${t('Desde','From')}<input type="date" required name="from" min="1900-01-01" value="${shift(today(),-29)}" max="${today()}"></label><label>${t('Hasta','To')}<input type="date" required name="to" value="${today()}" max="${today()}"></label></div><fieldset><legend>${t('Incluir','Include')}</legend>${kindList.map(key=>`<label class="check"><input type="checkbox" name="keys" value="${key}" ${['rest','hr','sleep'].includes(key)?'checked':''}>${m[key][0]}</label>`).join('')}</fieldset>
    <small>${t('ZIP clásico hasta 1 GiB, XML hasta 512 MiB o JSON hasta 8 MiB. Para archivos grandes usa un Atajo y limita el periodo.','Classic ZIP up to 1 GiB, XML up to 512 MiB, JSON up to 8 MiB. For large exports, use a Shortcut and a shorter period.')}</small>`:''}
    <input name="file" aria-label="File" type="file" required accept="${apple?'.xml,.zip,application/zip,application/xml,':''}.json,application/json">
    ${submit(t('Procesar en el dispositivo','Process on device'))}</form>`)
  }
  if(k.startsWith('undo-')){
    const b=d.imports.find(a=>a.id===k.slice(5));if(!b)return
    return sheet(t('Deshacer importación','Undo import'),`<div class="warn">${e(b.source)} · ${b.total}. ${t('Se quitarán los registros importados de este lote. Se conservan entradas manuales, mediciones corregidas y cambios posteriores al perfil.','Remove this batch. Manual entries, corrected measurements and subsequent profile edits are kept.')}</div>${btn(t('Deshacer lote','Undo batch'),'i.remove-'+b.id,'danger')}`)
  }
  if(k.startsWith('remove-')){
   const b=d.imports.find(a=>a.id===k.slice(7));if(!b)return
   undo(d,b);return ctx.save().then(()=>{ctx.render();open()})
  }
 }
 async function onSubmit(k,v,form){
  if(k==='file'){
   if(!v.file.size||v.file.size>16000000)throw Error('format')
   const data=parse(await v.file.text())
   source='VIGORIX'
   if(form.isConnected)preview(legacy(data))
  }
  if(k==='apple'){
   const types=new FormData(form).getAll('keys')
   if(!types.length||v.from>v.to)return toast(t('Elige métricas y revisa las fechas.','Select metrics and check dates.'))
   worker?.terminate()
   worker=new Worker('./reader.js',{type:'module'})
   source='Apple Health'
   sheet(t('Leyendo en el dispositivo','Reading on device'),`<progress id="read-progress" max="100" value="0"></progress>${btn(t('Cancelar','Cancel'),'close','alt')}`)
   const bar=document.getElementById('read-progress')
   const stop=()=>{worker?.terminate();worker=null;document.querySelector('#sheet').removeEventListener('close',stop)}
   document.querySelector('#sheet').addEventListener('close',stop)
   const failure=code=>{
    stop()
    const message={LIMIT:t('Archivo o periodo demasiado grande. Reduce el periodo o usa JSON de Atajos.','File or period too large. Reduce dates or use Shortcuts JSON.'),ZIP:t('El ZIP no contiene un XML compatible o está dañado.','Missing compatible XML or damaged ZIP.'),DEFLATE:t('Extrae el XML en Archivos e impórtalo directamente.','Extract the XML file first and import it directly.'),UNSAFE:t('El XML incluye una declaración externa prohibida.','External XML declarations are not supported.')}[code]||t('Formato no compatible o archivo incompleto.','Unsupported format or incomplete file.')
    if(bar.isConnected)sheet(t('Sin cambios','No changes'),`<p>${message}</p>${btn(t('Volver','Back'),'i.apple')}`)
   }
   worker.onerror=()=>failure('FORMAT')
   worker.onmessage=({data})=>{
    if(!bar.isConnected)return stop()
    if(data.error)return failure(data.error)
    if(data.result){stop();return preview(data.result)}
    bar.value=data.progress
   }
   worker.postMessage({file:v.file,options:{from:v.from,to:v.to,types}})
  }
  if(k==='confirm'&&batch){
   if(!batch.total&&!v.profile)return toast(t('No seleccionaste cambios.','No changes selected.'))
   merge(ctx.d,batch,source,today(),!!v.profile)
   await ctx.save();batch=null;ctx.go('health');toast(t('Datos importados.','Data imported.'))
  }
 }
 return {action,submit:onSubmit,discard:()=>{batch=null;worker?.terminate();worker=null}}
}
