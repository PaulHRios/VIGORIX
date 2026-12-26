// VIGORIX Pulso · exercise planning and session recording, without server or side effects on read.
// Split patterns adapted from VIGORIX src/utils/workoutGenerator.js. All loads are
// external load for both hands combined, per repetition (per side when noted).
import { moves, areas, gear, groups } from './training-data.js'

const byId = new Map(moves.map(m => [m.id, m]))
const muscles = {
  full: ['quads','back','chest','glutes','core','shoulders','hams','calves'],
  upper: ['chest','back','shoulders','biceps','triceps'],
  lower: ['quads','glutes','hams','calves','core'],
  push: ['chest','shoulders','triceps'],
  pull: ['back','biceps']
}
const splits = {
  2: ['upper','lower'], 3: ['push','pull','lower'],
  4: ['upper','lower','upper','lower'], 5: ['push','pull','lower','upper','lower']
}
const goals = {
  general: ['Condición general','General fitness'], strength: ['Fuerza','Strength'],
  hypertrophy: ['Ganar músculo','Muscle gain'], endurance: ['Resistencia','Endurance']
}
const levels = { beginner: ['Inicial','Beginner'], balanced: ['Intermedio','Intermediate'], advanced: ['Avanzado','Advanced'] }
const cap = { beginner:1, balanced:2, advanced:3 }
const times = [10, 15, 20, 30, 45, 60]
const arr = a => Array.isArray(a) ? a : []
const is = (o, k) => Object.hasOwn(o, k)
const validUnit = unit => unit === 'lb' ? 'lb' : 'kg'
const nround = n => Math.round(n * 100) / 100
const pound = 0.45359237
const asKg = log => Number(log.weight) * (log.unit === 'lb' ? pound : 1)
const withUnit = (log, unit) => nround(asKg(log) / (unit === 'lb' ? pound : 1))
const recentFirst = (a,b) => String(b.logged_at || b.date).localeCompare(String(a.logged_at || a.date))
const clock = ms => [Math.floor(ms / 60000), Math.floor((ms % 60000) / 1000)].map(x => String(x).padStart(2,'0')).join(':')
const conf = (p, request, late = false) => ({
  level: p.mobility === 'mild' ? 'beginner' : (is(cap,p.level) ? p.level : 'beginner'),
  equipment: arr(p.equipment).filter(k=>is(gear,k)),
  avoid: arr(p.avoidAreas),
  minutes: late ? 10 : (times.includes(+request.minutes) ? +request.minutes : 30),
  days: [2,3,4,5].includes(+request.days) ? +request.days : 1,
  muscle: is(groups,request.muscle) ? request.muscle : 'full',
  goal: is(goals,request.goal) ? request.goal : (is(goals,p.goal) ? p.goal : ['gain','recomp'].includes(p.goal) ? 'hypertrophy' : 'general'),
  easy: late || p.mobility === 'mild'
})

export function blocked(p) {
  if (p.pregnancy || (p.age != null && p.age !== '' && p.age < 18) || p.mobility === 'severe') return 'personal'
  if (arr(p.avoidAreas).some(k=>!is(areas,k))) return 'areas'
  return ''
}
const compatible = (m, c) => !!m && m.level <= (c.easy ? 1 : cap[c.level]) &&
  m.needs.every(g=>c.equipment.includes(g)) && m.avoid.every(a=>!c.avoid.includes(a))

function prescribe(m, c) {
  const easy = c.easy || c.level === 'beginner'
  const [low, high, rest] = c.easy ? [6,8,75] : easy ? [8,10,75] :
    c.goal === 'strength' && m.weighted ? [5,8,120] :
    c.goal === 'endurance' ? [10,15,60] : c.goal === 'hypertrophy' ? [8,12,90] : [8,12,75]
  const sets = c.minutes <= 10 ? 1 : c.minutes <= 20 || easy ? 2 : 3
  return { id:m.id, sets, low, high, rest }
}

// Use a bounded time budget including preparation and transitions. Never fill
// a sparse list with duplicates, equipment the user lacks, or restricted moves.
export function plan(p = {}, request = {}, late = false) {
  const c = conf(p,request,late)
  if (blocked(p)) return []
  const pool = moves.filter(m=>compatible(m,c))
  const split = c.days === 1 ? [c.muscle] : splits[c.days]
  const used = new Set()
  return split.map((group, day) => {
    const target = muscles[group] || [group]
    const candidates = target.flatMap(muscle=>pool.filter(m=>m.group===muscle))
    const items = [], seen = new Set(), patterns = new Set()
    let budget = c.minutes*60 - (c.minutes <= 15 ? 180 : 360)
    const limit = Math.min(6, Math.ceil(c.minutes/7)+1)
    while (items.length < limit) {
      const rank = m => (seen.has(m.group) ? 20 : 0) + (patterns.has(m.pattern) ? 15 : 0)
        + target.indexOf(m.group) + (used.has(m.id) ? 4 : 0) - (m.needs.length ? 3 : 0)
        - (m.weighted && c.goal === 'strength' ? 1 : 0) - m.level * 0.25
      const ordered = candidates.filter(m=>!items.some(x=>x.id===m.id)).sort((a,b)=>rank(a)-rank(b))
      let added = false
      for (const m of ordered) {
        const x = prescribe(m,c)
        const available = Math.floor(budget / (x.high*(m.side ? 6 : 3) + x.rest))
        if (available < 1) continue
        x.sets = Math.min(x.sets,available)
        budget -= x.sets * (x.high*(m.side ? 6 : 3) + x.rest)
        items.push(x)
        used.add(m.id)
        seen.add(m.group)
        patterns.add(m.pattern)
        added = true
        break
      }
      if (!added) break
    }
    return {group,items,day,days:c.days,minutes:c.minutes,goal:c.goal,easy:c.easy}
  })
}

export function substitutions(p, routine, index) {
  const current = byId.get(routine.items[index]?.id)
  if (!current || blocked(p)) return []
  const c = conf(p,routine,routine.easy)
  return moves.filter(m=>m.group===current.group && compatible(m,c) && !routine.items.some(x=>x.id===m.id))
    .sort((a,b)=>Number(b.pattern===current.pattern)-Number(a.pattern===current.pattern))
}

export function restLeft(s, now = Date.now()) {
  return s?.until ? Math.max(0, s.until - (s.paused ?? now)) : 0
}

export function progressFor(logs, item, unit, excludeSession) {
  const list = logs.filter(r=>r.exercise_id===item.id && (!excludeSession || r.sessionId!==excludeSession)
    && Number.isFinite(r.reps) && r.reps>0 && Number.isFinite(r.weight) && r.weight>=0 && ['kg','lb'].includes(r.unit))
    .sort(recentFirst)
  const prior = list[0]
  if (!prior) return null
  const session = prior.sessionId ? list.filter(r=>r.sessionId===prior.sessionId) : [prior]
  const easyTop = session.length>=item.sets && session.every(r=>r.reps>=item.high &&
    r.rpe>=1 && r.rpe<=7 && Math.abs(asKg(r)-asKg(prior))<0.05)
  const hard = session.some(r=>r.rpe>=9 || r.reps<item.low)
  return { date:prior.date, load:withUnit(prior,unit), reps:prior.reps,
    mode:hard ? 'ease' : easyTop ? 'ready' : 'repeat' }
}

const total = routine => routine.items.reduce((s,i)=>s+i.sets,0)
const finished = s => s.index>=s.routine.items.length
const clone = r => ({...r,items:r.items.map(m=>({...m}))})
const validItem = x => x && byId.has(x.id) && Number.isInteger(x.sets) && x.sets>=1 && x.sets<=3
  && x.low>=1 && x.high<=20 && x.high>=x.low && Number.isFinite(x.rest) && x.rest>=15 && x.rest<=300
const validRoutine = r => r && is(groups,r.group) && Array.isArray(r.items) && r.items.length>0 && r.items.length<=12 && r.items.every(validItem)
const compatibleRoutine = (p,r) => !blocked(p) && validRoutine(r)
  && r.items.every(x=>compatible(byId.get(x.id),conf(p,r,r.easy)))
const completed = s => s.routine.items.slice(0,s.index).reduce((n,x)=>n+x.sets,0)+s.setIndex
const validLog = (reps, weight, rpe) => Number.isInteger(reps) && reps>0 && reps<=999 &&
  Number.isFinite(weight) && weight>=0 && weight<=2000 && (rpe==null || (Number.isInteger(rpe) && rpe>=1 && rpe<=10))

export function create(ctx) {
  const {t,e,btn,icon,row} = ctx
  const p = () => ctx.d.profile
  const db = () => ctx.d.training
  const active = () => db().active
  const logs = () => arr(db().logs)
  const unit = () => validUnit(db().unit || p().unit)
  const txt = a => a ? t(...a) : '—'
  const nameOf = m => txt(m?.name)
  const groupOf = g => txt(groups[g])
  const gearOf = m => m.needs.map(k=>txt(gear[k])).join(' + ') || t('Sin equipo','Bodyweight')
  const cfg = () => conf(p(),db().request||{},ctx.d.late)
  const date = key => /^\d{4}-\d\d-\d\d$/.test(key) ? e(ctx.date(key)) : '—'
  const fmtWeight = (w,u) => ctx.num(Number(w),2)+' '+validUnit(u)
  const keyBtn = (text,key,data='',cls='link') => `<button type="button" data-a="t.${key}" class="${cls}" ${data}>${e(text)}</button>`
  const option = (value,label,selected) => `<option value="${e(value)}"${String(value)===String(selected)?' selected':''}>${e(label)}</option>`
  const select = (label,name,choices,value) => `<label>${label}<select name="${name}">${Object.entries(choices).map(([k,v])=>option(k,Array.isArray(v)?txt(v):v,value)).join('')}</select></label>`
  const doneBtn = text => `<button type="submit" class="btn">${e(text)}</button>`
  const note = text => `<div class="small muted">${text}</div>`
  const expand = (title,content) => `<details><summary>${e(title)}</summary>${content}</details>`
  const mark = (title,sub) => `<div><strong>${e(title)}</strong>${note(sub)}</div>`
  const repsLabel = (item,m) => `${item.low}–${item.high} ${m.side?t('por lado','per side'):'reps'}`
  const series = (n) => `${n} ${n===1?t('serie','set'):t('series','sets')}`
  const favoriteKey = r => r.group+'|'+r.items.map(x=>[x.id,x.sets,x.low,x.high,x.rest].join(':')).join('|')
  const favorites = () => arr(db().favorites).filter(validRoutine)
  const history = () => arr(db().history)
  const logged = s => logs().filter(l=>l.sessionId===s.id)
  const allDays = () => {
    const days = plan(p(),db().request||{},ctx.d.late)
    if (db().profileKey === contextKey()) {
      for (let i=0;i<days.length;i++) {
        const edit = db().edits?.[i]
        if (compatibleRoutine(p(),edit) && edit.day===i) days[i]=clone(edit)
      }
    }
    return days
  }
  const contextKey = () => JSON.stringify(cfg())
  const selected = () => {
    const days = allDays()
    return days[db().day] || days[0]
  }

  function guard() {
    if (!blocked(p())) return ''
    return `<div class="warn stack">${blocked(p())==='areas' ?
      t('Hay una zona de exclusión sin reconocer. Revisa el perfil antes de crear una rutina.','One exclusion is unknown. Check your profile before creating a workout.') :
      t('Elige tu actividad con un profesional que conozca tu situación. Puedes llevar el registro de lo que ya hiciste.','Choose activities with a professional familiar with your situation. You can log what you already did.')}
      ${btn(t('Revisar perfil','Review profile'),'go.settings','alt')}</div>`
  }
  function guidance() {
    return `<div class="notice small">${t('Calienta con movimientos suaves. Si hay dolor o mareo, detente. No entrenes con una lesión sin orientación.','Warm up with gentle movement. Stop for pain or dizziness. Get guidance before training with an injury.')}</div>`
  }
  function heading() {
    const c = cfg(), equipment = c.equipment.map(k=>txt(gear[k])).join(', ')
    return `<div class="section"><h2>${t('Entrenamiento','Training')}</h2>${keyBtn(t('Ajustar','Adjust'),'config')}</div>
      ${note(`${txt(levels[c.level])} · ${equipment||t('Sin equipo','Bodyweight')}${c.avoid.length?' · '+t('Evitar','Avoid')+' '+c.avoid.map(k=>txt(areas[k])).join(', '):''}`)}`
  }
  function configuration() {
    const c = cfg(), req = db().request||{}
    const boxes = (name,options,values)=>`<div class="duo">${Object.entries(options).map(([k,v])=>`<label class="check"><input type="checkbox" name="${name}" value="${k}"${values.includes(k)?' checked':''}>${txt(v)}</label>`).join('')}</div>`
    return `<form class="stack" data-f="t.config">
      <div class="duo">${select(t('Tiempo','Duration'),'minutes',Object.fromEntries(times.map(n=>[n,n+' min'])),req.minutes||30)}
      ${select(t('Plan','Plan'),'days',{1:t('Una sesión','One session'),2:t('2 días','2 days'),3:t('3 días','3 days'),4:t('4 días','4 days'),5:t('5 días','5 days')},c.days)}</div>
      ${select(t('Zona para sesión individual','Single-session target'),'muscle',groups,c.muscle)}
      ${note(t('Los planes semanales alternan zonas automáticamente. Elige tus días de descanso.','Weekly plans alternate areas automatically. Choose your rest days.'))}
      ${select(t('Enfoque de entrenamiento','Training focus'),'goal',goals,c.goal)}
      ${select(t('Nivel del perfil','Profile level'),'level',levels,p().level||'beginner')}
      <strong>${t('Equipo disponible','Available equipment')}</strong>
      ${note(t('Deja todo vacío para usar solo tu cuerpo.','Leave all empty for bodyweight only.'))}
      ${boxes('equipment',gear,c.equipment)}
      <strong>${t('Zonas que quieres evitar','Areas to avoid')}</strong>
      ${boxes('avoid',areas,c.avoid)}
      ${note(t('Equipo, nivel y zonas se guardan en tu perfil. Los filtros no garantizan que un movimiento sea apto para una lesión.','Equipment, level and areas update your profile. Filters cannot guarantee a safe movement for an injury.'))}
      ${ctx.d.late?note(t('Turno largo activo. Hoy se usan 10 min.','Long shift on. Today uses 10 minutes.')):''}
      ${doneBtn(t('Crear plan','Build plan'))}</form>`
  }
  function weekly(days,r) {
    if (days.length<2) return ''
    return `<div class="stack"><div class="chips">${days.map((day,i)=>keyBtn(
      t('Día ','Day ')+(i+1)+' · '+groupOf(day.group), 'day', `data-index="${i}" aria-pressed="${i===r.day}"`, 'chip'+(i===r.day?' on':'')
    )).join('')}</div>${note(t('Sigue el orden a tu ritmo. No necesitas entrenar en días consecutivos.','Follow the order at your pace. Days do not need to be consecutive.'))}</div>`
  }
  function preview(r) {
    const days = allDays()
    if (!r) return guard()
    const isFav = favorites().some(f=>favoriteKey(f)===favoriteKey(r))
    if (!r.items.length) return weekly(days,r)+`<div class="card stack">${t('No encontré ejercicios compatibles para esta zona. Prueba otra zona o revisa tu equipo.','No compatible exercises for this area. Try another area or review equipment.')}${btn(t('Ajustar plan','Adjust plan'),'t.config','alt')}</div>`
    return `${weekly(days,r)}
      <div class="hero stack">
        <div class="kicker">${r.easy?t('Sesión ligera','Light session'):txt(goals[r.goal])} · ${r.minutes} min</div>
        <div class="big">${groupOf(r.group)}</div>
        <div>${r.items.length} ${t('ejercicios','exercises')} · ${series(total(r))} · ${t('tiempo estimado','estimated time')}</div>
        ${btn(t('Comenzar sesión','Start session'),'t.begin')}
      </div>
      <div class="card stack">
        <div class="between"><h3>${t('Tu rutina','Your workout')}</h3>${keyBtn(isFav?t('Quitar de favoritos','Unfavorite'):t('Guardar','Save'),'favorite')}</div>
        ${r.items.map((x,i)=>{
          const m=byId.get(x.id)
          return `<div class="stack"><div class="between">${mark(nameOf(m),`${x.sets} × ${repsLabel(x,m)} · ${x.rest} s`)}${keyBtn(t('Cambiar','Swap'),'swap',`data-index="${i}"`)}</div>
            ${expand(gearOf(m),`<p>${txt(m.cue)}</p>`)}</div>`
        }).join('')}
        ${guidance()}
      </div>`
  }
  function substitutes(r,i) {
    const opts=substitutions(p(),r,i)
    if (!opts.length) return `<p>${t('Sin sustitutos compatibles. Puedes omitir este ejercicio en la sesión o cambiar de zona.','No compatible swaps. Skip this exercise during the session or choose another area.')}</p>`
    return `<div class="stack">${opts.map(m=>`<div class="stack">${mark(nameOf(m),gearOf(m)+' · '+txt(m.cue))}
      ${keyBtn(t('Elegir','Choose'),'choose',`data-index="${i}" data-id="${m.id}"`,'btn alt')}</div>`).join('')}</div>`
  }
  function logRows(rows,canRemove=false) {
    return rows.map(l=>{
      const name = nameOf(byId.get(l.exercise_id)) === '—' ? String(l.exercise_name||t('Ejercicio','Exercise')) : nameOf(byId.get(l.exercise_id))
      const subtitle = [date(l.date), l.weight>0 ? fmtWeight(l.weight,l.unit) : '', Number(l.reps)+' reps',
        l.rpe ? 'RPE '+Number(l.rpe):''].filter(Boolean).join(' · ')
      return `<div class="between">${mark(name,subtitle)}
        ${canRemove?keyBtn(t('Quitar','Remove'),'remove',`data-id="${e(l.id)}"`):''}</div>`
    }).join('')
  }
  function legacyItems(input) {
    const r = input?.routine || {}
    const raw = [...arr(r.items),...arr(r.exercises),...arr(r.days).flatMap(d=>arr(d.routine?.exercises || d.exercises))]
    return raw.filter(x=>x && typeof x==='object').map(x=>{
      const ex = x.exercise || x
      const id = ex.variant || ex.exercise_id || ex.id
      const name = ex.name?.[p().lang] || ex.name || ex.exercise_name || ex.name_es || ex.name_en || id
      return {id, name:typeof name==='string'?name:'—'}
    })
  }
  function legacyRoutine(input) {
    const items = legacyItems(input)
    if (!items.length || items.length>6 || input?.routine?.days?.length || items.some(x=>!byId.has(x.id))) return null
    const c = cfg()
    const r = {group:'full',day:0,days:1,goal:c.goal,easy:c.easy,minutes:c.minutes,items:items.map(x=>prescribe(byId.get(x.id),c))}
    return compatibleRoutine(p(),r) ? r : null
  }
  function extras() {
    const count = logs().filter(l=>l.date===ctx.today()).length
    return `<div class="card stack">
      <div class="section"><h3>${t('Bitácora','Training log')}</h3><span class="pill">${t('Hoy','Today')} · ${series(count)}</span></div>
      ${btn(t('Registrar una serie','Log a set'),'t.manual','alt')}
      ${row('chart',t('Historial','History'),series(logs().length)+' · '+history().length+' '+t('sesiones','sessions'),'t.history')}
      ${row('list',t('Favoritos','Favorites'),favorites().length+' '+t('rutinas','workouts')+' · '+arr(db().legacy).length+' '+t('importadas','imported'),'t.library')}
    </div>`
  }
  function library() {
    const fav = favorites(), imported = arr(db().legacy)
    return `<div class="stack">
      ${fav.length+imported.length===0 ? note(t('Guarda una rutina para repetirla aquí.','Save a workout to repeat it here.')):''}
      ${fav.map((r,i)=>`<div class="stack">${mark(groupOf(r.group),r.items.map(x=>nameOf(byId.get(x.id))).join(' · '))}
        ${compatibleRoutine(p(),r)?keyBtn(t('Cargar','Load'),'load',`data-index="${i}"`,'btn alt'):note(t('Ya no coincide con tu perfil.','No longer matches your profile.'))}
        ${keyBtn(t('Quitar de favoritos','Unfavorite'),'unfav',`data-index="${i}"`)}</div>`).join('')}
      ${imported.length?`<h3>${t('Importadas','Imported')}</h3>`:''}
      ${imported.map((r,i)=>expand(r.name||t('Rutina','Workout'),`<div class="stack"><p>${e(legacyItems(r).map(x=>x.name).join(' · '))}</p>
        ${legacyRoutine(r)?keyBtn(t('Adaptar a mi perfil','Adapt to my profile'),'legacy',`data-index="${i}"`,'btn alt'):
        note(t('Solo consulta. No se pudo verificar toda la plantilla.','Read only. The full template could not be verified.'))}</div>`)).join('')}
    </div>`
  }
  function historySheet(limit=30) {
    const rows = logs().slice().sort(recentFirst)
    if (!rows.length && !history().length) return note(t('Aquí verás las series que registres.','Your logged sets will appear here.'))
    return `<div class="stack">
      ${history().slice(0,limit).map(h=>expand(`${date(h.date)} · ${groupOf(h.group)} · ${series(logged(h).length)}`,`<div class="stack">${logRows(logged(h))}</div>`)).join('')}
      <h3>${t('Series registradas','Logged sets')}</h3>
      ${logRows(rows.slice(0,limit),true)}
      ${Math.max(rows.length,history().length)>limit ? keyBtn(t('Ver más','Show more'),'history',`data-limit="${limit+30}"`,'btn alt'):''}
    </div>`
  }
  const rpeField = () => select(t('Esfuerzo percibido · RPE','Perceived effort · RPE'),'rpe',
    Object.fromEntries(Array.from({length:11},(_,n)=>[n||'', n ? n + (n===1?t(' · mínimo',' · minimal'):n===5?t(' · moderado',' · moderate'):n===8?t(' · alto',' · hard'):n===10?t(' · máximo',' · maximal'):'') : t('Opcional','Optional')])), '')
  function fields(weighted,load='',initial='',side=false) {
    return `${weighted?`<div class="duo"><label>${t('Carga total','Total load')}<input name="weight" type="number" inputmode="decimal" required min="0" max="2000" step="any" placeholder="0" value="${load}"></label>
        ${select(t('Unidad','Unit'),'unit',{kg:'kg',lb:'lb'},unit())}</div>
        ${note(t('Suma las pesas que mueves a la vez. Usa 0 sin carga externa.','Combine all weights moved together. Use 0 for no external load.'))}`:''}
      <div class="duo"><label>${side?t('Reps por lado','Reps per side'):t('Repeticiones','Reps')}<input name="reps" type="number" inputmode="numeric" min="1" max="999" step="1" required value="${initial}"></label>${rpeField()}</div>`
  }
  function manual() {
    const choices = [...moves].sort((a,b)=>nameOf(a).localeCompare(nameOf(b)))
    return `<form class="stack" data-f="t.manual">
      ${note(t('Solo para actividad realizada. Una serie por registro.','For past activity only. One set per entry.'))}
      <label>${t('Fecha','Date')}<input type="date" name="date" value="${ctx.today()}" max="${ctx.today()}" required></label>
      <label>${t('Ejercicio','Exercise')}<select name="exercise" required><option value="">${t('Elegir','Choose')}</option>
        ${choices.map(m=>option(m.id,nameOf(m)+(m.side?t(' · por lado',' · per side'):''))).join('')}
        <option value="other">${t('Otro ejercicio','Other exercise')}</option></select></label>
      ${fields(true,0)}
      ${doneBtn(t('Guardar serie','Save set'))}</form>`
  }
  function suggestion(s,item,m) {
    const v = progressFor(logs(),item,unit(),s.id)
    if (!v) return note(t('Primera referencia. Prioriza una técnica cómoda y evita el esfuerzo máximo.','First baseline. Use comfortable form and avoid maximal effort.'))
    const prev = (v.load ? fmtWeight(v.load,unit())+' × ' : '')+v.reps+' reps'
    const cue = v.mode==='ease' ? t('Valora reducir el esfuerzo o descansar.','Consider going easier or resting.') :
      v.mode==='ready' && !s.routine.easy && !ctx.d.late ?
        (m.weighted?t('Completaste el rango sin esfuerzo alto. Si mantienes la técnica, considera el menor incremento disponible.','You met the range without high effort. If form holds, consider the smallest available increase.'):
        t('Alcanzaste el rango. Repite con una bajada más controlada.','You met the range. Repeat with a more controlled lowering phase.')) :
      t('Busca repetir con buena técnica, sin forzar.','Aim to repeat with good form, without straining.')
    return `<div class="notice small"><strong>${t('Anterior','Previous')} · ${prev}</strong><br>${cue}</div>`
  }
  function timerText(s) {
    if (s.paused!=null) return t('En pausa','Paused')
    const left = restLeft(s)
    return left>0 ? t('Descanso ','Rest ')+clock(Math.ceil(left/1000)*1000) :
      s.until ? t('Descanso terminado','Rest complete') : clock(Math.max(0,Date.now()-s.started-s.inactive))
  }
  function session(s) {
    const r = s.routine
    const exit = btn(t('Terminar sesión','End session'),'t.finish','alt')
    const undo = s.undo ? keyBtn(t('Deshacer último paso','Undo last step'),'undo') : ''
    if (!validRoutine(r) || !compatibleRoutine(p(),r)) {
      return `<div class="stack">${guard()||`<div class="warn">${t('La sesión ya no coincide con tu perfil. Termina y crea otra.','This session no longer matches your profile. End it and build another.')}</div>`}${exit}</div>`
    }
    if (finished(s)) return `<div class="hero stack"><div class="kicker">${groupOf(r.group)}</div>
      <div class="big">${t('Sesión completada','Session complete')}</div>
      <div>${series(logged(s).length)} · ${s.skipped} ${t('omitidas','skipped')}</div>
      ${btn(t('Finalizar y guardar','Finish and save'),'t.commit')}</div>${undo}`
    const item = r.items[s.index]
    const m = byId.get(item.id)
    const last = logged(s).filter(l=>l.exercise_id===item.id).at(-1)
    const paused = s.paused != null
    return `<div class="hero stack">
      <div class="between"><span class="kicker">${t('Ejercicio','Exercise')} ${s.index+1} / ${r.items.length}</span><strong id="t-time" role="timer">${timerText(s)}</strong></div>
      <div class="big">${nameOf(m)}</div>
      <div>${t('Serie','Set')} ${s.setIndex+1}/${item.sets} · ${repsLabel(item,m)}</div>
      <progress aria-label="${t('Avance','Progress')}" value="${completed(s)}" max="${total(r)}"></progress>
      ${paused ? btn(t('Reanudar','Resume'),'t.resume') : ''}
    </div>
    ${paused ? note(t('Se conserva el descanso pendiente.','Your remaining rest is on hold.')) :
      `${s.until?`<div class="duo">${btn(t('Descansar +30 s','Rest +30 s'),'t.extend','alt')}${btn(t('Listo','Ready'),'t.ready','alt')}</div>`:''}
      <div class="card stack">
        <div class="between"><span class="pill">${gearOf(m)}</span>${s.setIndex===0?keyBtn(t('Cambiar','Swap'),'swap',`data-index="${s.index}"`):''}</div>
        <div>${txt(m.cue)}</div>
        <form class="stack" data-f="t.set">
          <input type="hidden" name="token" value="${e(s.id)}-${s.index}-${s.setIndex}">
          ${fields(m.weighted,last ? withUnit(last,unit()):'',last?.reps??'',m.side)}
          ${doneBtn(t('Registrar serie','Log set'))}
        </form>
        ${suggestion(s,item,m)}
        <div class="between">${keyBtn(t('Pausar','Pause'),'pause')}${keyBtn(t('Omitir ejercicio','Skip exercise'),'skip')}</div>
      </div>`}
    ${undo}
    ${expand(t('Ver sesión','Session details'),`<div class="stack">${r.items.map(x=>mark(nameOf(byId.get(x.id)),series(x.sets))).join('')}${logRows(logged(s))}</div>`)}
    ${guidance()}
    ${exit}`
  }
  function view() {
    if (active()) return `<div class="stack">${session(active())}</div>`
    return `<div class="stack">${heading()}${preview(selected())}${extras()}</div>`
  }
  function home() {
    const s = active()
    const r = s?.routine || selected()
    const label = !r || blocked(p()) ? t('Registrar actividad','Log activity') :
      s ? t('Volver a la sesión','Return to workout') : groupOf(r.group)
    const subtitle = s ? `${series(logged(s).length)} · ${s.paused!=null?t('Pausada','Paused'):t('En curso','In progress')}` :
      r?.items?.length && !blocked(p()) ? r.minutes+' min · '+series(total(r)) : t('Entrenamiento','Training')
    return row('gym',label,subtitle,'t.start')
  }
  function tick() {
    const el = document.getElementById('t-time')
    if (el && active()) el.textContent = timerText(active())
  }
  function summary(from,to) {
    const rows = logs().filter(l=>l.date>=from && l.date<=to)
    if (!rows.length) return t('Fuerza sin series registradas.','Strength training with no logged sets.')
    const days = new Set(rows.map(l=>l.date)).size
    const rpes = rows.map(l=>l.rpe).filter(n=>Number.isFinite(n) && n>=1 && n<=10)
    const mean = rpes.length ? ctx.num(rpes.reduce((v,a)=>v+a,0)/rpes.length,1) : '—'
    const known = new Map()
    for (const l of rows) {
      if (!byId.has(l.exercise_id)) continue
      const current = known.get(l.exercise_id)||[]
      current.push(l)
      known.set(l.exercise_id,current)
    }
    const details = [...known.entries()].sort((a,b)=>b[1].length-a[1].length).slice(0,6).map(([id,list])=>{
      const last = list.sort(recentFirst)[0]
      const load = last.weight>0 ? fmtWeight(last.weight,last.unit)+' × ' : ''
      return `${nameOf(byId.get(id))} · ${series(list.length)} · ${t('última','last')} ${load}${Number(last.reps)} reps${byId.get(id).side?t(' por lado',' per side'):''}`
    })
    return [`${t('Fuerza','Strength')} · ${days} ${t('días con registro','logged days')} · ${series(rows.length)} · ${t('RPE medio','Mean RPE')} ${mean} (${rpes.length}/${rows.length}).`,...details].join('\n')
  }
  async function persist(top=false,feedback='') {
    await ctx.save()
    ctx.close()
    ctx.render(top)
    if (feedback) ctx.toast(feedback)
  }
  function beforeStep(s,id) {
    s.undo = {index:s.index,setIndex:s.setIndex,skipped:s.skipped,id,until:s.until}
  }
  async function submit(key,values,form) {
    const data = db(), s = active()
    if (key==='config' && !s) {
      const selectedValues = name => [...form.querySelectorAll('input[name="'+name+'"]:checked')].map(el=>el.value)
      const equip=selectedValues('equipment').filter(k=>is(gear,k))
      p().equipment = equip.length?equip:['none']
      p().avoidAreas = selectedValues('avoid').filter(k=>is(areas,k))
      p().level = is(cap,values.level) ? values.level : 'beginner'
      const {minutes,days,muscle,goal} = conf(p(),values)
      data.request = {minutes,days,muscle,goal}
      data.day = 0
      data.edits = {}
      return persist(true)
    }
    const manual = key==='manual'
    if (manual ? !!s : key!=='set' || !s || s.paused!=null || finished(s) || !compatibleRoutine(p(),s.routine)
      || values.token!==s.id+'-'+s.index+'-'+s.setIndex) return
    const now = Date.now()
    const item = s?.routine.items[s.index]
    const m = byId.get(manual?values.exercise:item.id)
    if (!m && !(manual && values.exercise==='other')) return
    const day = manual ? values.date : ctx.today()
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || day>ctx.today() || !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0,10)!==day) return ctx.toast(t('Revisa la fecha.','Check the date.'))
    const reps=Number(values.reps), weighted=manual || m.weighted
    const weight=weighted ? Number(values.weight) : 0
    const rpe=(values.rpe || '').trim() ? Number(values.rpe) : null
    if (!validLog(reps,weight,rpe) || (weighted && (values.weight==='' || !['kg','lb'].includes(values.unit)))) {
      return ctx.toast(t('Revisa carga, repeticiones y esfuerzo.','Check load, reps and effort.'))
    }
    const log = {
      id:ctx.id(), date:day, exercise_id:m?.id || 'other',
      exercise_name:m ? nameOf(m):t('Otro ejercicio','Other exercise'),
      weight, unit:weighted ? values.unit:unit(), reps, rpe,
      logged_at:new Date(now).toISOString(), source:manual?'manual':'session'
    }
    if (weighted) data.unit = values.unit
    if (s) {
      log.sessionId = s.id
      log.set_index = s.setIndex+1
      beforeStep(s,log.id)
      s.setIndex++
      if (s.setIndex>=item.sets) { s.index++; s.setIndex=0 }
      s.until = finished(s) ? 0 : now + item.rest*1000
    }
    data.logs = [...logs(), log]
    return persist(!!s,t('Serie guardada','Set saved'))
  }
  async function action(key,el) {
    const attrs = el?.dataset || {}, i = Number(attrs.index)
    const data = db(), s = data.active
    const r = s?.routine || selected()
    const now = Date.now()
    if (key==='start') return ctx.go('training')
    if (key==='finish' && s) {
      return ctx.sheet(t('¿Terminar aquí?','End here?'),`<div class="stack">
        ${t('Se conservarán únicamente las series registradas.','Only logged sets will be kept.')}
        ${btn(t('Terminar sesión','End session'),'t.commit')}
        ${btn(t('Volver','Go back'),'close','alt')}</div>`)
    }
    if (key==='commit' && s) {
      if (logged(s).length) {
        const elapsed = Math.max(0,(s.paused??now)-s.started-s.inactive)
        data.history=[{id:s.id,date:s.date,group:r?.group,started:s.started,ended:now,elapsed,skipped:s.skipped,
          routine:r,complete:validRoutine(r) && finished(s) && !s.skipped},...history()]
      }
      if (validRoutine(r) && finished(s) && logged(s).length) data.day = (r.day+1)%r.days
      data.active = null
      return persist(true,t('Sesión cerrada','Session closed'))
    }
    if (key==='swap' || key==='choose') {
      if (!compatibleRoutine(p(),r) || !r.items[i] || (s && (s.paused!=null || i!==s.index || s.setIndex>0))) return
      if (key==='swap') return ctx.sheet(t('Sustituir por','Swap for'),substitutes(r,i))
      const m = substitutions(p(),r,i).find(o=>o.id===attrs.id)
      if (!m) return
      const next = clone(r)
      next.items[i]={...prescribe(m,conf(p(),r,r.easy)),sets:r.items[i].sets}
      if (s) s.routine=next
      else {
        if (data.profileKey!==contextKey()) data.edits={}
        data.profileKey=contextKey()
        data.edits={...data.edits,[r.day]:next}
      }
      return persist(false)
    }
    if (s) {
      if (!compatibleRoutine(p(),r)) return
      if (key==='undo' && s.undo) {
        const {id,...previous} = s.undo
        if (id) data.logs=logs().filter(l=>l.id!==id || l.sessionId!==s.id)
        Object.assign(s,previous,{undo:null})
      } else if (key==='resume' && s.paused!=null) {
        const elapsed=Math.max(0,now-s.paused)
        s.inactive+=elapsed
        if (s.until) s.until+=elapsed
        s.paused=null
      } else if (s.paused!=null || finished(s)) return
      else if (key==='pause') s.paused=now
      else if (key==='extend' && s.until) s.until=Math.max(now,s.until)+30000
      else if (key==='ready') s.until=0
      else if (key==='skip') {
        beforeStep(s,null)
        s.skipped+=r.items[s.index].sets-s.setIndex
        s.index++
        s.setIndex=0
        s.until=0
      } else return
      return persist(true)
    }
    if (key==='config') return ctx.sheet(t('Ajustar entrenamiento','Adjust workout'),configuration())
    if (key==='manual') return ctx.sheet(t('Registrar una serie','Log a set'),manual())
    if (key==='library') return ctx.sheet(t('Favoritos','Favorites'),library())
    if (key==='history') return ctx.sheet(t('Historial','History'),historySheet(Number(attrs.limit)||30))
    if (key==='remove') {
      const match = logs().find(l=>l.id===attrs.id)
      if (!match) return
      return ctx.sheet(t('¿Quitar esta serie?','Remove this set?'),`<div class="stack">${logRows([match])}${keyBtn(t('Quitar','Remove'),'delete',`data-id="${e(match.id)}"`,'btn danger')}${btn(t('Cancelar','Cancel'),'t.history','alt')}</div>`)
    }
    if (key==='delete') {
      const pos = logs().findIndex(l=>l.id===attrs.id)
      if (pos<0) return
      data.logs=logs().filter((_,i)=>i!==pos)
      data.history=history().filter(h=>logged(h).length)
      await persist(false)
      return ctx.sheet(t('Historial','History'),historySheet())
    }
    if (key==='day' && allDays()[i]) {
      data.day=i
      return persist()
    }
    if (key==='load' || key==='legacy') {
      const fav = key==='load'?favorites()[i]:legacyRoutine(arr(data.legacy)[i])
      if (!compatibleRoutine(p(),fav)) return
      const single = {...clone(fav),day:0,days:1}
      data.request={minutes:single.minutes,days:1,muscle:single.group,goal:single.goal}
      data.day=0
      data.edits={0:single}
      data.profileKey=contextKey()
      return persist(true)
    }
    if (key==='unfav') {
      data.favorites=favorites().filter((_,pos)=>pos!==i)
      await persist()
      return ctx.sheet(t('Favoritos','Favorites'),library())
    }
    if (!compatibleRoutine(p(),r)) return
    if (key==='favorite') {
      const fav=favorites().filter(f=>favoriteKey(f)!==favoriteKey(r))
      const add=fav.length===favorites().length
      data.favorites=add?[clone(r),...fav]:fav
      return persist(false,add?t('Guardada en favoritos','Saved to favorites'):t('Quitada de favoritos','Removed from favorites'))
    }
    if (key==='begin') {
      data.active = {id:ctx.id(),date:ctx.today(),routine:clone(r),started:now,
        index:0,setIndex:0,skipped:0,paused:null,inactive:0,until:0,undo:null}
      return persist(true)
    }
  }
  return { view, action, submit, home, summary, tick }
}
