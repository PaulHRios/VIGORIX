import {exerciseOn,healthGoals} from './start.js'
import {series} from './health.js'
import {gear,areas} from './training-data.js'
export const goals={general:['Bienestar','Wellness'],fatloss:['Reducir grasa','Reduce body fat'],maintenance:['Mantener peso','Maintain weight'],recomp:['Recomposición','Recomposition'],hypertrophy:['Ganar músculo','Gain muscle'],gain:['Subir de peso','Gain weight'],strength:['Fuerza','Strength'],endurance:['Resistencia','Endurance'],mobility:['Movilidad','Mobility']}
const median=arr=>{const a=arr.slice().sort((a,b)=>a-b);return a.length?(a[(a.length-1)>>1]+a[a.length>>1])/2:null}
const real=o=>!o.estimated&&!['excluded','review'].includes(o.status)&&Number.isFinite(o.value)
export function create(ctx){
 const {e,btn,t,link,row,submit,sheet,close,today,shift,icon,num,date,toast}=ctx
 const profile=()=>ctx.d.profile, label=a=>t(...a)
 const select=(name,title,options,value=profile()[name])=>`<label>${e(title)}<select name="${name}">${Object.entries(options).map(([k,v])=>`<option value="${e(k)}" ${k===String(value??'')?'selected':''}>${e(label(v))}</option>`).join('')}</select></label>`
 const checks=(name,options)=>Object.entries(options).map(([k,v])=>`<label class="check"><input type="checkbox" name="${name}" value="${k}" ${profile()[name]?.includes(k)?'checked':''}>${e(label(v))}</label>`).join('')
 const field=(k,tit,min,max,step=1,value=profile()[k])=>`<label>${e(tit)}<input type="number" inputmode="decimal" name="${k}" min="${min}" max="${max}" step="${step}" value="${e(value??'')}"></label>`
 const goal=()=>label(healthGoals[profile().goal]||goals[profile().goal]||goals.general)
 const types=()=>({sleep:[t('Sueño','Sleep'),'moon','min'],rest:[t('Reposo','Resting HR'),'pulse','lpm'],weight:[t('Peso','Weight'),'scale','kg'],waist:[t('Cintura','Waist'),'scale','cm'],steps:[t('Pasos','Steps'),'steps',''],vo2:['VO₂ máx.','chart','mL/kg/min']})
 const unit=k=>k==='weight'&&profile().unit==='lb'?'lb':k==='waist'&&profile().unit==='lb'?'in':k==='rest'?'bpm':types()[k][2]
 const value=(n,k)=>k==='sleep'?Math.floor(Math.round(n)/60)+' h '+Math.round(n)%60+' min':num(unit(k)==='lb'?n/0.45359237:unit(k)==='in'?n/2.54:n)+' '+unit(k)
 const sort=(a,b)=>(b.date+b.time).localeCompare(a.date+a.time)||(b.sec||0)-(a.sec||0)
 function signal(key){
   const [title,ic]=types()[key], readings=ctx.d.obs.filter(r=>r.type===key&&real(r)).sort(sort)
   const list=Object.entries(series(readings.filter(r=>r.context!=='nap'),key)).sort(([a],[b])=>a.localeCompare(b)).slice(-7).map(([date,value])=>({date,value})), arr=list.map(r=>r.value)
   const range=Math.max(...arr)-Math.min(...arr),hi=Math.max(...arr)
   let plot=''
   if(list.length>1&&!ctx.d.discreet){
    const points=arr.map((v,i)=>[6+128*i/(arr.length-1),range?6+24*(hi-v)/range:18])
    plot=`<svg class="trail" aria-hidden="true" viewBox="0 0 140 36" preserveAspectRatio="none" style="color:var(${key==='sleep'?'--night':'--accent'})">${points.map(([x,y],i)=>`${i&&shift(list[i-1].date,1)===list[i].date?`<line x1="${points[i-1][0]}" y1="${points[i-1][1]}" x2="${x}" y2="${y}" stroke="currentColor" stroke-width="2"/>`:''}<circle cx="${x}" cy="${y}" r="2.5" fill="currentColor"/>`).join('')}</svg>`
   }
   return `<button class="signal" data-a="h.${list.length?'details-':'new-'}${key}"><span class="line">${icon(ic)}${title}</span><strong class="big">${!list.length?'＋':ctx.d.discreet?'•••':value(list.at(-1).value,key)}</strong>${plot}<small class="muted">${list.length?date(list.at(-1).date):t('Registrar','Add entry')}</small></button>`
 }
 function shiftButton(){return `<button type="button" class="pill" data-a="p.shift">${icon('clock')}${ctx.d.late?t('Turno largo','Long shift'):t('Mi turno','My shift')}</button>`}
 function summary(d,hide){
  const p=d.profile,records=d.obs.filter(r=>real(r)&&r.type==='weight'&&!hide.includes('weight')).reverse().sort(sort)
  const latest=records[0], first=shift(today(),-6)
  const days=new Set(d.obs.filter(r=>real(r)&&!hide.includes(r.type)&&r.date>=first&&r.date<=today()).map(r=>r.date))
  const goalWeight=p.targetWeight&& !d.discreet&&!hide.includes('weight')?value(p.targetWeight,'weight'):''
  const last=latest?.value||p.estimatedWeight
  const previous=records.find(r=>r.date<latest?.date)
  const diff=previous?latest.value-previous.value:0
  const delta=previous?`${diff>0?'+':diff<0?'−':''}${value(Math.abs(diff),'weight')} ${t('desde el','since')} ${date(previous.date)}`:''
  const visible=last&&!hide.includes('weight')&&!d.discreet
  const text=visible?(latest?t('Último peso','Latest weight'):t('Peso estimado','Estimated weight')):t('Últimos 7 días','Last 7 days')
  const more=visible?(delta||(latest?date(latest.date):t('Registra una medición para comparar.','Log a reading to compare.'))):t('Días con mediciones','Days with readings')
  return `<section class="hero stack wellness"><div class="between wrap"><span class="kicker">${icon(visible?'scale':'heart')} ${text}</span>${goalWeight?`<span class="small">${t('Meta','Goal')} · ${goalWeight}</span>`:''}</div>
  <div><b class="metric">${visible?value(last,'weight'):days.size+' / 7'}</b><p>${more}</p></div>
  <div class="week-marks" aria-label="${days.size}/7">${Array.from({length:7},(_,i)=>{
   const key=shift(first,i),day=new Date(key+'T12:00:00').toLocaleDateString(t('es-MX','en-US'),{weekday:'short'})
   return `<span class="${days.has(key)?'recorded':''}">${day}</span>`
  }).join('')}</div>
  ${visible?`<small>${days.size}/7 ${t('días con mediciones','days with readings')}</small>`:''}
  <div class="duo">${btn(t('Registrar','Record'),'quick')}${!d.discreet&&['weight','waist','strength'].some(k=>!hide.includes(k))?btn(t('Mi progreso','My progress'),'p.progress','alt'):btn(t('Ver salud','Health'),'go.health','alt')}</div></section>`
 }
 function home(mods){
  const d=ctx.d, hide=d.health.hidden||[], p=d.profile
  const metrics=[...new Set([...(profile().signals||[]),...d.obs.filter(real).sort(sort).map(o=>o.type),'sleep','rest'])].filter(v=>Object.hasOwn(types(),v)&&!hide.includes(v)).slice(0,2)
  const next=mods.h.bp(), status=next?.scheduled===28, note=d.notes.find(a=>a.date===today())
  const hero=status?`<section class="hero"><div class="kicker">${t('Presión · 28/28','Pressure · 28/28')}</div><h2>${t('Semana completa','Week complete')}</h2>${btn(t('Preparar informe','Prepare report'),'r.week-'+next.id)}</section>`:mods.h.home()
  return `<div class="between"><div><div class="kicker">${new Date().toLocaleDateString(t('es-MX','en-US'),{weekday:'long',month:'short',day:'numeric'})}</div><h1>${t('Hoy','Today')}</h1></div>${shiftButton()}</div>
  ${!ctx.persistent?`<div class="between temp"><small>${t('Sesión sin guardar','Unsaved session')}</small>${link(t('Guardar perfil','Save profile'),'create')}</div>`:''}
  ${summary(d,hide)}
  ${next&&!hide.includes('bp')?hero:''}
  ${p.meals===false?'':mods.f.home()}
  ${metrics.length?`<div class="section"><h2>${t('Mis indicadores','My measures')}</h2>${link(t('Ver todos','View all'),'go.health')}</div><div class="duo">${metrics.map(signal).join('')}</div>`:''}
  ${row('note',note?t('Mi registro de hoy','My daily check-in'):t('¿Cómo te sientes?','How do you feel?'),note&&!d.discreet?t('Energía','Energy')+' '+note.energy+'/5':t('Energía, hambre y contexto','Energy, hunger and context'),'p.note')}
  ${exerciseOn(d)?row('gym',t('Ejercicio','Exercise'),d.training.active?t('Retomar sesión','Resume session'):t('Rutinas, equipo y actividad','Workouts and equipment'),'go.training'):''}
  ${d.notes.length>1?row('chart',t('Compara tus jornadas','Compare your days'),t('Sueño, turnos y energía','Sleep, shifts and energy'),'p.experiment'):''}
  <div class="between wrap">${link(t('Cuándo pedir ayuda','When to get help'),'h.help')}${link(t('Importar','Import'),'i.open')}</div>`
 }
 function view(){
  const p=profile(),d=ctx.d
  return `<h1>${t('Perfil y datos','Profile & data')}</h1>
  <div class="hero"><div class="kicker">${t('Mi objetivo','My goal')}</div><h2>${goal()}</h2><p>${d.obs.length} ${t('mediciones','measurements')} · ${p.unit} · ${p.lang.toUpperCase()}</p>${btn(t('Editar perfil','Edit profile'),'p.edit')}</div>
  ${row('meal',t('Comida en Hoy','Meals on Today'),p.meals===false?t('Mostrar mi menú','Show my menu'):t('Visible · Toca para ocultar','Visible · Tap to hide'),'p.meals')}
  ${row('gym',t('Ejercicio opcional','Optional exercise'),exerciseOn(d)?t('Abrir rutinas y entrenamiento','Open workouts and training'):t('Activar y elegir equipo','Enable and choose equipment'),exerciseOn(d)?'go.training':'p.workout')}
  ${exerciseOn(d)?link(t('Ocultar ejercicio','Hide exercise'),'p.hideExercise'):''}
  ${row('settings',t('Preferencias','Preferences'),t('Idioma, unidades, tema, bloqueo y tarjetas','Language, units, theme, lock and cards'),'p.prefs')}
  ${row(d.discreet?'eye':'hide',d.discreet?t('Mostrar cifras','Show values'):t('Modo discreto','Discreet mode'),t('Oculta cifras de inicio y energía del menú','Hide home values and menu energy'),'p.discreet')}
  ${row('calendar',t('Agenda y avisos','Calendar reminders'),t('Llevar mi semana a Calendario','Add this week to Calendar'),'p.calendar')}
  <div class="section"><h2>${t('Tus datos','Your data')}</h2></div>
  ${row('import',t('Importar datos','Import data'),t('Apple Salud · VIGORIX · Atajos','Apple Health · VIGORIX · Shortcuts'),'i.open')}
  ${ctx.persistent?row('save',t('Descargar copia cifrada','Download encrypted backup'),t('Incluye todos los registros y el perfil','All your records and profile'),'backup')+row('reset',t('Restaurar copia','Restore backup'),t('Verificar antes de reemplazar','Check before replacing'),'restore'):row('lock',t('Activar guardado','Enable saving'),t('Guardar esta sesión','Save this session'),'create')}
  ${row('shield',t('Privacidad y ayuda','Privacy and help'),t('Almacenamiento local y modo sin conexión','Local storage and offline access'),'privacy')}
  <p class="small muted">${navigator.serviceWorker?.controller?t('Modo sin conexión instalado','Offline mode installed'):t('Conéctate y abre la app una vez para preparar el uso sin conexión.','Open once while connected to prepare for offline use.')}</p>
  <div class="between wrap"><a class="small" href="../#/builder">VIGORIX ${t('clásico','classic')}</a>${link(t('Borrar espacio','Erase space'),'wipe')}</div>`
 }
 function edit(){
  const p=profile()
  sheet(t('Mi perfil','My profile'),`<form class="stack" data-f="p.edit">
  ${select('goal',t('Objetivo principal','Primary goal'),exerciseOn(ctx.d)?{...goals,...healthGoals}:{...healthGoals,...(!healthGoals[p.goal]&&goals[p.goal]?{[p.goal]:goals[p.goal]}:{})})}
  <div class="duo">${field('age',t('Edad (18+)','Age (18+)'),18,115)}${field('height',t('Estatura · cm','Height · cm'),75,250,0.1)}</div>
  ${select('sex',t('Sexo','Sex'),{'':['Sin indicar','Prefer not to say'],male:['Masculino','Male'],female:['Femenino','Female'],other:['Otro','Other']})}
  ${select('activity',t('Actividad habitual','Usual activity'),{'':['Sin indicar','Unspecified'],low:['Principalmente sentado','Mostly seated'],moderate:['Camino con frecuencia','Frequent walking'],high:['Trabajo físico intenso','Heavy physical work']})}
  <div class="duo">${field('estimatedWeight',t('Peso estimado · kg','Estimated kg'),20,600,0.1)}${field('targetWeight',t('Meta personal · kg','Personal goal · kg'),20,600,0.1)}</div>
  <p class="small muted">${t('Son referencias opcionales. Usa + para registrar un peso medido. No se activa una dieta por fijar una meta.','Optional references. Use + to record a measured weight. Setting a goal does not start a diet.')}</p>
  ${select('risk',t('¿Tienes indicación nutricional médica, antecedentes de TCA o pérdida de peso involuntaria?','Medical nutrition care, eating disorder history or unintentional weight loss?'),{'':['Sin revisar','Unreviewed'],true:['Sí o no lo sé','Yes or unsure'],false:['No','No']})}
  <label class="check"><input type="checkbox" name="pregnancy" ${p.pregnancy?'checked':''}>${t('Embarazo, posparto o lactancia','Pregnancy, postpartum or nursing')}</label>
  ${submit(t('Guardar perfil','Save profile'))}${btn(t('Ahora no','Not now'),'close','ghost')}</form>`)
 }
 function workout(){
  sheet(t('Ejercicio','Exercise'),`<form class="stack" data-f="p.workout"><p>${t('Al activar esta sección podrás entrar desde Hoy. Puedes ocultarla en Perfil sin borrar tu historial.','Enable this section to access it from Today. You can hide it from Profile without losing your history.')}</p>
  ${select('level',t('Experiencia al entrenar','Training experience'),{beginner:['Inicial','Beginner'],balanced:['Intermedia','Intermediate'],advanced:['Avanzada','Advanced']})}
  ${select('mobility',t('Limitación de movilidad','Mobility limitations'),{full:['Ninguna','None'],mild:['Leve','Mild'],severe:['Importante','Significant']})}
  <details><summary>${t('Equipo disponible','Available equipment')}</summary>${checks('equipment',gear)}</details>
  <details><summary>${t('Zonas que prefieres evitar','Areas to avoid')}</summary>${checks('avoidAreas',areas)}</details>
  ${submit(t('Ver mis rutinas','See my workouts'))}</form>`)
 }
 function prefs(){
  const p=profile(),opts=Object.fromEntries(Object.entries(types()).map(([k,[name]])=>[k,[name,name]]))
  sheet(t('Preferencias','Preferences'),`<form class="stack" data-f="p.prefs">
   ${select('lang','Idioma / Language',{es:['Español','Español'],en:['English','English']})}
   ${select('unit',t('Peso y cintura','Weight and waist'),{kg:['kg · cm','kg · cm'],lb:['lb · in','lb · in']})}
   ${select('theme',t('Apariencia','Appearance'),{auto:['Sistema','System'],light:['Clara','Light'],dark:['Oscura','Dark']})}
   ${select('autolock',t('Bloquear por inactividad','Lock after inactivity'),{5:['5 min','5 min'],15:['15 min','15 min'],30:['30 min','30 min'],60:['60 min','60 min']},p.autolock||15)}
   ${[0,1].map(i=>select('s'+i,t('Señal','Signal')+' '+(i+1),{'':['Automática','Automatic'],...opts},p.signals?.[i]||'')).join('')}
   ${submit(t('Guardar','Save'))}</form>`)
 }
 function checkin(){
  const d=ctx.d, n=d.notes.find(a=>a.date===today())
  sheet(t('Mi día','My day'),`<form data-f="p.note" class="stack">
   <div class="duo">${field('energy',t('Energía · 1 a 5','Energy · 1–5'),1,5,1,n?.energy||3)}${field('hunger',t('Hambre · 1 a 5','Hunger · 1–5'),1,5,1,n?.hunger||3)}</div>
   <label>${t('Nota privada, no aparece en el informe','Private note, excluded from reports')}<textarea rows="3" name="note" maxlength="500">${e(n?.text)}</textarea></label>
   ${submit(t('Guardar','Save'))}</form>
   <details><summary>${t('Historial','History')} · ${d.notes.length}</summary>${d.notes.slice().reverse().map(a=>`<div class="card"><b>${date(a.date)}</b><p>${t('Energía','Energy')} ${a.energy} · ${t('Hambre','Hunger')} ${a.hunger}</p><p>${e(a.text)}</p>${link(t('Eliminar nota','Delete note'),'p.remove-'+a.date)}</div>`).join('')}</details>`)
 }
 function progress(){
  const d=ctx.d,first=shift(today(),-83),log=d.obs.filter(r=>real(r)&&r.date>=first&&r.date<=today())
  const baseline=log.filter(r=>r.type==='strength').sort(sort)[0]
  const tracks=[['weight',t('Peso','Weight')],['waist',t('Cintura','Waist')],...(exerciseOn(d)||baseline?[['strength',t('Fuerza','Strength')]]:[])]
  const detail=tracks.filter(([k])=>!d.health.hidden?.includes(k)).map(([k,title])=>{
    const sample=log.filter(r=>r.type===k)
    const ref=sample.slice().sort(sort)[0]
    const comparable=sample.filter(r=>['source','device','method',...(k==='strength'?['exercise','load','context','effort']:[])].every(a=>r[a]===ref[a]))
    const daily=Object.entries(series(comparable,k))
    const v=n=>k==='strength'?num(n)+' reps':value(n,k)
    const weeks=Array.from({length:12},(_,i)=>{
      const start=shift(first,i*7),end=shift(start,6)
      const data=daily.filter(([date])=>date>=start&&date<=end).map(([,n])=>n)
      return {start,end,n:data.length,m:median(data)}
    })
    const valid=weeks.filter(x=>x.n),nums=valid.map(x=>x.m),min=Math.min(...nums),max=Math.max(...nums)
    let last=null
    const graph=weeks.map(({m},i)=>{
      if(m==null){last=null;return ''}
      const x=i*25+12,y=max===min?32:55-46*(m-min)/(max-min)
      const dot=`${last?`<path stroke="currentColor" stroke-width="2" d="M${last.x} ${last.y} L${x} ${y}"/>`:''}<circle fill="currentColor" cx="${x}" cy="${y}" r="3.5"/>`
      last={x,y}
      return dot
    }).join('')
    const caption=k==='strength'&&baseline?`<p class="muted small">${e(baseline.exercise)} · ${num(baseline.load)} kg · ${e(baseline.context)} · ${e(baseline.effort)}/10</p>`:''
    const change=valid.length>1?v(nums[0])+' → '+v(nums.at(-1)):valid.length?v(nums[0]):'—'
    return `<section class="card stack"><div class="between wrap"><h3>${title}</h3><b>${change}</b></div>${caption}
      ${graph?`<svg viewBox="0 0 300 64" width="100%" style="color:var(--accent)" aria-hidden="true">${weeks.map((_,i)=>`<path stroke="var(--edge)" d="M${12+i*25} 4v56"/>`).join('')}${graph}</svg>
      <details><summary>${valid.length}/12 ${t('semanas con datos','weeks with data')}</summary><table><thead><tr><th>${t('Semana','Week')}</th><th>${t('Días','Days')}</th><th>${t('Mediana','Median')}</th></tr></thead><tbody>${weeks.map(w=>`<tr><td>${date(w.start)}</td><td>${w.n}/7</td><td>${w.n?v(w.m):'—'}</td></tr>`).join('')}</tbody></table></details>`:''}
      ${btn(ref?t('Ver historial','View history'):t('Registrar','Add entry'),'h.'+(ref?'details-':'new-')+k,'alt')}</section>`
  }).join('')
  sheet(t('Mi progreso','My progress'),`<div class="stack"><p>${date(first)} – ${date(today())}</p><p class="muted small">${t('Cada gráfica usa las mismas semanas y su propia escala. Comparamos medianas de días con mediciones de la misma fuente.','Charts use the same weeks and individual scales. We compare daily medians from the same source.')}</p>${detail}</div>`)
 }
 function experiment(){
  const d=ctx.d, first=shift(today(),-27), days=d.notes.filter(n=>n.date>=first)
  const nights=series(d.obs.filter(o=>o.context!=='nap'),'sleep')
  const rows=[false,true].map(late=>{
   const sample=days.filter(n=>n.late===late), sleeps=sample.map(n=>nights[shift(n.date,1)]).filter(Number.isFinite)
   return `<tr><td>${late?t('Largo','Long'):t('Habitual','Usual')}</td><td>${sample.length}</td><td>${sample.length?num(median(sample.map(n=>n.energy)))+'/5':'—'}</td><td>${sleeps.length?value(median(sleeps),'sleep'):'—'} (${sleeps.length})</td></tr>`
  }).join('')
  sheet(t('Comparar jornadas','Compare days'),`<div class="card stack"><h3>${t('¿Descansas distinto al salir tarde?','Do you sleep differently after a long shift?')}</h3><p>${date(first)} – ${date(today())}</p><table><thead><tr><th>${t('Turno','Shift')}</th><th>${t('Días','Days')}</th><th>${t('Energía','Energy')}</th><th>${t('Sueño (n)','Sleep (n)')}</th></tr></thead><tbody>${rows}</tbody></table><p class="small muted">${t('Medianas de tus notas diarias y del primer registro de sueño del día siguiente. El número entre paréntesis cuenta las noches. Los días sin nota no participan. La comparación no prueba causalidad.','Medians of daily check-ins and the first sleep record on the following day. Parentheses count nights. Days without check-ins are omitted. A comparison does not prove causation.')}</p></div>${btn(t('Registrar mi día','Log my day'),'p.note')}`)
 }
 function calendar(){
   const d=ctx.d,campaign=d.health.campaigns?.find(c=>!c.closed&&c.start<=today()&&shift(c.start,6)>=today())
   const slots=campaign?[campaign.am,campaign.pm]:['20:00']
   const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//VIGORIX//Pulso//ES','CALSCALE:GREGORIAN']
   const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
   for(let i=0;i<7;i++)for(const time of slots){
    const day=shift(campaign?.start||today(),i)
    const start=day.replaceAll('-','')+'T'+time.replace(':','')+'00'
    if(new Date(day+'T'+time)<=new Date())continue
    lines.push('BEGIN:VEVENT','UID:'+start+'-pulso@local','DTSTAMP:'+stamp,'DTSTART:'+start,'DURATION:PT10M','SUMMARY:Pulso','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Pulso','TRIGGER:PT0M','END:VALARM','END:VEVENT')
   }
   if(lines.length===4)return toast(t('No quedan horarios esta semana.','No more slots this week.'))
   lines.push('END:VCALENDAR','')
   ctx.download(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}),'Pulso.ics')
 }
 async function action(k){
  if(k==='edit')return edit()
  if(k==='workout')return workout()
  if(k==='prefs')return prefs()
  if(k==='note')return checkin()
  if(k==='progress')return progress()
  if(k==='experiment')return experiment()
  if(k==='shift')return sheet(t('Ajustar jornada','Adjust day'),`<div class="card stack"><h3>${ctx.d.late?t('Volver al horario habitual','Restore regular day'):t('Turno largo de hoy','Long shift today')}</h3><p>${ctx.d.late?t('Vuelve a tu rutina normal y a los horarios habituales.','Return to your regular routine and mealtimes.'):t('Se propone un entrenamiento de 10 minutos y la cena a las 21:30. Se conservan las horas personalizadas, las sesiones iniciadas y los registros.','Use a 10-minute workout and a 21:30 dinner. Custom meal times, active sessions and logs stay in place.')}</p><p class="small muted">${t('La semana de presión conserva sus horarios. Puedes revertir el cambio hoy.','Blood pressure times stay unchanged. You can reverse the change today.')}</p></div>${btn(t('Aplicar cambios','Apply changes'),'p.apply')}`)
  if(k==='calendar'){
   const campaign=ctx.d.health.campaigns?.find(c=>!c.closed&&c.start<=today()&&shift(c.start,6)>=today())
   return sheet(t('Recordatorios','Reminders'),`<p>${campaign?t('Sesiones pendientes según el horario de tu semana de presión.','Remaining time slots for this blood pressure week.')+' '+campaign.am+' · '+campaign.pm:t('Un aviso a las 20:00 por día durante siete días, incluido hoy si aún no pasó la hora.','One reminder at 20:00 per day over seven days, including today if still upcoming.')}</p><p class="small muted">${t('Descarga e importa el archivo en tu calendario. Los avisos solo dicen Pulso. Si cambias de horario, elimina los eventos anteriores en tu calendario.','Download and import into your calendar. Alerts only say Pulso. If you reschedule, remove the old events in your calendar.')}</p>${btn(t('Descargar calendario','Download calendar'),'p.ics')}`)
  }
  if(k==='ics')return calendar()
  if(k==='apply'){
    const d=ctx.d;d.late=!d.late;d.lateDate=today();(d.food.long??={})[today()]=d.late
    const n=d.notes.find(a=>a.date===today());if(n)n.late=d.late
  }else if(k==='meals')profile().meals=profile().meals===false
  else if(k==='hideExercise')profile().exerciseEnabled=false
  else if(k==='discreet')ctx.d.discreet=!ctx.d.discreet
  else if(k.startsWith('remove-'))return sheet(t('¿Eliminar nota?','Delete note?'),btn(t('Eliminar','Delete'),'p.yes-'+k.slice(7),'danger'))
  else if(k.startsWith('yes-'))ctx.d.notes=ctx.d.notes.filter(a=>a.date!==k.slice(4))
  else return
  await ctx.save();close();ctx.render();toast(t('Actualizado','Updated'))
 }
 async function save(k,v,form){
   const p=profile()
   if(k==='workout'){
    const f=new FormData(form)
    Object.assign(p,{exerciseEnabled:true,level:v.level,mobility:v.mobility,equipment:[...new Set(['none',...f.getAll('equipment')])],avoidAreas:f.getAll('avoidAreas')})
    await ctx.save();return ctx.go('training')
   }
   if(k==='edit'){
    Object.assign(p,{goal:v.goal,age:+v.age||null,height:+v.height||null,sex:v.sex,activity:v.activity,estimatedWeight:+v.estimatedWeight||null,targetWeight:+v.targetWeight||null,risk:v.pregnancy||v.risk==='true'?true:v.risk==='false'?false:null,pregnancy:!!v.pregnancy,complete:true})
   }else if(k==='prefs')Object.assign(p,{unit:v.unit,theme:v.theme,lang:v.lang,autolock:+v.autolock,signals:[v.s0,v.s1].filter(Boolean)})
   else if(k==='note'){
    if(!(+v.energy&&+v.hunger))return toast(t('Completa ambas escalas','Fill in both scales'))
    ctx.d.notes=ctx.d.notes.filter(n=>n.date!==today()).concat({date:today(),late:ctx.d.late,energy:+v.energy,hunger:+v.hunger,text:v.note.trim()})
   }
   await ctx.save();close();ctx.render();toast(t('Guardado','Saved'))
 }
 return {home,shiftButton,view,action,submit:save}
}
