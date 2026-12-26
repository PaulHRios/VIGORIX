// Work in local calendar dates. A week always has seven dates, including during DST.
const pad = n => String(n).padStart(2, '0')
const dayAfter = (day, by) => {
  const d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + by)
  return d.toISOString().slice(0, 10)
}
const medianOf = list => {
  if (!list.length) return null
  const sorted = [...list].sort((a, b) => a - b)
  const center = Math.floor(sorted.length / 2)
  return (sorted[center] + sorted[sorted.length - 1 - center]) / 2
}
const meanOf = list => list.length ? list.reduce((a,b) => a+b, 0) / list.length : null
const rounded = value => value == null ? '—' : String(Math.round(value * 10) / 10)
const measures = list => ({ n: list.length, value: medianOf(list) })

// Compare complete dates. Thresholds describe coverage only, never clinical risk.
export function compareDaily(days, today) {
  function sample(offset, count) {
    const last = dayAfter(today, -offset)
    const first = dayAfter(last, 1 - count)
    const values = Object.entries(days)
      .filter(([date, value]) => date >= first && date <= last && Number.isFinite(value))
      .map(([, value]) => value)
    return { first, last, ...measures(values) }
  }
  const current = sample(1,7), reference = sample(8,28)
  const previous = sample(8,7), fixed = sample(15,28)
  const delta = current.n >= 4 && reference.n >= 14 ? current.value - reference.value : null
  const difference = part => Math.round((part.value - fixed.value) * 10) / 10
  const repeated = delta != null && previous.n >= 4 && fixed.n >= 14
    && difference(current) * difference(previous) > 0
  return { current, reference, delta, repeated, previous, fixed }
}

// Long views have a fixed calendar axis. No interpolation, including empty months.
export function chartPeriods(days, end, span) {
  const months = span >= 365
  const count = months ? (span === 365 ? 12 : 120) : span
  const keys = Array.from({length: count}, (_, i) => {
    if (!months) return dayAfter(end, i + 1 - count)
    const month = new Date(end.slice(0, 7) + '-01T12:00:00Z')
    month.setUTCMonth(month.getUTCMonth() + i + 1 - count)
    return month.toISOString().slice(0, 7)
  })
  const groups = new Map(keys.map(key => [key, []]))
  for (const [date, value] of Object.entries(days)) {
    if (date <= end && Number.isFinite(value)) groups.get(months ? date.slice(0, 7) : date)?.push(value)
  }
  return keys.map(key => ({ key, ...measures(groups.get(key)) }))
}

const aha = 'https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/'
function safety(t) {
  return `<details class="h-safety"><summary>${t('Cuándo pedir ayuda','When to get help')}</summary>
    <p>${t('Guía para adultos en EE. UU. El embarazo y el posparto requieren indicaciones específicas.','For US adults. Pregnancy and postpartum care require separate guidance.')}</p>
    <p><strong>${t('En una emergencia llama al 911 sin esperar a la app ni a otra medición.','In an emergency, call 911 without waiting for this app or another reading.')}</strong></p>
    <p>${t('Si la lectura actual es mayor de 180 sistólica o mayor de 120 diastólica (mmHg) y hay dolor de pecho o espalda, falta de aire, debilidad, entumecimiento, cambios visuales o dificultad para hablar, llama al 911 de inmediato.','If the current systolic reading is above 180 or diastolic above 120 (mmHg) with chest or back pain, shortness of breath, weakness, numbness, vision changes or trouble speaking, call 911 immediately.')}</p>
    <p>${t('Si supera cualquiera de esas cifras sin esos síntomas ni otros nuevos que te preocupen, espera al menos un minuto y vuelve a medir. Si sigue en ese rango, contacta de inmediato a un profesional de salud.','Above either level without these or other new, concerning symptoms, wait at least a minute and measure again. If it is still that high, contact a healthcare professional immediately.')}</p>
    <p>${t('Esta bitácora no vigila emergencias ni diagnostica. No cambies medicamentos por una lectura sin consultar.','This log does not monitor emergencies or diagnose. Consult your clinician before changing medications.')}</p>
    <h3>${t('Referencia de presión en adultos','Adult BP reference')}</h3>
    <p>${t('Compara las dos cifras de una toma en mmHg. Si corresponden a filas distintas, se usa la categoría superior. Una lectura aislada no confirma una enfermedad.','Compare both numbers in mmHg. Use the higher category if the values fall on different rows. One reading cannot confirm a diagnosis.')}</p>
    <table><thead><tr><th>${t('Categoría AHA','AHA category')}</th><th>${t('Valores','Values')}</th></tr></thead><tbody>
    <tr><td>${t('Normal','Normal')}</td><td>&lt;120 ${t('y','and')} &lt;80</td></tr>
    <tr><td>${t('Elevada','Elevated')}</td><td>120–129 ${t('y','and')} &lt;80</td></tr>
    <tr><td>${t('Etapa 1','Stage 1')}</td><td>130–139 ${t('o','or')} 80–89</td></tr>
    <tr><td>${t('Etapa 2','Stage 2')}</td><td>≥140 ${t('o','or')} ≥90</td></tr>
    <tr><td>${t('Ver ayuda inmediata arriba','See urgent help above')}</td><td>&gt;180 ${t('o','or')} &gt;120</td></tr>
    </tbody></table>
    <a href="${aha}" target="_blank" rel="noreferrer">${t('Ver categorías','See categories')} ↗</a><br>
    <a href="${aha}when-to-call-911-for-high-blood-pressure" target="_blank" rel="noreferrer">American Heart Association ↗</a>
  </details>`
}

const clock = (now=new Date()) => pad(now.getHours()) + ':' + pad(now.getMinutes())
const timeOf = r => Date.parse(r.start||`${r.date}T${r.time || '00:00'}:${pad(r.sec||0)}`)
const compare = (a,b) => a.date.localeCompare(b.date) || String(a.time).localeCompare(String(b.time)) || (a.sec||0)-(b.sec||0)
const realDate = s => /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && dayAfter(s,0)===s
const realTime = s => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)
const ok = r => !r.estimated && r.status!=='excluded' && r.status!=='review' && Number.isFinite(r.value)
const fullEnd = plan => dayAfter(plan.start, 6)
const endOf = plan => plan.closed || fullEnd(plan)
const slotOf = r => ['am','pm','extra'].includes(r.slot) ? r.slot : (r.time<'12:00'?'am':'pm')
const pair = b => b.sys==null ? '—' : `${Math.round(b.sys)}/${Math.round(b.dia)}`

export function bpStats(rows, from, to) {
  const all = rows.filter(r=>r.type==='bp' && r.date>=from && r.date<=to).sort(compare)
  const valid=[], excluded=[], seen=new Set(), slots = new Map()
  let scheduled=0, sessions=0, quick=0
  for (const r of all) {
    const key = `${r.date}-${slotOf(r)}`
    if (!ok(r) || !Number.isFinite(r.dia) || r.dia<=0 || r.value<=0 || (r.value<=r.dia && !r.confirmed) || (r.id && seen.has(r.id))) {
      excluded.push(r)
      continue
    }
    if(r.id) seen.add(r.id)
    valid.push(r)
    if (!slots.has(key)) slots.set(key,[])
    const list=slots.get(key)
    if(slotOf(r)!=='extra') {
      if(list.length<2) scheduled++
      if(list.length===1) {
        sessions++
        if(timeOf(r)-timeOf(list[0])<60000) quick++
      }
    }
    list.push(r)
  }
  return {scheduled,sessions,quick,slots,total:valid.length,valid,excluded,extra:valid.length-scheduled,
    sys:meanOf(valid.map(r=>r.value)),dia:meanOf(valid.map(r=>r.dia))}
}

// Merge true sleep intervals, never total time in bed. Fragments already combined by
// an importer may include awake gaps, so prefer explicit intervals over their envelope.
export function sleepSpans(sleepRows) {
  const parts=[]
  for(const r of sleepRows) {
    if(!ok(r)) continue
    for(const [start,end] of (Array.isArray(r.intervals) && r.intervals.length ? r.intervals : [[r.start,r.end]])) {
      const a=Date.parse(start), b=Date.parse(end)
      if (b>a) parts.push([a,b])
    }
  }
  const ranges=[]
  for(const [a,b] of parts.sort((a,b)=>a[0]-b[0])) {
    const last=ranges.at(-1)
    if(last && last[1]>=a) last[1]=Math.max(last[1],b)
    else ranges.push([a,b])
  }
  return ranges
}
function sleepMinutes(rows) {
  const ranges=sleepSpans(rows)
  // Without start times we cannot prove non-overlap. Use one total per day.
  return ranges.length ? ranges.reduce((sum,[a,b])=>sum+(b-a)/60000,0) : medianOf(rows.map(r=>r.value))
}
export function hrContext(r,spans) {
  if(r.context==='awake' || r.context==='asleep') return r.context
  const at=r.start ? Date.parse(r.start):timeOf(r)
  let lo=0,hi=spans.length
  while(lo<hi) {
    const middle=(lo+hi)>>>1
    if(spans[middle][1]<=at)lo=middle+1
    else hi=middle
  }
  return spans[lo]?.[0]<=at?'asleep':'unknown'
}
export function series(rows,type) {
  const groups=new Map()
  for(const r of rows) {
    if(r.type!==type || !ok(r)) continue
    if(!groups.has(r.date)) groups.set(r.date,[])
    groups.get(r.date).push(r)
  }
  return Object.fromEntries([...groups].map(([date,group])=>[date,type==='sleep'?sleepMinutes(group):
    type==='hr'?Math.min(...group.map(r=>r.value)):medianOf(group.map(r=>r.value))]))
}
function splitBy(type,r) {
  switch(type) {
    case 'lab':return [r.name,r.unit,r.ref,r.method,r.lab,r.fasting,r.op]
    case 'strength':return [r.exercise,r.load,r.context,r.effort]
    case 'walk':return [r.route,r.effort]
    case 'vo2':return [r.context || 'watch']
    case 'sleep':return [r.context==='nap'?'nap':'main']
    case 'hr':return [r.context]
    default:return []
  }
}
const eventTypes=['walk','strength','lab','waist','vo2']
const units = {weight:'kg',waist:'cm',sleep:'min',rest:'bpm',hr:'bpm',vo2:'mL/kg/min',steps:'',lab:'',bp:'mmHg',energy:'kcal',strength:'reps',walk:'min'}
function typeList(t) {
  return {
    weight:[t('Peso','Weight'),'scale'],waist:[t('Cintura','Waist'),'target'],
    sleep:[t('Sueño','Sleep'),'moon'],rest:[t('Pulso en reposo','Resting heart rate'),'heart'],
    hr:[t('Pulso por contexto','Heart rate by context'),'pulse'],vo2:[t('Capacidad aeróbica','Cardio fitness'),'chart'],
    steps:[t('Pasos','Steps'),'steps'],energy:[t('Energía activa','Active energy'),'sun'],
    strength:[t('Fuerza de referencia','Strength benchmark'),'gym'],walk:[t('Caminata de referencia','Walking benchmark'),'clock'],
    lab:[t('Laboratorio','Lab results'),'list'],bp:[t('Presión arterial','Blood pressure'),'heart']
  }
}



export function create(ctx) {

  const {e,t,btn,icon,row,sheet,today,date,toast} = ctx
  const rows = type=>ctx.d.obs.filter(r=>r.type===type).sort(compare)
  const plans = ()=>ctx.d.health.campaigns || []
  const planFor = day=>plans().find(plan=>plan.start<=day && endOf(plan)>=day)
  const stats = p => ({...p,end:endOf(p),...bpStats(ctx.d.obs,p.start,endOf(p))})
  const bp = () => {
    const plan=planFor(today())
    return plan && !plan.closed?stats(plan):null
  }
  const lb = () => ctx.d.profile.unit==='lb'
  const typeName = type => typeList(t)[type]?.[0] || type
  const statusName = r => r.estimated?t('Estimación','Estimate'):r.status==='review'?t('Revisar','Review'):r.status==='excluded'?t('Excluido','Excluded'):''
  const slotName = slot => slot==='am'?t('Mañana','Morning'):slot==='pm'?t('Noche','Evening'):t('Adicional','Extra')
  const armName = arm => arm==='left'?t('Brazo izquierdo','Left arm'):arm==='right'?t('Brazo derecho','Right arm'):t('Sin especificar','Unspecified')
  const pulseLabel = k => k==='asleep'?t('Al dormir','Asleep'):k==='awake'?t('En vigilia','Awake'):t('Contexto desconocido','Unknown context')
  const plus = n => (n>0?'+':'')+rounded(n)
  const label = (key,title,css='link',data={}) => `<button type="button" data-a="h.${key}" class="${css}" ${Object.entries(data).map(([k,v])=>`data-${k}="${e(v)}"`).join(' ')}>${e(title)}</button>`
  const field = (title, name, value='', type='text', more='') => `<label>${e(title)}<input name="${name}" type="${type}" value="${e(value??'')}" ${more}></label>`
  const select = (title,name,choice,options) => `<label>${e(title)}<select name="${name}">${options.map(([key,text])=>`<option value="${e(key)}" ${choice===key?'selected':''}>${e(text)}</option>`).join('')}</select></label>`
  const check = (name,text,checked=false) => `<label class="check"><input type="checkbox" name="${name}" ${checked?'checked':''}>${e(text)}</label>`
  const submitButton = text => `<button class="btn" type="submit">${e(text||t('Guardar','Save'))}</button>`
  const noData = () => t('Sin registros','No records')
  const unitOf = r => lb() && r.type==='weight'?'lb':lb() && r.type==='waist'?'in':(r.unit || units[r.type] || '')
  const display = (r,n=r.value) => unitOf(r)==='lb' && r.type==='weight'?n/0.45359237:unitOf(r)==='in' && r.type==='waist'?n/2.54:n
  const duration = min => `${Math.floor(Math.round(min)/60)} h ${Math.round(min)%60} min`
  const amount = r => r.type==='bp'?`${r.value}/${r.dia} mmHg`:r.type==='sleep'?duration(r.value):
    `${r.type==='lab'?(r.op||'')+r.value:rounded(display(r))} ${unitOf(r)}`.trim()
  const localId = id=>ctx.d.obs.find(r=>r.id===id)
  const src = r=>r.source==='manual'?t('Manual','Manual'):r.source||''
  const edit = (r,txt=amount(r))=>label('edit',txt,'link',{id:r.id})
  const lastDate = () => `max="${today()}" min="1900-01-01" required`
  const closeAndSave = async msg=>{await ctx.save();ctx.close();ctx.render();toast(msg || t('Guardado','Saved'))}

  // The same timer powers the home widget and the recording dialog. Saving an
  // absolute end time keeps it correct when a phone locks or the page reloads.
  const timer = () => {
    const v=ctx.d.health.timer
    return v && v.end+3600000>Date.now()?v:null
  }
  const remaining = () => Math.max(0,Math.ceil(((timer()?.end||0)-Date.now())/1000))
  function timerText() {
    const n=remaining()
    return n?`${pad(Math.floor(n/60))}:${pad(n%60)}`:t('Listo para medir','Ready to measure')
  }
  function tick() {
    document.querySelectorAll('[data-h-clock]').forEach(el=>{el.textContent=timerText()})
    document.querySelectorAll('[data-h-lock]').forEach(el=>{el.disabled=remaining()>0})
  }
  const counter = () => `<strong data-h-clock>${timerText()}</strong>`
  const startLabel = () => timer()?t('Continuar toma','Resume reading'):t('Registrar presión','Log blood pressure')
  function slotCounts(info) {
    return ['am','pm'].map(s=>`${slotName(s)} ${Math.min(info.slots.get(today()+'-'+s)?.length||0,2)}/2`).join(' · ')
  }
  function home() {
    const info=bp(), wait=timer(), dateNow=today()
    const n=slot=>info?.slots.get(dateNow+'-'+slot)?.length||0
    const next=n('am')<2 && clock()<'12:00'?'am':n('pm')<2?'pm':''
    const slot=info && next ? `${slotName(next)} · ${info[next]}`:''
    const title=wait?(wait.kind==='rest'?t('Descanso previo','Rest before measuring'):t('Segunda toma','Second reading')):info?
      (info.scheduled===28?t('Semana completa','Week complete'):next?slot:n('am')<2?t('Revisa las tomas de hoy','Check today’s readings'):t('Sesiones de hoy listas','Today’s sessions complete')):
      t('Tu semana de presión','Your blood pressure week')
    return `<section class="hero">
      <div class="between"><span class="kicker">${icon('heart')} ${t('Presión arterial','Blood pressure')}</span>
      ${info?`<span>${info.scheduled} / 28</span>`:''}</div>
      <h2>${e(title)} ${wait?counter():''}</h2>
      ${info?`<progress value="${info.scheduled}" max="28" aria-label="${t('Tomas','Readings')}"></progress><p>${date(info.start)} – ${date(info.end)} · ${info.sessions}/14 ${t('sesiones','sessions')}</p><small>${slotCounts(info)}</small>`:
        `<p>${t('Dos sesiones diarias durante siete días. Elige tus horarios o registra una sola toma.','Two sessions a day for seven days. Pick your times or save a single reading.')}</p>`}
      ${btn(wait||info?startLabel():t('Empezar seguimiento','Start tracking'),wait||info?'h.bp':'h.setup')}
      </section>`
  }
  function view() {
    const hidden=ctx.d.health.hidden||[], info=bp()
    const title=t('Salud','Health')
    const all=typeList(t)
    const latest=new Map()
    for(const r of ctx.d.obs) if(!latest.has(r.type)||compare(latest.get(r.type),r)<=0)latest.set(r.type,r)
    const list=Object.keys(all).filter(k=>k!=='bp' && !hidden.includes(k))
    const groups=[list.filter(k=>latest.has(k)),list.filter(k=>!latest.has(k))]
    const recent=type=>{
      const [name,i]=all[type], last=latest.get(type)
      return row(i,name,last?(ctx.d.discreet?t('Ver registros','View records'):`${amount(last)} · ${date(last.date)} ${statusName(last)}`):t('Agregar primera medición','Add first measurement'),last?'h.details-'+type:'h.new-'+type)
    }
    return `<h1>${title}</h1>
      ${btn(t('Registrar una medición','Log a measurement'),'h.add')}
      ${!hidden.includes('bp')?`<section class="card stack">
      <div class="between"><h2>${t('Presión arterial','Blood pressure')}</h2>${label('log',t('Historial','History'))}</div>
      ${info?`<div class="between"><b>${info.scheduled}/28 ${t('tomas','readings')}</b>${label('week',t('Ver semana','View week'),'link',{id:info.id})}</div>
        <progress value="${info.scheduled}" max="28" aria-label="${t('Tomas de presión','Pressure readings')}"></progress>
        <span class="small">${date(info.start)} – ${date(info.end)} · ${e(info.am)} / ${e(info.pm)}<br>${slotCounts(info)}</span>`:
        `<p class="muted">${t('Conserva lecturas sueltas o inicia una semana con dos sesiones al día.','Save individual readings or start a week with two daily sessions.')}</p>`}
      ${timer()?counter():''}
      ${btn(startLabel(),'h.bp')}${!info?btn(t('Configurar 7 días','Set up 7 days'),'h.setup','alt'):''}
      ${safety(t)}</section>`:''}
      <div class="section"><h2>${t('Mis indicadores','My measures')}</h2>${label('hide',t('Personalizar','Customize'))}</div>
      ${groups[0].length?`<section class="card">${groups[0].map(recent).join('')}</section>`:''}
      ${groups[1].length?`<section class="card"><h3>${t('Empieza cuando quieras','Start when ready')}</h3>${groups[1].map(recent).join('')}</section>`:''}
      <p class="muted small">${t('Las tendencias comparan tus propios registros. No sustituyen una valoración médica.','Trends compare your own records. They do not replace a medical assessment.')}</p>`
  }



  function setup() {
    if(bp()) return week(bp().id)
    const last=plans().at(-1)
    const start=last && endOf(last)>=today()?dayAfter(endOf(last),1):today()
    sheet(t('Programa siete días','Set up seven days'),`<form data-f="h.setup" class="stack">
      <p>${t('Dos tomas en la mañana y dos en la noche, con al menos un minuto entre las tomas de cada sesión. Los horarios sirven como guía dentro de la app. El seguimiento termina solo al séptimo día.','Two morning and two evening readings, at least a minute apart in each pair. Times are in-app cues. The series ends automatically after seven days.')}</p>
      ${field(t('Primer día','First day'),'start',start,'date','required min="1900-01-01" max="'+start+'"')}
      <div class="duo">${field(slotName('am'),'am',last?.am||'07:00','time','required')}${field(slotName('pm'),'pm',last?.pm||'20:00','time','required')}</div>
      ${select(t('Brazo','Arm'),'arm',last?.arm||'left',['left','right'].map(v=>[v,armName(v)]))}
      <small>${t('Si ya hay lecturas en estas fechas, aparecerán en el seguimiento. Usa el mismo brazo y un tensiómetro de brazo validado con brazalete de tu talla.','Existing readings on those dates will count. Use the same arm and a validated upper-arm monitor with a correctly sized cuff.')}</small>
      ${submitButton(t('Guardar seguimiento','Save schedule'))}
      ${btn(t('Solo quiero registrar una toma','Log a single reading'),'h.bp','ghost')}
    </form>`)
  }
  function summary(from,to) {
    const b=bpStats(ctx.d.obs,from,to)
    if(!b.total) return b.excluded.length?t(`Presión sin promedio. ${b.excluded.length} tomas por revisar o excluidas.`,`No BP average. ${b.excluded.length} readings pending review or excluded.`):''
    const sub=slot=>{
      const r=b.valid.filter(m=>slotOf(m)===slot)
      return r.length?`${slotName(slot)} ${pair({sys:meanOf(r.map(m=>m.value)),dia:meanOf(r.map(m=>m.dia))})} (n=${r.length})`:''
    }
    const byDay=new Set(b.valid.map(r=>r.date))
    const lines=[`${typeName('bp')} · ${t('Media','Mean')} ${pair(b)} mmHg · n=${b.total} · ${byDay.size} ${t('días con datos','days with data')}`,
      ['am','pm','extra'].map(sub).filter(Boolean).join(' · '),
      t(`Pares registrados ${b.sessions} · separados por menos de 60 s ${b.quick} · exclusiones ${b.excluded.length}`,`Pairs logged ${b.sessions} · less than 60 s apart ${b.quick} · excluded ${b.excluded.length}`)]
    for(const p of plans()) {
      if(p.start<from || endOf(p)>to) continue
      const ps=stats(p)
      lines.push(`${p.start} – ${ps.end} · ${ps.scheduled}/28 ${t('tomas previstas','scheduled readings')} · ${ps.sessions}/14 ${t('pares','pairs')} · ${t('día 1 incluido','day one included')}`)
    }
    return lines.join('\n')
  }
  function breakdown(b) {
    const average=b.total?`<div class="big">${pair(b)} <small>mmHg</small></div>`:`<b>${t('Aún sin promedio','No average yet')}</b>`
    return `<div class="notice">
      <span class="kicker">${b.scheduled===28?t('Promedio','Average'):t('Promedio parcial','Partial average')}</span>${average}
      <p>${b.total} ${t('válidas','valid')} · ${b.extra} ${t('adicionales','extra')} · ${b.excluded.length} ${t('excluidas','excluded')}</p>
      <details><summary>${t('Cómo se calcula','How it works')}</summary>
      <p>${t('Se promedian todas las tomas válidas, incluso el primer día y las adicionales. Los promedios se redondean al final. Las adicionales no completan otra sesión.','All valid readings count, including day one and extras. Only final averages are rounded. Extras cannot fill another session.')}</p>
      ${b.total?`<p>${b.valid.reduce((s,r)=>s+r.value,0)} ÷ ${b.total} = ${rounded(b.sys)}<br>${b.valid.reduce((s,r)=>s+r.dia,0)} ÷ ${b.total} = ${rounded(b.dia)}</p>`:''}
      <a href="https://www.ama-assn.org/media/41731/download" target="_blank" rel="noreferrer">American Medical Association ↗</a>
      </details></div>
      ${b.quick?`<p class="warn">${t(`Revisa ${b.quick} pares separados por menos de un minuto.`,`Check ${b.quick} pairs recorded less than a minute apart.`)}</p>`:''}
      ${b.excluded.length?`<details><summary>${t('Revisar exclusiones','Review exclusions')}</summary>${b.excluded.map(r=>`<p>${edit(r)} · ${date(r.date)} · ${statusName(r)||t('Verificar','Check')}</p>`).join('')}</details>`:''}`
  }
  function week(id) {
    const p=plans().find(x=>x.id===id)
    if(!p)return log()
    const b=stats(p)
    const prev=plans().filter(x=>x.start<b.start && x.arm===b.arm && fullEnd(x)===endOf(x)).map(stats).reverse().find(x=>x.scheduled===28)
    function cell(day,slot) {
      const readings=b.slots.get(day+'-'+slot)||[]
      const data=readings.map(r=>`<div>${edit(r,`${r.value}/${r.dia}`)}<small> ${e(r.time)}</small></div>`).join('')
      const canAdd=readings.length<2 && day<=today() && day<=b.end
      return `<td>${data}${canAdd?label('copy',t('+ Toma','+ Reading'),'link',{day,slot}):!data?'—':''}</td>`
    }
    const days=Array.from({length:7},(_,i)=>dayAfter(b.start,i))
    const extra=b.valid.filter(r=>slotOf(r)==='extra')
    sheet(t('Semana de presión','Blood pressure week'),`<div class="stack">
      ${safety(t)}
      <span>${date(p.start)} – ${date(b.end)} · ${armName(b.arm)}</span>
      <b>${b.scheduled}/28 ${t('tomas previstas','scheduled readings')} · ${b.sessions}/14 ${t('pares','pairs')}</b>
      <progress value="${b.scheduled}" max="28" aria-label="${t('Progreso','Progress')}"></progress>
      ${breakdown(b)}
      ${prev && b.scheduled===28?`<span>${t('Semana anterior comparable','Previous comparable week')} · ${date(prev.start)} · ${pair(prev)} mmHg</span>`:''}
      <table><thead><tr><th>${t('Día','Day')}</th><th>${slotName('am')}<br>${e(b.am)}</th><th>${slotName('pm')}<br>${e(b.pm)}</th></tr></thead>
      <tbody>${days.map(d=>`<tr><th>${date(d)}</th>${cell(d,'am')}${cell(d,'pm')}</tr>`).join('')}</tbody></table>
      ${extra.map(r=>`<div>${slotName('extra')} ${date(r.date)} ${edit(r)}</div>`).join('')}
      ${bp()?.id===id?`${btn(startLabel(),'h.bp')}${btn(t('Recordatorios en calendario','Calendar reminders'),'p.calendar','alt')}<details><summary>${t('Cerrar antes del día 7','Close before day 7')}</summary>
        <p>${t('Conservarás todas tus tomas. Si importaste avisos al calendario, bórralos ahí.','All readings will be kept. Remove any imported reminders from your calendar.')}</p>
        ${label('finish',t('Finalizar hoy','End today'),'btn alt',{id})}</details>`:''}
      ${b.total?btn(t('Informe de esta semana','Report this week'),'r.week-'+p.id):''}
      ${btn(t('Ver historial','View history'),'h.log','alt')}
    </div>`)
  }
  function records(list) {
    return list.map(r=>`<div class="between wrap"><div>${edit(r,r.type==='lab'?`${r.name} · ${amount(r)}`:amount(r))}
      <div class="small muted">${e(r.date)} · ${e(r.time)} · ${e(src(r))}${r.type==='hr'?` · ${pulseLabel(r.context)}`:''}
      ${r.type==='bp'?` · ${slotName(slotOf(r))}`:''} ${e(statusName(r))}</div>
      ${r.type==='lab'?`<div class="small">${e([r.ref,r.flag].filter(Boolean).join(' · '))}</div>`:''}
      ${r.note?`<div class="small">${e(r.note)}</div>`:''}</div>${label('edit',t('Editar','Edit'),'link',{id:r.id})}</div>`).join('')
  }
  function pages(key,count,page,data={}) {
    return count<=20?'':`<div class="between">${page>0?label(key,t('Anterior','Previous'),'link',{...data,page:page-1}):''}
      ${page+1} / ${Math.ceil(count/20)}
      ${(page+1)*20<count?label(key,t('Siguiente','Next'),'link',{...data,page:page+1}):''}</div>`
  }
  function pressureTrend(span=365,month='') {
    const samples=bpStats(ctx.d.obs,'1900-01-01',today()).valid
    // One true arithmetic mean for each month, regardless of the count per date.
    const buckets=chartPeriods({},today(),span).map(({key})=>{
      const values=samples.filter(r=>r.date.startsWith(key))
      return { key,n:values.length,sys:meanOf(values.map(r=>r.value)),dia:meanOf(values.map(r=>r.dia)) }
    })
    const valid=buckets.filter(b=>b.n).reverse()
    const curve=key=>chart(buckets.map(b=>({...b,value:b[key]})),'mmHg')
    const switches=[365,3650].map(v=>label('bpchart',v===365?t('1 año','1 yr'):t('10 años','10 yr'),'chip'+(span===v?' on':''),{span:v})).join('')
    const monthReads=month?samples.filter(r=>r.date.startsWith(month)).reverse():[]
    sheet(typeName('bp'),`<div class="stack">
      <div class="between"><b>${t('Promedios mensuales','Monthly averages')}</b>${label('log',t('Historial','History'))}</div>
      <div class="chips">${switches}</div>
      <small>${t('Se incluyen todas las tomas válidas. Compara semanas completas para revisar cambios con los mismos horarios.','Includes all valid readings. Compare full weeks to check changes at consistent times.')}</small>
      ${month?`<h3>${e(month)}</h3>${records(monthReads)}`:''}
      <h3>${t('Sistólica','Systolic')} · mmHg</h3>${curve('sys')}
      <h3>${t('Diastólica','Diastolic')} · mmHg</h3>${curve('dia')}
      ${valid.map(b=>`<div class="between">${label('bpchart',b.key,'link',{span,month:b.key})}<span>${pair(b)} mmHg · n=${b.n}</span></div>`).join('')}
      ${safety(t)}
    </div>`)
  }
  function log(page=0) {
    const all=rows('bp').reverse(), weeks=plans().slice().reverse()
    sheet(typeName('bp'),`<div class="stack">${safety(t)}${btn(startLabel(),'h.bp')}
      ${!bp()?btn(t('Iniciar semana','Start a week'),'h.setup','alt'):''}
      ${all.length?btn(t('Tendencia mensual · 1 o 10 años','Monthly trend · 1 or 10 years'),'h.bpchart','ghost'):''}
      ${weeks.length?`<h3>${t('Semanas','Weeks')}</h3>`:''}
      ${weeks.map(p=>{const b=stats(p);return label('week',`${p.start} · ${pair(b)} · ${b.scheduled}/28`,'btn alt',{id:p.id})}).join('')}
      <h3>${t('Todas las lecturas','All readings')}</h3>
      ${records(all.slice(page*20,page*20+20))||noData()}${pages('log',all.length,page)}</div>`)
  }



  function chart(points,unit) {
    const numbers=points.map(p=>p.value).filter(Number.isFinite)
    if(!numbers.length)return `<div class="notice">${t('No hay datos en este periodo. Amplía el intervalo.','No records in this period. Try a longer interval.')}</div>`
    const hi=Math.max(...numbers),lo=Math.min(...numbers)
    const x=i=>42+(276*i/(points.length-1)), y=v=>hi===lo?63:106-(86*(v-lo)/(hi-lo))
    const describe=t(`De ${rounded(lo)} a ${rounded(hi)} ${unit}. ${numbers.length} puntos disponibles.`,`From ${rounded(lo)} to ${rounded(hi)} ${unit}. ${numbers.length} available points.`)
    const marks=points.map(({value},i)=>{
      if(value==null)return ''
      const prev=points[i-1]?.value
      return `${prev==null?'':`<line x1="${x(i-1)}" y1="${y(prev)}" x2="${x(i)}" y2="${y(value)}" stroke="currentColor" stroke-width="2"/>`}
      <circle cx="${x(i)}" cy="${y(value)}" r="${points.length>50?1.8:3.4}" fill="currentColor"/>`
    }).join('')
    return `<svg role="img" aria-label="${e(describe)}" viewBox="0 0 330 137" width="100%" style="display:block;color:var(--accent)">
      <path d="M42 20H318 M42 63H318 M42 106H318" stroke="currentColor" opacity=".15" stroke-dasharray="4 4"/>
      <g fill="currentColor" font-size="10"><text x="0" y="${y(hi)+3}">${rounded(hi)}</text>
      ${hi===lo?'':`<text x="0" y="109">${rounded(lo)}</text>`}
      <text x="42" y="131">${e(points[0].key)}</text><text x="318" y="131" text-anchor="end">${e(points.at(-1).key)}</text></g>${marks}</svg>`
  }
  function groupTitle(type,r) {
    const other=t('Sin especificar','Unspecified')
    switch(type) {
      case 'sleep':return r.context==='nap'?t('Siestas','Naps'):t('Descanso principal','Main sleep')
      case 'hr':return pulseLabel(r.context)
      case 'lab':return [r.name,(r.op||'')+r.unit,r.ref,r.method,r.lab,r.fasting==='yes'?t('Ayuno','Fasting'):r.fasting==='no'?t('Sin ayuno','Not fasting'):''].filter(Boolean).join(' · ')
      case 'vo2':return r.context==='lab'?t('Laboratorio','Lab'):t('Estimación del reloj','Watch estimate')
      case 'strength':return `${r.exercise} · ${rounded(r.load)} kg · ${r.context||other} · ${r.effort}/10`
      case 'walk':return `${r.route} · ${r.effort}/10`
      default:return ''
    }
  }
  function dailyCard(days,unit) {
    const b=compareDaily(days,today())
    const sample=(p,n)=>`<p class="small">${p.first} – ${p.last} · ${p.n}/${n} ${t('días','days')} · ${rounded(p.value)} ${e(unit)}</p>`
    const diff = b.delta==null ? `${t('Faltan días para comparar','Need more days for comparison')} · ${b.current.n}/7 · ${b.reference.n}/28`:
      `${plus(b.delta)} ${e(unit)} · ${t('7 días vs. 28 anteriores','7 days vs previous 28')}`
    return `<div class="notice"><strong>${diff}</strong>
      ${b.repeated?`<p>${t('Dos semanas en la misma dirección. Revisa qué cambió en esos días.','Two weeks in the same direction. Check what changed on those days.')}</p>`:''}
      <details><summary>${t('Fechas y cálculo','Dates and calculation')}</summary>
      <p>${t('Medianas de días completos, sin contar hoy. Se requieren al menos 4 de 7 días y 14 de los 28 previos. Son criterios de cobertura, no límites médicos.','Medians of complete days before today. Requires 4 of 7 days and 14 of the preceding 28. These are coverage criteria, not medical thresholds.')}</p>
      ${sample(b.current,7)}${sample(b.reference,28)}
      ${b.repeated?`<p>${t('Ambas semanas contra el mismo periodo anterior','Both weeks against one earlier period')}</p>${sample(b.previous,7)}${sample(b.fixed,28)}`:''}</details></div>`
  }
  function insight(type,group) {
    if(type==='hr') {
      const recent=group.find(ok)
      if(!recent)return ''
      const low=group.filter(r=>ok(r) && r.date===recent.date).reduce((a,b)=>a.value<=b.value?a:b)
      const center=low.start?Date.parse(low.start):timeOf(low)
      const nearby=ctx.d.obs.filter(r=>{
        if(!['hr','sleep','rest','walk','strength'].includes(r.type)||!ok(r))return false
        const start=r.start?Date.parse(r.start):timeOf(r),end=r.end?Date.parse(r.end):start
        return start<=center+1800000 && end>=center-1800000
      }).sort(compare)
      return `<details><summary>${t('Ver ese momento','View that moment')} · ${e(low.time)} ± 30 min</summary>
        <p>${t('Mínimo del último día con datos en este contexto. La hora sola no indica que dormías.','Lowest on the latest recorded day within this context. Time alone cannot identify sleep.')}</p>
        ${nearby.slice(0,60).map(r=>`<div>${e(r.time)} · ${typeName(r.type)} · ${edit(r)}</div>`).join('')}
        <p class="small">${t('Solo se ven registros guardados. Los mínimos diarios no contienen todas las muestras del reloj.','Only stored records are shown. Daily lows do not include every watch sample.')}</p>
        <a target="_blank" rel="noreferrer" href="https://www.heart.org/en/health-topics/arrhythmia/about-arrhythmia/bradycardia--slow-heart-rate">American Heart Association ↗</a></details>`
    }
    if(type==='sleep') {
      const last=group.filter(ok).slice(0,7)
      return `<details><summary>${t('Horarios y calidad','Schedule and quality')}</summary>
        ${last.map(r=>`<div>${date(r.date)} · ${r.start?clock(new Date(r.start))+' – ':''}${e(r.time)} · ${r.quality?`${e(r.quality)}/5`:'—'}</div>`).join('')}
        <p>${t('Solo se cuentan minutos dormidos. Se unen intervalos que coinciden. Sin intervalos se usa la mediana de las duraciones del mismo día.','Counts sleep minutes only. Overlapping intervals are merged. Without intervals, the daily median duration is used.')}</p>
        <a href="https://www.cdc.gov/sleep/about/" target="_blank" rel="noreferrer">${t('Sueño por edad · CDC','Sleep by age · CDC')} ↗</a></details>`
    }
    return ''
  }
  function detail(type,data={}) {
    if(type==='bp')return log()
    if(!Object.hasOwn(units,type))return
    const all=rows(type).reverse()
    if(!all.length)return formFor(type)
    const ranges=type==='hr'?sleepSpans(rows('sleep')):[]
    const grouped=new Map()
    for(let r of all) {
      if(type==='hr')r={...r,context:hrContext(r,ranges)}
      const signature=JSON.stringify(splitBy(type,r))
      if(!grouped.has(signature))grouped.set(signature,[])
      grouped.get(signature).push(r)
    }
    const groups=[...grouped.values()]
    let idx=Number(data.group)||0
    if(!groups[idx])idx=0
    const group=groups[idx],head=group[0],unit=unitOf(head)
    const span=Number(data.span)||30
    const periods=[[7,'7 d'],[30,'30 d'],[90,'90 d'],[365,t('1 año','1 yr')],[3650,t('10 años','10 yr')]]
    const toggle=(on,text,args)=>label('period',text,'chip'+(on?' on':''),{type,span,group:idx,...args})
    const exact=type!=='lab' || (!head.op && !!head.ref && !!head.lab && !!head.method)
    const dataRows=group.filter(ok)
    const days=series(dataRows.map(r=>({...r,value:display(r)})),type)
    const points=chartPeriods(days,today(),span)
    const month=data.month||''
    const filtered=month?group.filter(r=>r.date.startsWith(month)):group
    const page=+data.page||0
    const last=dataRows[0]
    const event=eventTypes.includes(type)
    const prior=dataRows[1]
    const changes=group.filter((r,i)=>group[i+1] && src(r)!==src(group[i+1])).slice(0,6)
    const latestDay=last?.date
    const headline=last?(event?amount(last):type==='sleep'?duration(days[latestDay]):`${rounded(days[latestDay])} ${unit}`):'—'
    const labelTop=type==='hr'?t('Mínimo del día','Daily minimum'):event?t('Último registro','Latest record'):t('Último día','Latest day')
    const histogram=points.filter(p=>p.n>0).reverse()
    sheet(typeName(type),`<div class="stack">
      <div class="between"><span class="kicker">${labelTop} · ${last?date(latestDay):'—'}</span>${label('new-'+type,t('+ Agregar','+ Add'))}</div>
      ${groupTitle(type,head)?`<div class="chips">${groups.map((g,i)=>toggle(i===idx,groupTitle(type,g[0]),{group:i})).join('')}</div>`:''}
      <div class="big">${e(headline)}</div>
      ${!exact?`<p class="notice">${t('Verifica el intervalo, laboratorio y método antes de comparar. Los valores con signos de desigualdad se conservan sin calcular diferencias.','Verify reference range, laboratory and method before comparing. Inequality results are preserved without calculating differences.')}</p>`:
        `<div class="chips">${periods.map(([v,txt])=>toggle(v===span,txt,{span:v})).join('')}</div>
        ${chart(points,unit)}
        <details><summary>${span>=365?t('Abrir mes · medianas','Open month · medians'):t('Ver valores diarios','View daily values')}</summary>
          ${histogram.map(p=>`<div class="between">${span>=365?label('period',p.key,'link',{type,span,group:idx,month:p.key}):p.key}<span>${rounded(p.value)} ${e(unit)} ${span>=365?`· ${p.n} d`:''}</span></div>`).join('')||noData()}</details>
        ${event?(prior?`<div class="notice">${t('Anterior comparable','Previous comparable event')} · ${date(prior.date)} · ${e(amount(prior))} · Δ ${plus(display(last)-display(prior))} ${e(unit)}</div>`:`<p class="muted small">${t('Se necesitan dos registros comparables.','Two comparable events are needed.')}</p>`):dailyCard(days,unit)}`}
      ${insight(type,group)}
      ${changes.length?`<details><summary>${t('Cambios de fuente','Source changes')}</summary>${changes.map(r=>`<p>${e(r.date)} · ${e(src(r))}</p>`).join('')}</details>`:''}
      <h3>${t('Historial','History')} ${e(month)}</h3>
      ${month?toggle(false,t('Ver todas las fechas','All dates'),{}):''}
      ${records(filtered.slice(page*20,page*20+20))}${pages('period',filtered.length,page,{type,span,group:idx,month})}
    </div>`)
  }



  function measurementInputs(type,r,live) {
    const value=r.value??''
    const required='required inputmode="decimal" step="any"'
    const posInt='required inputmode="numeric" min="1" step="1"'
    const positive='required inputmode="decimal" min="0.001" step="any"'
    const short='maxlength="70"'
    const effort=()=>field(t('Esfuerzo percibido (1–10)','Perceived effort (1–10)'),'effort',r.effort,'number',posInt+' max="10"')
    switch(type) {
      case 'bp':{
        const plan=planFor(r.date||today()),wait=timer()
        const last=live && wait?.kind==='second'?localId(wait.rowId):null
        const slot=r.slot||last?.slot||slotOf({time:r.time || clock()})
        return `<div class="duo">
          ${field(t('Sistólica','Systolic')+' · mmHg','value',value,'number',posInt+' max="999"')}
          ${field(t('Diastólica','Diastolic')+' · mmHg','dia',r.dia,'number',posInt+' max="999"')}</div>
          <div class="duo">${select(t('Sesión','Session'),'slot',slot,['am','pm','extra'].map(s=>[s,slotName(s)]))}
          ${select(t('Brazo','Arm'),'arm',r.arm||last?.arm||plan?.arm||'',['','left','right'].map(a=>[a,armName(a)]))}</div>
          ${field(t('Pulso opcional · lpm','Optional pulse · bpm'),'pulse',r.pulse,'number','min="1" max="999" step="1" inputmode="numeric"')}
          <div hidden data-h-inverted>${check('confirmed',t('Confirmo que la sistólica es menor o igual a la diastólica. Verifiqué ambas cifras.','I checked both numbers and confirm systolic is at or below diastolic.'),r.confirmed)}</div>`
      }
      case 'weight':
      case 'waist':{
        const options=type==='weight'?['kg','lb']:['cm','in']
        const unit=options[lb()?1:0]
        const v=value===''?'':Math.round(display({...r,type},value)*10000)/10000
        return `${type==='waist'?`<small>${t('De pie, cinta horizontal justo arriba de la cadera, sin apretar. Mide después de exhalar.','Stand with the tape level just above your hipbones. Measure after exhaling, without tightening the tape.')}</small>`:''}
          <div class="duo">${field(typeName(type),'value',v,'number',positive)}
          ${select(t('Unidad','Unit'),'unit',unit,options.map(a=>[a,a]))}</div>
          ${check('estimated',t('Es una estimación. Omitir en cálculos.','Estimated. Keep out of calculations.'),r.estimated)}`
      }
      case 'sleep':return `<div class="duo">
        ${field(t('Horas dormidas','Hours asleep'),'hours',value===''?'':Math.floor(Math.round(value)/60),'number','required min="0" max="24" step="1" inputmode="numeric"')}
        ${field(t('Minutos','Minutes'),'minutes',value===''?0:Math.round(value)%60,'number','required min="0" max="59" step="1" inputmode="numeric"')}</div>
        <div class="duo">${select(t('Periodo','Period'),'context',r.context,[['main',t('Principal','Main sleep')],['nap',t('Siesta','Nap')]])}
          ${select(t('Descanso al despertar','Rested on waking'),'quality',String(r.quality||''),[['','—'],['1',t('1 · Agotado','1 · Exhausted')],['2','2'],['3','3'],['4','4'],['5',t('5 · Descansado','5 · Refreshed')]])}</div>
        ${check('continuous',t('Dormí sin interrupciones. Usar este horario para contextualizar el pulso.','Uninterrupted sleep. Use this interval for heart rate context.'),r.continuous)}
        <small>${t('Usa los minutos de sueño real y la hora en que despertaste.','Enter actual sleep time and the time you woke up.')}</small>`
      case 'hr':
      case 'rest':return `${field(t('Pulso · lpm','Heart rate · bpm'),'value',value,'number',posInt+' max="999"')}
        ${type==='hr'?select(t('Contexto','Context'),'context',r.context,['unknown','awake','asleep'].map(s=>[s,pulseLabel(s)])):
          `<small>${t('Usa la cifra de reposo. El mínimo del día se registra aparte.','Use the resting value. Daily lows are logged separately.')}</small>`}`
      case 'lab':return `
        ${field(t('Prueba','Test'),'name',r.name,'text',short+' required placeholder="LDL, HbA1c…"')}
        <div class="duo">${select(t('Signo','Qualifier'),'op',r.op,['','<','>','≤','≥'].map(s=>[s,s||'=']))}
        ${field(t('Resultado','Result'),'value',value,'number',required)}</div>
        <div class="duo">${field(t('Unidad','Unit'),'unit',r.unit,'text','required maxlength="24" placeholder="mg/dL"')}
        ${field(t('Intervalo de referencia','Reference range'),'ref',r.ref,'text',short)}</div>
        ${field(t('Marca del informe','Lab flag'),'flag',r.flag,'text',short)}
        ${field(t('Laboratorio','Laboratory'),'lab',r.lab,'text',short)}
        <div class="duo">${field(t('Método','Method'),'method',r.method,'text',short)}
        ${select(t('Ayuno','Fasting'),'fasting',r.fasting,[['','—'],['yes',t('Sí','Yes')],['no','No']])}</div>
        <small>${t('Copia los datos del informe, sin nombre ni folio. Los intervalos varían entre laboratorios.','Copy the report without personal identifiers. Reference ranges vary across labs.')}</small>`
      case 'strength':return `${field(t('Movimiento','Movement'),'exercise',r.exercise,'text',short+' required')}
        ${field(t('Equipo y variante','Equipment and variation'),'context',r.context,'text',short+' required')}
        <div class="duo">${field(t('Carga externa (kg)','External load (kg)'),'load',r.load??0,'number',required+' min="0"')}
        ${field(t('Repeticiones','Repetitions'),'value',value,'number',posInt)}</div>${effort()}`
      case 'walk':return `${field(t('Ruta, pendiente o altitud','Route, slope or altitude'),'route',r.route,'text',short+' required')}${field(t('Duración (min)','Duration (min)'),'value',value,'number',positive)}${effort()}`
      case 'vo2':return `${field(t('VO₂ máx. · mL/kg/min','VO₂ max · mL/kg/min'),'value',value,'number',positive)}
        ${select(t('Método','Method'),'context',r.context,[['watch',t('Estimación de reloj','Watch estimate')],['lab',t('Laboratorio','Lab')]])}`
      default:return `${field(`${typeName(type)} ${units[type]}`,'value',value,'number',required+' min="0"')}
        <small>${t('Registra el total del día una vez. Si ya existe, edítalo desde el historial.','Log the daily total once. Edit any existing entry in history.')}</small>`
    }
  }
  function formFor(type,r={},live=false) {
    if(!Object.hasOwn(units,type))return
    const pressure=type==='bp', wait=live?timer():null
    let top=''
    if(pressure) {
      top=safety(t)
      if(live)top+=wait?`<div class="notice"><div class="between">
        <strong>${wait.kind==='rest'?t('Descanso previo','Before measuring'):t('Segunda toma','Second reading')}</strong>${counter()}</div>
        <p>${wait.kind==='rest'?t('Guarda silencio, apoya la espalda y el brazo. No uses el teléfono durante el descanso.','Stay quiet with your back and arm supported. Put your phone down during rest.'):t('Primera toma guardada. Espera al menos un minuto entre lecturas.','First reading saved. Allow at least a minute between readings.')}</p></div>`:
        `<div class="notice">
        <p>${t('Descansa sentado al menos 5 minutos, sin hablar. Apoya ambos pies, espalda y brazo. Coloca el brazalete sobre la piel, a la altura del corazón.','Rest seated in silence for at least 5 minutes. Support both feet, back and arm. Place the cuff on bare skin at heart level.')}</p>
        <details><summary>${t('Antes de empezar','Before you start')}</summary>
        <p>${t('Evita cafeína, ejercicio y tabaco 30 minutos antes. Vacía la vejiga. Usa un monitor validado de brazo y brazalete de tu talla.','Avoid caffeine, exercise and smoking for 30 minutes. Empty your bladder. Use a validated upper-arm monitor with a cuff that fits.')}</p>
        <a href="${aha}monitoring-your-blood-pressure-at-home" target="_blank" rel="noreferrer">American Heart Association ↗</a></details>
        ${label('rest',t('Iniciar descanso de 5 min','Start 5 min rest'))}</div>`
      if(live)top+=`<div class="between"><b>${t('Toma actual','Current reading')}</b>${label('copy',t('Transcribir otra hora','Enter another time'))}</div>`
    }
    const timing = live?'':`<div class="duo">
      ${field(type==='sleep'?t('Día al despertar','Wake date'):type==='lab'?t('Día de toma','Sample date'):t('Fecha','Date'),'date',r.date||today(),'date',lastDate())}
      ${field(type==='sleep'?t('Desperté a las','Wake time'):t('Hora','Time'),'time',r.time||clock(),'time','required')}</div>`
    const previous=r.revisions?.length?`<details><summary>${t('Correcciones','Corrections')} · ${r.revisions.length}</summary>${r.revisions.map(old=>`<p>${e(old.date)} · ${e(old.time)} · ${e(amount(old))}</p>`).join('')}</details>`:''
    const extra=pressure && live?`
      ${wait?label('stop',t('Terminar sin otra toma','Finish without another reading'),'btn alt'):''}
      ${!bp()?btn(t('Configurar semana de presión','Set up a week'),'h.setup','ghost'):''}`:''
    sheet(r.id?t(`Editar · ${typeName(type)}`,`Edit · ${typeName(type)}`):typeName(type),`
      <form data-f="h.record" autocomplete="off" class="stack">
        <input type="hidden" name="type" value="${type}"><input type="hidden" name="id" value="${e(r.id||'')}">
        ${live?'<input type="hidden" name="live" value="1">':''}
        ${top}${timing}
        ${measurementInputs(type,r,live)}
        <details ${r.note||r.status==='excluded'||r.status==='review'?'open':''}><summary>${t('Notas y calidad del dato','Notes and data quality')}</summary>
          ${field(t('Contexto, síntomas o técnica','Context, symptoms or technique'),'note',r.note,'text','maxlength="240"')}
          ${select(t('Estado','Status'),'status',r.status,[['ok',t('Incluir','Include')],['review',t('Pendiente de revisión','Pending review')],['excluded',t('Excluir del cálculo','Exclude from calculations')]])}
          ${r.id?`<small>${t('Fuente','Source')} · ${e(src(r))} ${e(r.origValue??'')} ${e(r.origUnit??'')}</small>`:''}
        </details>
        <button type="submit" class="btn" ${wait?'data-h-lock '+(remaining()?'disabled':''):''}>${t('Guardar','Save')}</button>
        ${extra}${previous}
        ${r.id?`<details><summary>${t('Eliminar registro','Delete record')}</summary>
          <p>${t('También se borrará el historial de correcciones de este registro.','This will also remove its edit history.')}</p>
          ${label('remove',t('Confirmar eliminación','Confirm deletion'),'btn danger',{id:r.id})}</details>`:''}
        ${pressure?btn(t('Historial de presión','Pressure history'),'h.log','ghost'):''}
      </form>`)
  }



  function normalize(values,existing,now) {
    const type=values.type
    const live=values.live==='1' && type==='bp' && !existing
    const date=live?today():values.date, time=live?clock(now):values.time
    if(!realDate(date)||!realTime(time)||date>today()||date<'1900-01-01')return null
    if(!live && date===today() && time>clock(now) && existing?.time!==time)return null
    const value=type==='sleep'?+values.hours*60 + +values.minutes:Number(values.value)
    if(!Number.isFinite(value)||Math.abs(value)>1e9 || (type!=='sleep' && !String(values.value??'').trim()))return null
    if(type!=='lab' && (value<0 || (value===0 && !['energy','steps'].includes(type))))return null
    const sec=(live||(!existing&&type==='weight'&&date===today()&&time===clock(now)))?now.getSeconds():(existing?.time===time && existing?.date===date ? existing.sec||0 : 0)
    const status=['excluded','review'].includes(values.status)?values.status:'ok'
    const text=name=>String(values[name]??'').trim().slice(0,70)
    const r={type,date,time,sec,value,unit:units[type],status,note:String(values.note||'').trim().slice(0,240)}
    if(type==='bp') {
      r.dia=Number(values.dia)
      if(![value,r.dia].every(v=>Number.isInteger(v) && v>0 && v<1000))return null
      if(values.pulse) {
        r.pulse=Number(values.pulse)
        if(!Number.isInteger(r.pulse)||r.pulse<1||r.pulse>=1000)return null
      }
      r.arm=['left','right'].includes(values.arm)?values.arm:''
      r.slot=['am','pm','extra'].includes(values.slot)?values.slot:slotOf(r)
      r.confirmed=value<=r.dia && !!values.confirmed
    } else if(type==='weight'||type==='waist') {
      const from=values.unit
      if(!(type==='weight'?['kg','lb']:['cm','in']).includes(from))return null
      const factor=from==='lb'?0.45359237:from==='in'?2.54:1
      r.value=value*factor
      if(existing && Math.abs(existing.value/factor-value)<0.00005)r.value=existing.value
      r.estimated=!!values.estimated
    } else if(type==='sleep') {
      if(!Number.isInteger(value)||value>1440||+values.minutes>=60||+values.minutes<0||+values.hours<0)return null
      r.context=values.context==='nap'?'nap':'main'
      r.quality=Number(values.quality)||null
      r.continuous=!!values.continuous
      if(r.continuous) {
        const at=timeOf(r)
        r.start=new Date(at-value*60000).toISOString()
        r.end=new Date(at).toISOString()
      }
    } else if(type==='rest'||type==='hr') {
      if(value>999)return null
      if(type==='hr')r.context=['asleep','awake'].includes(values.context)?values.context:'unknown'
    } else if(type==='lab') {
      for(const k of ['name','unit','ref','flag','method','lab','fasting'])r[k]=text(k)
      r.op=['<','>','≤','≥'].includes(values.op)?values.op:''
      if(!r.name||!r.unit)return null
    } else if(type==='vo2')r.context=values.context==='lab'?'lab':'watch'
    else if(type==='strength'||type==='walk'){
      r.effort=Number(values.effort)
      if(!Number.isInteger(r.effort)||r.effort<1||r.effort>10)return null
      if(type==='strength') {
        r.load=Number(values.load)
        r.exercise=text('exercise')
        r.context=text('context')
        if(!r.exercise||!r.context||!Number.isFinite(r.load)||r.load<0||!Number.isInteger(r.value))return null
      } else {
        r.route=text('route')
        if(!r.route)return null
      }
    }
    return r
  }
  async function record(values,form) {
    const {type,id}=values, health=ctx.d.health
    if(!Object.hasOwn(units,type))return
    const existing=id?localId(id):null
    if(id && existing?.type!==type)return
    const live=values.live==='1' && type==='bp' && !existing
    if(live && remaining())return toast(t('Espera a que termine el contador.','Wait for the countdown to finish.'))
    const now=new Date()
    const r=normalize(values,existing,now)
    if(!r)return toast(t('Revisa las cifras, la fecha y la hora. Usa datos ya medidos.','Check your numbers, date and time. Only enter measurements already taken.'))
    if(type==='bp' && r.value<=r.dia && !r.confirmed) {
      const check=form?.querySelector('[data-h-inverted]')
      if(check){check.hidden=false;check.querySelector('input').focus()}
      return toast(t('Revisa ambas cifras. Si son correctas, confirma antes de guardar.','Review both readings. If correct, confirm before saving.'))
    }
    if(existing) {
      const {revisions,...original}=existing
      const updated={...existing,...r,edited:true,revisions:[...(revisions||[]),original]}
      if(type==='bp' && r.pulse==null)delete updated.pulse
      if(existing.date!==r.date||existing.time!==r.time||type==='sleep' && (Math.round(existing.value)!==r.value || r.continuous!==!!existing.continuous)){
        delete updated.intervals
        if(!r.continuous){delete updated.start;delete updated.end}
      } else if(type==='sleep' && existing.intervals && !r.continuous)updated.value=existing.value
      ctx.d.obs[ctx.d.obs.indexOf(existing)]=updated
      if(health.timer?.rowId===id && !ok(updated))delete health.timer
    } else {
      r.id=ctx.id()
      r.source='manual'
      ctx.d.obs.push(r)
    }
    if(!live) return closeAndSave()
    const second=timer()?.kind==='second'
    delete health.timer
    if(!second && ok(r) && r.slot!=='extra') {
      health.timer={kind:'second',end:now.getTime()+60000,rowId:r.id}
      await ctx.save()
      ctx.render()
      formFor('bp',{},true)
      return
    }
    return closeAndSave(t('Lectura guardada','Reading saved'))
  }
  async function submit(key,v,form) {
    if(key==='record')return record(v,form)
    if(key==='hide') {
      ctx.d.health.hidden=Object.keys(units).filter(type=>!v['show-'+type])
      return closeAndSave()
    }
    if(key==='setup') {
      if(!realDate(v.start)||v.start<'1900-01-01'||v.start>dayAfter(today(),1)||!realTime(v.am)||!realTime(v.pm)||
        v.am>='12:00'||v.pm<'12:00'||!['left','right'].includes(v.arm))
        return toast(t('Revisa la fecha. Elige una hora antes del mediodía y otra después.','Check the date. Choose one time before noon and one after.'))
      if(plans().some(p=>v.start<=endOf(p) && fullEnd(v)>=p.start))
        return toast(t('Ya existe una semana en esas fechas. Revisa el historial.','A week already exists on those dates. Check your history.'))
      const p={id:ctx.id(),start:v.start,am:v.am,pm:v.pm,arm:v.arm}
      ctx.d.health.campaigns=[...plans(),p].sort((a,b)=>a.start.localeCompare(b.start))
      await ctx.save()
      ctx.render()
      week(p.id)
    }
  }
  async function action(key,el) {
    const data=el?.dataset||{}
    if(key.startsWith('details-'))return detail(key.slice(8))
    if(key.startsWith('new-'))return formFor(key.slice(4),{},key==='new-bp')
    switch(key) {
      case 'add':{
        const all=typeList(t)
        return sheet(t('Registrar','Log'),`<div class="card">${['bp',...Object.keys(all).filter(k=>k!=='bp')].map(k=>row(all[k][1],all[k][0],units[k]||'','h.new-'+k)).join('')}</div>`)
      }
      case 'hide':return sheet(t('Indicadores visibles','Visible measures'),`<form data-f="h.hide">
        <p>${t('Ocultar un indicador conserva su historial.','Hiding a measure keeps its history.')}</p>
        ${Object.keys(units).map(k=>check('show-'+k,typeName(k),!ctx.d.health.hidden?.includes(k))).join('')}
        ${submitButton()}</form>`)
      case 'period':return detail(data.type,data)
      case 'weight':case 'sleep':return formFor(key)
      case 'pulse':return detail('hr')
      case 'help':return sheet(t('Ayuda inmediata','Immediate help'),safety(t).replace('<details ','<details open '))
      case 'setup':return setup()
      case 'week':return week(data.id)
      case 'log':return log(Number(data.page)||0)
      case 'bpchart':return pressureTrend(+data.span===3650?3650:365,data.month)
      case 'bp':return formFor('bp',{},true)
      case 'copy':{
        const p=data.day && planFor(data.day)
        return formFor('bp',{date:data.day,slot:data.slot,time:p?.[data.slot],arm:p?.arm})
      }
      case 'rest':
        if(!timer()) {
          ctx.d.health.timer={kind:'rest',end:Date.now()+300000}
          await ctx.save()
          ctx.render()
        }
        return formFor('bp',{},true)
      case 'stop':
        delete ctx.d.health.timer
        return closeAndSave(t('Temporizador detenido','Timer stopped'))
      case 'finish':{
        const p=plans().find(x=>x.id===data.id)
        if(!p||p.start>today()||endOf(p)<today())return
        p.closed=today()
        delete ctx.d.health.timer
        return closeAndSave(t('Seguimiento finalizado','Tracking finished'))
      }
      case 'edit':{
        const r=localId(data.id)
        if(r)return formFor(r.type,r)
        break
      }
      case 'remove':{
        const r=localId(data.id)
        if(!r)return
        ctx.d.obs.splice(ctx.d.obs.indexOf(r),1)
        if(ctx.d.health.timer?.rowId===r.id)delete ctx.d.health.timer
        return closeAndSave(t('Registro eliminado','Record removed'))
      }
    }
  }
  return {view,home,action,submit,tick,summary,bp}

}
