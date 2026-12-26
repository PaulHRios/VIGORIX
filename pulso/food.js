import {fitMenu} from './portions.js'
import {createCart} from './cart.js'
import {inRange,safetyCheck,targetNote} from './start.js'
import {foods,dishes,nutrients,edition,source} from './food-data.js'

// Meal selection and portion fitting are separate. Past intake never sets future servings.
const kinds = ['b','m','s','m']
const all = Object.values(dishes)
const ingredients = Object.values(foods)
const finite = n => Number.isFinite(n) && n >= 0
const validDate = key => /^\d{4}-\d{2}-\d{2}$/.test(key) && !isNaN(Date.parse(key)) && new Date(key).toISOString().slice(0,10)===key
const quarter = n => n>=0.25 && n<=10 && Number.isInteger(n*4)
const dishOf = id => Object.hasOwn(dishes,id) ? dishes[id] : null
const foodOf = id => Object.hasOwn(foods,id) ? foods[id] : null
const rowsAt = (f,date) => (f.logs||[]).filter(x=>x.date===date)
const partKeys = r => Object.keys(r.parts)
const product = (obj,factor) => Object.fromEntries(nutrients.map(k=>[k,finite(obj[k])?obj[k]*factor:null]))
export function total(rows) {
  return Object.fromEntries(nutrients.map(k=>[k,rows.length && rows.every(r=>finite(r[k])) ? rows.reduce((sum,r)=>sum+r[k],0) : null]))
}
export function nutrition(parts,qty=1) {
  return total(Object.entries(parts).map(([id,g])=>product(foodOf(id)?.per100||{},g*qty/100)))
}
const stats = Object.fromEntries(all.map(r=>[r.id,nutrition(r.parts)]))
const kcalByDish=Object.fromEntries(Object.entries(stats).map(([id,n])=>[id,n.kcal]))
const itemTotals = x => product(stats[x.id], x.qty)
const okSlot = (s,i,prefs) => !!s && quarter(s.qty) && dishOf(s.id)?.slot===kinds[i] && allowed(dishOf(s.id),prefs)
const planTotals = slots => total(slots.filter(Boolean).map(itemTotals))
// Count at most the preparation day plus two calendar days. This is a
// conservative planning window, not an assertion that storage was safe.
const inWindow=(batch,date)=>validDate(batch.date)&&date>=batch.date&&Date.parse(date)-Date.parse(batch.date)<3*86400000
const hash = s => [...s].reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619),2166136261)>>>0
const shortWeek = (shift,from) => Array.from({length:7},(_,i)=>shift(from,i))
const defaultTimes = long => long ? ['07:00','12:00','16:30','21:30'] : ['07:30','13:00','16:30','19:30']
const timeOf = (slot,i,long) => slot?.time||defaultTimes(long)[i]
const groups={dairy:['cheese','yogurt'],wheat:['pasta','bread','oats'],fish:['salmon','tuna'],nuts:['almond','peanut'],meat:['chicken','beef'],soy:['tofu'],eggs:['egg']}
const blocked = (id,p) => (p.avoid||[]).includes(id) || (p.groups||[]).some(key=>groups[key]?.includes(id)) ||
  // The printed table has no brand-specific allergen/added-sugar statements.
  (p.noAdded && foodOf(id)?.per100.added !== 0) ||
  ((p.avoid?.length||p.groups?.length) && foodOf(id)?.per100.added===null)
export function allowed(dish,p={}) {
  return !!dish && partKeys(dish).every(id=>foodOf(id) && !blocked(id,p))
}
function possible(i,p) {
  return all.filter(r=>r.slot===kinds[i] && allowed(r,p))
}
export function eligibility(d,today,shift) {
  const p=d.profile, f=d.food
  const weights=d.obs.filter(o=>o.type==='weight'&&!o.estimated && o.status!=='excluded' && o.status!=='review' &&
    validDate(o.date) && o.date<=today && o.value>0 && finite(o.value))
  const weight=weights.reverse().sort((a,b)=>b.date.localeCompare(a.date) || (b.time||'').localeCompare(a.time||'') || (b.sec||0)-(a.sec||0))[0]
  // CDC adult BMI screen is defined for ages 20 and older. A flag is not a diagnosis.
  const underweight = p.height>0 && [weight?.value,p.targetWeight,p.estimatedWeight].some(w=>w>0&&w/(p.height/100)**2<18.5)
  const risk=!!(p.pregnancy || p.risk || p.age>0 && p.age<20 || underweight || f.prefs?.pause)
  const missing= !(p.age>=20 && p.height>0 && ['male','female'].includes(p.sex) && p.activity &&
    p.risk===false && weight && weight.date>=shift(today,-30))
  const infeasible=kinds.some((_,i)=>possible(i,f.prefs||{}).length===0)
  // A manual budget never represents a recommended energy intake.
  const eligible=!risk&&!infeasible&&p.risk===false&&(p.age>=20||p.adultConfirmed===true)
  const budget=eligible&&inRange(f.prefs?.target)?f.prefs.target:null
  return {status:infeasible?'no_feasible_plan':risk?'review_required':missing?'missing_data':'review_required',
    risk,missing,infeasible,budget,eligible,referenceOnly:!risk&&!missing&&!infeasible,autoAdjust:!!budget}
}

// Build suggestions from a seed and stable dates. No target energy or logged intake
// is passed into ranking. Saved or pinned choices never bypass new hard exclusions.
export function makeWeek(days,f={},goal='general',longDate='',rebuild=false,budget=null) {
  const p=f.prefs||{}, use=new Map(), out={}
  for(const date of days){
    const long=f.long?.[date]??(longDate===date)
    const slots=Array(4).fill(null)
    for(let i=0;i<4;i++){
      const old=f.days?.[date]?.[i]
      if(okSlot(old,i,p) && (!rebuild||old.pin)) slots[i]=old
    }
    for(let i=0;i<4;i++){
      if(!slots[i]){
        const old=f.days?.[date]?.[i]
        const score=r=>{
          const macros=stats[r.id]
          const a=partKeys(r)
          const noise=hash([f.seed||0,date,i,r.id].join('/'))/4294967296
          return noise - (use.get(r.id)||0)*2 - (slots.some(s=>s?.id===r.id)?30:0)
            + (p.chicken && a.includes('chicken')?1.2:0)
            + (goal==='fatloss'?Math.min(macros.fiber/12,1):0)
            + (['recomp','strength','hypertrophy'].includes(goal)?Math.min(macros.protein/35,1):0)
            + (goal==='gain' ? Math.min(macros.fat/25,1):0)
            + (goal==='endurance'?Math.min(macros.carbs/65,1):0)
            + (a.filter(k=>f.pantry?.[k]?.grams>=r.parts[k]).length/a.length)*0.55
            - ((long||p.quick)?r.min*0.18:0)
        }
        const r=possible(i,p).sort((a,b)=>score(b)-score(a))[0]
        if(r)slots[i]={id:r.id,qty:1,...(old?.time?{time:old.time}:{})}
      }
      const slot=slots[i]
      if(slot)use.set(slot.id,(use.get(slot.id)||0)+1)
    }
    const saved=f.days?.[date]
    const changed=saved?.some(s=>s?.fitted&&s.fitted!==budget)
    const fresh=!saved||saved.some((s,i)=>!okSlot(s,i,p))
    if(inRange(budget)&&(fresh||rebuild||changed)){
      out[date]=fitMenu(slots,budget,kcalByDish).map(s=>s&&!s.pin?{...s,fitted:budget}:s)
    }else if(!budget&&changed){
      out[date]=slots.map(s=>s?.fitted&&!s.pin?{...s,qty:1,fitted:null}:s)
    }else out[date]=slots
  }
  return out
}

// Only unconsumed scheduled portions count. Prepared food and pantry are
// separate stores, using exactly the ingredient states displayed in the recipe.
export function shopping(plan,f={}) {
  const needed={}, prep=(f.batches||[]).map(b=>({...b})).sort((a,b)=>a.date.localeCompare(b.date))
  for(const [date,slots] of Object.entries(plan)){
    const logs=rowsAt(f,date)
    slots.forEach((s,i)=>{
      if(!okSlot(s,i,f.prefs||{})||logs.some(l=>l.slot===i))return
      let use=0
      for(const b of prep){
        if(b.dish!==s.id || !inWindow(b,date))continue
        const used=Math.min(s.qty-use,b.left)
        use+=used
        b.left-=used
      }
      for(const [key,g] of Object.entries(dishes[s.id].parts)) needed[key]=(needed[key]||0)+g*(s.qty-use)
    })
  }
  return Object.entries(needed).filter(([,n])=>n>0).map(([id,need])=>{
    const {grams=0,pack,price}=f.pantry?.[id]||{}
    const net=Math.max(0,need-grams)
    const count=pack>0?Math.ceil(net/pack):null
    const purchase=count!==null?count*pack:net
    return {id,need,grams,net,count,purchase,cost:!net?0:(count!==null && finite(price)?count*price:null)}
  })
}
export function logMeal(f,entry) {
  if(f.logs?.some(l=>l.id===entry.id))return false
  if(entry.batch){
    const b=f.batches?.find(b=>b.id===entry.batch && b.dish===entry.dish)
    if(!b||!quarter(entry.qty)||b.left<entry.qty||!inWindow(b,entry.date))return false
    b.left-=entry.qty
  }
  ;(f.logs??=[]).push(entry)
  if(f.complete)delete f.complete[entry.date]
  return true
}
export function undoMeal(f,id) {
  const index=f.logs?.findIndex(x=>x.id===id)??-1
  if(index<0)return false
  const [entry]=f.logs.splice(index,1)
  const batch=f.batches?.find(b=>b.id===entry.batch)
  if(batch)batch.left+=entry.qty
  if(f.complete)delete f.complete[entry.date]
  return true
}

export function firstWeek(d,today,shift){
  const {budget}=eligibility(d,today,shift)
  d.food.days=makeWeek(shortWeek(shift,today),d.food,d.profile.goal,'',false,budget)
}

export function create(ctx) {
  const {t,e,btn,row,shift,today,sheet,toast,close,save,render,date,num}=ctx
  const state=()=>ctx.d.food
  const prefs=()=>state().prefs||{}
  const policy=()=>eligibility(ctx.d,today(),shift)
  const show=()=>!ctx.d.discreet && !prefs().hide && !policy().risk
  const label=o=>t(o.es,o.en)
  const logName=l=>dishOf(l.dish)?label(dishOf(l.dish)):foodOf(l.food)?label(foodOf(l.food)):l.name||t('Comida','Meal')
  const dayNames=()=>[t('Desayuno','Breakfast'),t('Comida','Lunch'),t('Colación','Snack'),t('Cena','Dinner')]
  const headings=()=>[t('Energía','Energy'),t('Proteína','Protein'),t('Carbos','Carbs'),t('Grasa','Fat'),t('Fibra','Fiber'),t('Sodio','Sodium'),t('Azúcar añadido','Added sugar')]
  const unit=k=>k==='sodium'?'mg':k==='kcal'?'kcal':'g'
  const quantity=(n,k)=>finite(n)?num(n,k==='kcal'||k==='sodium'?0:1)+' '+unit(k):'—'
  const rations=q=>num(q,2)+' '+(q===1?t('ración','serving'):t('raciones','servings'))
  const grams=g=>num(g,2)+' g'
  const link=(text,key,attr='',cls='link')=>`<button type="button" class="${cls}" data-a="f.${key}" ${attr}>${e(text)}</button>`
  const submitButton=text=>`<button type="submit" class="btn">${e(text)}</button>`
  const note=s=>`<p class="small muted">${e(s)}</p>`
  const check=(k,s,on=false)=>`<label class="check"><input type="checkbox" name="${k}" ${on?'checked':''}>${e(s)}</label>`
  const input=(k,s,v='',min=0,max=100000,step='any',required=false)=>`<label>${e(s)}<input name="${k}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${e(v??'')}" ${required?'required':''}></label>`
  const opt=(k,s,on=false)=>`<option value="${e(k)}" ${on?'selected':''}>${e(s)}</option>`
  const select=(k,s,options)=>`<label>${e(s)}<select name="${k}">${options}</select></label>`
  const hidden=(k,v)=>`<input type="hidden" name="${k}" value="${e(v)}">`
  const form=(key,html,title)=>`<form class="stack" data-f="f.${key}">${html}${submitButton(title)}</form>`
  const lift=async(message)=>{await save();close();render();if(message)toast(message)}
  const bad=()=>toast(t('Comprueba las cantidades y la fecha.','Check quantities and date.'))
  const longOn=day=>state().long?.[day]??(ctx.d.late && day===today())
  let offset=0, index=0
  const week=()=>shortWeek(shift,shift(today(),offset*7))
  const focus=()=>week()[index]
  const schedule=(weekDates=week(),rebuild=false)=>makeWeek(weekDates,state(),ctx.d.profile.goal,ctx.d.late?today():'',rebuild,policy().budget)
  const cart=createCart(ctx,{days:week,items:days=>shopping(schedule(days),state()),stock:id=>inventory(id),detail:()=>groceries(),name:id=>label(foods[id]),partial:days=>Object.values(schedule(days)).some(slots=>slots.some(s=>!s))})
  function resetDay(){index=offset=0}
  const getDay=key=>state().days?.[key]?.map((s,i)=>okSlot(s,i,prefs())?s:null)||schedule([key])[key]
  const storeDays=plan=>Object.assign(state().days??={},plan)
  const todayPlan=()=>schedule(shortWeek(shift,today()))[today()]
  const otherTimes=d=>d<today()?state().days?.[d]||[]:(week().includes(d)?schedule()[d]:d===today()?todayPlan():getDay(d))
  const updates=(d,i,slot)=>{
    const slots=otherTimes(d).slice()
    slots[i]=slot
    storeDays({[d]:slots})
  }
  const energy=n=>quantity(n,'kcal')
  const prepTip=()=>t('Parte de ingredientes listos en el estado indicado. El tiempo es solo de armado. Verifica etiquetas y contacto cruzado.','Start with ingredients prepared as listed. Times cover assembly only. Check labels and cross-contact.')
  const nutritionBlock=rows=>{
    if(!show())return ''
    const sum=total(rows)
    return `<details><summary>${t('Nutrientes estimados','Estimated nutrients')}</summary><table><tbody>${nutrients.map((k,i)=>
      `<tr><td>${headings()[i]}</td><td>${quantity(sum[k],k)}</td><td>${rows.filter(r=>finite(r[k])).length}/${rows.length}</td></tr>`).join('')}</tbody></table>${note(t('Última columna = registros con dato. Un guion significa información incompleta.','Last column counts known values. A dash means incomplete data.'))}</details>`
  }
  const macros=s=>t('Proteína','Protein')+' '+quantity(s.protein,'protein')+' · '+t('Carbos','Carbs')+' '+quantity(s.carbs,'carbs')+' · '+t('Grasa','Fat')+' '+quantity(s.fat,'fat')
  function meter(logs,budget){
    const eaten=total(logs).kcal
    const logged=logs.length?finite(eaten)?energy(eaten):t('Dato parcial','Partial data'):t('Sin registrar','Nothing logged')
    const bar=finite(eaten)&&budget?`<progress max="${budget}" value="${Math.min(budget,eaten)}" aria-label="${t('Consumo registrado','Intake logged')}"></progress>`:''
    const net=budget&&finite(eaten)?(eaten<=budget?t('Diferencia con tu meta','Difference from goal'):t('Por encima de tu meta','Above your goal'))+' · '+energy(Math.abs(eaten-budget)):''
    return `<div class="between wrap"><strong>${logged}</strong>${budget?`<span class="small">${t('Meta','Goal')} · ${energy(budget)}</span>`:''}</div>${bar}${net?note(net):''}`
  }
  function home(){
    const f=state(),logs=rowsAt(f,today()),budget=policy().budget
    const slots=todayPlan(),next=slots.findIndex((s,i)=>s&&!logs.some(l=>l.slot===i))
    const item=next>=0?slots[next]:null
    return `<div class="section"><h2>${t('Comida de hoy','Today’s meals')}</h2>${link(t('Ver menú','View menu'),'open')}</div>
      <section class="card stack">
      ${show()?meter(logs,budget):''}
      ${item?row('meal',label(dishes[item.id]),[dayNames()[next],dishes[item.id].min+' min',show()?energy(itemTotals(item).kcal):rations(item.qty)].join(' · '),'f.upcoming'+next):''}
      <div class="duo">${btn(t('Registrar comida','Log meal'),'f.add','alt')}${btn(t('Compras','Groceries'),'f.homeShop','alt')}</div>
      ${!budget&&show()?link(t('Elegir meta de calorías','Set calorie goal'),'target'):''}
      </section>`
  }
  function targetForm(){
    const f=prefs(),p=policy()
    if(p.risk)return sheet(t('Meta en pausa','Goal paused'),note(t('El ajuste está pausado por edad, salud o preferencias. Conservas el diario y los platillos. Revisa los cambios con un profesional.','Adjustments are paused due to age, health or preferences. You can keep using recipes and the diary. Discuss changes with a professional.'))+btn(t('Mi perfil','My profile'),'p.edit')+(f.target?btn(t('Quitar meta','Remove goal'),'f.clearTarget','ghost'):''))
    const number=f.target??f.reference??''
    const extra=(!p.eligible&&!p.infeasible)?check('checked',safetyCheck(t)):''
    return sheet(t('Calorías diarias','Daily calories'),form('target',
      input('target',t('¿Cuántas kcal quieres consumir al día?','How many kcal do you want per day?'),number,1500,4000,1,true)+
      note(t('El generador admite 1,500 a 4,000 kcal y ajusta porciones en cuartos. Conserva los platos fijos.','The planner supports 1,500 to 4,000 kcal and adjusts in quarter servings. Pinned dishes stay fixed.'))+
      note(targetNote(t))+extra+
      (p.infeasible?note(t('No hay suficientes recetas compatibles para completar el menú.','There are too few compatible dishes for a complete menu.')):''),
      t('Generar menú de 7 días','Generate 7-day menu'))+(f.target||f.reference?btn(t('Quitar meta','Remove goal'),'f.clearTarget','ghost'):btn(t('Generar sin meta','Generate without a goal'),'f.regen','ghost')))
  }
  function view(){
    const f=state(), p=prefs(), sel=focus(), days=week(), past=sel<today(), future=sel>today()
    const plan=past?(f.days?.[sel]||[]):schedule()[sel]
    const logs=rowsAt(f,sel), actual=total(logs), planned=planTotals(plan)
    const complete=!!f.complete?.[sel]&&logs.length>0
    const showNumbers=show(), checks=policy()
    const headline=sel===today()?t('Hoy','Today'):date(sel)
    const hasPlan=plan.length===4&&plan.every(Boolean)
    const delta=(a,b)=> (a-b>0?'+':'')+num(a-b,0)+' kcal'
    const attr='data-date="'+sel+'"'
    const nav=days.map((d,i)=>{
      const dt=new Date(d+'T12:00:00')
      const name=dt.toLocaleDateString(t('es-MX','en-US'),{weekday:'short'}).replace('.','')
      return `<button class="chip ${i===index?'on':''}" style="display:block;min-width:0;padding:6px 1px;width:100%;text-align:center" data-a="f.day" data-i="${i}" aria-label="${e(date(d))}" aria-pressed="${i===index}"><span class="small">${name}</span><br><b>${dt.getDate()}</b></button>`
    }).join('')
    const budget=checks.budget, paused=p.target&&!budget
    return `<div class="between wrap"><h1>${t('Comida','Meals')}</h1>${link(t('Preferencias','Preferences'),'prefs')}</div>
    <div class="duo">${btn(t('Generar menú','Generate menu'),'f.target')}${btn(t('Lista de compras','Shopping list'),'f.shop','alt')}</div>
    <section class="card stack">
      <div class="between"><button type="button" class="link" aria-label="${t('Semana anterior','Previous week')}" data-a="f.prev">←</button>${link(date(days[0])+' – '+date(days[6]),'today')}<button type="button" class="link" aria-label="${t('Semana siguiente','Next week')}" data-a="f.next">→</button></div>
      <div class="meal-days">${nav}</div>
      <div class="between"><strong>${e(headline)}</strong>${past?link(t('Volver a hoy','Back to today'),'today'):link(longOn(sel)?t('Turno largo','Long shift'):t('Horarios','Schedule'),'hours',attr)}</div>
      ${showNumbers&&!future?meter(logs,budget):''}
      ${!past&&showNumbers&&hasPlan?`<div class="notice"><div class="between wrap"><span>${t('Menú','Menu')} · <b>≈ ${energy(planned.kcal)}</b></span>${link(budget?t('Editar meta','Edit goal'):t('Elegir kcal','Set kcal'),'target')}</div>
      ${budget&&Math.abs(planned.kcal-budget)>Math.max(50,budget*.05)?note(t('El menú difiere de tu meta. Puedes cambiar un plato o revisar si hay porciones fijas.','Menu differs from your goal. Try a swap or review pinned portions.')):''}
      ${note(macros(planned))}</div>`:''}
      ${showNumbers&&complete&&hasPlan&&finite(actual.kcal)?note(t('Registro menos menú','Logged minus menu')+' · '+delta(actual.kcal,planned.kcal)):''}
      ${showNumbers&&hasPlan&&checks.referenceOnly&&p.reference?note(t('Solo comparación · referencia en revisión','Comparison only · reference under review')+' · '+energy(p.reference)):''}
      ${checks.risk?note(t('Modo sin cifras. Revisa los cambios con un profesional.','Numbers hidden. Review changes with a professional.')):paused?`<div class="warn">${t('Meta en pausa. Se muestran porciones sin ajustar.','Goal paused. Original portions shown.')} ${link(t('Revisar','Review'),'target')}</div>`:''}
      ${!future?link(t('Registrar comida','Log food'),'add',attr,'btn alt'):''}
    </section>
    ${!past?`<div class="section"><h2>${t('Menú sugerido','Suggested menu')}</h2>${link(t('Ver semana','View week'),'week')}</div>
      ${!hasPlan?`<div class="warn">${t('No hay un menú completo compatible. Conservamos tus exclusiones.','No full menu matches. Your exclusions are still in place.')}</div>`:''}
      <div class="card">${plan.map((s,i)=>{
        if(!s)return row('shield',dayNames()[i],t('Sin opciones compatibles','No compatible dishes'),'f.prefs')
        const logged=logs.some(l=>l.slot===i)
        return row(logged?'check':'meal',label(dishes[s.id]),[dayNames()[i],timeOf(s,i,longOn(sel)),s.pin?t('Fijo','Pinned'):'',logged?t('Registrado','Logged'):showNumbers?energy(itemTotals(s).kcal):rations(s.qty)].filter(Boolean).join(' · '),'f.dish'+i)
      }).join('')}${hasPlan?nutritionBlock(plan.map(itemTotals)):''}</div>
      <div class="duo">${btn(t('Otros platillos','New dishes'),'f.regen','alt')}${btn(t('Preparaciones','Batches'),'f.batches','alt')}</div>`:''}
      ${!future?`<div class="section"><h3>${t('Lo que comí','Food diary')}</h3>${logs.length?link(complete?t('Reabrir día','Reopen day'):t('Cerrar día','Close day'),'done',attr):''}</div>
      <div class="card">${logs.length?logs.map((l,i)=>row('list',logName(l),[l.qty?rations(l.qty):l.grams?grams(l.grams):'',showNumbers?energy(l.kcal):'',l.source==='legacy'?t('Importado','Imported'):''].filter(Boolean).join(' · ')||t('Ver registro','View entry'),'f.logged'+i)).join('')+nutritionBlock(logs)+note(complete?t('Diario marcado completo.','Marked complete.'):t('Registro parcial. Ciérralo solo si ya incluiste todo el día.','Partial log. Close only when all meals have been logged.')):note(t('El menú no se registra hasta que confirmas qué comiste.','Your menu stays separate until you confirm what you ate.'))}</div>`:''}
      <div class="card">${row('chart',t('Revisión semanal','Weekly review'),t('Cobertura y tendencias','Coverage and trends'),'f.review')}${row('info',t('Catálogo y cálculos','Catalog and calculations'),edition,'f.catalog')}</div>`
  }

  function preferences(){
    const p=prefs()
    const groupLabels=[t('Lácteos','Dairy'),t('Trigo y avena','Wheat and oats'),t('Pescado','Fish'),t('Almendras y cacahuate','Almonds and peanuts'),t('Pollo y res','Chicken and beef'),t('Soya','Soy'),t('Huevo','Egg')]
    const groupChecks=Object.keys(groups).map((k,i)=>check('group_'+k,groupLabels[i],p.groups?.includes(k))).join('')
    const ingredientsList=ingredients.map(x=>check('skip_'+x.id,label(x),p.avoid?.includes(x.id))).join('')
    sheet(t('Preferencias de comida','Meal preferences'),form('prefs',
      note(t('Se aplican desde hoy. Se conservan platos fijos compatibles y registros de consumo.','Applies from today. Compatible pins and logged meals are kept.'))+
      check('noAdded',t('Sin azúcares añadidos','No added sugars'),p.noAdded)+
      note(t('Conserva fruta. Se excluyen miel y productos sin dato fiable de azúcar añadido.','Keeps fruit. Excludes honey and products with unknown added sugar.'))+
      check('chicken',t('Prefiero pollo','Prefer chicken'),p.chicken)+
      check('quick',t('Priorizar armado rápido','Prioritize quick assembly'),p.quick)+
      check('hide',t('Ocultar cifras nutricionales','Hide nutrition numbers'),p.hide)+
      check('pause',t('Pausar cifras por hambre persistente, fatiga u otra inquietud','Pause numbers due to persistent hunger, fatigue or another concern'),p.pause)+
      '<details><summary>'+t('Excluir grupos','Exclude groups')+' · '+(p.groups||[]).length+'</summary>'+groupChecks+'</details>'+
      '<details><summary>'+t('Excluir ingredientes','Exclude ingredients')+' · '+(p.avoid||[]).length+'</summary>'+
      note(t('Si excluyes algo, también omitimos productos de composición incierta. Para alergias, verifica cada etiqueta y el contacto cruzado.','Any exclusion also removes products with uncertain ingredients. For allergies, check every label and cross-contact.'))+
      ingredientsList+'</details>',t('Aplicar al menú','Apply to menu')))
  }
  function showWeek(){
    const plan=schedule()
    const body=week().map((d,i)=>{
      const slots=plan[d], title=date(d)+(longOn(d)?' · '+t('Turno largo','Long shift'):'')
      return `<div>${link(title,'day','data-i="'+i+'"')}${note(slots.map(s=>s?label(dishes[s.id]):'—').join(' · '))+(show()&&slots.every(Boolean)?'<b>≈ '+energy(planTotals(slots).kcal)+'</b>':'')}</div>`
    }).join('')
    sheet(t('Siete días','Seven days'),'<div class="stack">'+btn(t('Lista de compras','Shopping list'),'f.shop')+body+
      note(t('Al regenerar cambian los platos sin fijar y se restablecen sus raciones. Los registros no cambian.','Regeneration replaces unpinned recipes and resets their serving sizes. Logged meals stay unchanged.'))+
      btn(t('Regenerar los siete días','Regenerate all seven days'),'f.regen','alt')+'</div>')
  }
  function portionList(r,qty){
    return '<table><tbody>'+Object.entries(r.parts).map(([id,g])=>
      '<tr><td>'+label(foods[id])+'</td><td>'+grams(g*qty)+'</td>'+(show()?'<td>'+energy(nutrition({[id]:g},qty).kcal)+'</td>':'')+'</tr>').join('')+'</tbody></table>'
  }
  function recipe(i) {
    const d=focus(), s=schedule()[d][i]
    if(!s)return preferences()
    const r=dishes[s.id], logs=rowsAt(state(),d)
    const attr='data-i="'+i+'" data-date="'+d+'"'
    const logged=logs.some(l=>l.slot===i)
    const parts=Object.entries(r.parts).map(([k,g])=>nutrition({[k]:g},s.qty))
    const totalG=Object.values(r.parts).reduce((a,b)=>a+b,0)*s.qty
    sheet(label(r),`<div class="stack">
      <div class="line wrap"><span class="pill">${rations(s.qty)}</span><span class="pill">${r.min} min</span><span class="pill">≈ ${grams(totalG)}</span></div>
      ${d===today()?(logged?'<div class="notice">'+t('Registrado. Para otra porción, usa Registrar comida.','Logged. Use Log food for another serving.')+'</div>':link(t('Comí esto','I ate this'),'eat',attr,'btn')):''}
      ${show()?'<div><b class="big">'+energy(itemTotals(s).kcal)+'</b>'+note(macros(itemTotals(s)))+'</div>':''}
      ${portionList(r,s.qty)}<p>${t(r.stepES,r.stepEN)}</p>${note(prepTip())}
      ${nutritionBlock(parts)}
      ${form('portion',hidden('date',d)+hidden('i',i)+hidden('dish',s.id)+input('qty',t('Raciones en el menú','Menu servings'),s.qty,0.25,10,0.25,true)+
        check('pin',t('Fijar al regenerar','Pin during regeneration'),s.pin),t('Actualizar plato','Update dish'))}
      <div class="duo">${link(t('Sustituir','Swap'),'swap',attr,'btn alt')}${link(t('Preparar lote','Batch prep'),'batch','data-id="'+r.id+'"','btn alt')}</div>
    </div>`)
  }
  function alternatives(i){
    const d=focus(), s=schedule()[d][i]
    const options=possible(i,prefs()).filter(r=>r.id!==s.id)
    sheet(t('Cambiar solo este plato','Replace this dish only'),'<div class="stack">'+note(t('Cada alternativa usa una ración. Tus exclusiones siguen activas.','Each option uses one serving. Your exclusions still apply.'))+
      (options.map(r=>link(label(r)+' · '+r.min+' min'+(show()?' · '+energy(stats[r.id].kcal):''),'swapTo','data-i="'+i+'" data-id="'+r.id+'" data-date="'+d+'"','btn alt')).join('')||note(t('No quedan alternativas.','No alternatives remain.')))+
      link(t('Cancelar','Cancel'),'dish'+i)+'</div>')
  }

  function showBatches(){
    const items=(state().batches||[]).filter(b=>b.left>0)
    const body=items.map(b=>{
      const ok=allowed(dishOf(b.dish),prefs()) && inWindow(b,today())
      return '<div class="notice"><b>'+e(label(dishes[b.dish]))+'</b>'+note(date(b.date)+' · '+rations(b.left))+
        (!ok?note(t('Fuera del plazo de uso o de tus preferencias.','Outside the planning window or preferences.')):'')+
        link(t('Retirar del inventario','Remove from inventory'),'discard','data-id="'+e(b.id)+'"')+'</div>'
    }).join('')
    sheet(t('Preparaciones','Batch prep'),'<div class="stack">'+
      (body||note(t('Abre un plato y toca Preparar lote para guardar raciones ya hechas.','Open a dish and select Batch prep to save prepared servings.')))+
      note(t('Contamos solo hoy y dos días más desde la preparación. Refrigera enseguida a 4 °C o menos. Verifica conservación y etiquetas. Si hay duda, descarta.','Counted for the preparation day and two more days. Refrigerate promptly at 40 °F or below. Check storage and labels. When in doubt, discard.'))+
      '<a href="https://ask.fsis.usda.gov/article/How-do-I-handle-leftovers-safely" target="_blank" rel="noreferrer">'+t('USDA · Conservación de sobras','USDA · Storing leftovers')+'</a></div>')
  }
  function batchForm(r){
    if(!allowed(r,prefs()))return preferences()
    sheet(label(r),form('batch',hidden('dish',r.id)+
      '<details open><summary>'+t('Ingredientes para 3 raciones','Ingredients for 3 servings')+'</summary>'+portionList(r,3)+'</details>'+
      '<p>'+t(r.stepES,r.stepEN)+'</p>'+note(prepTip())+
      input('qty',t('Raciones preparadas hoy','Servings prepared today'),3,0.25,40,0.25,true)+
      note(t('Registra solo lo que ya preparaste. Descuenta existencias de los ingredientes en despensa y ajusta compras pendientes.','Save only what you have prepared. This uses pantry ingredients and updates the shopping list.')),
      t('Guardar lote hecho','Save prepared batch')))
  }
  function groceries(){
    const plan=schedule(), items=shopping(plan,state()).sort((a,b)=>label(foods[a.id]).localeCompare(label(foods[b.id])))
    const known=items.every(s=>finite(s.cost))
    const missing=items.filter(s=>s.net>0).length
    const rows=items.map(({id,need,grams:stock,purchase,count,cost})=>{
      const line=t('Necesitas ','Need ')+grams(need)+' · '+t('Tienes ','Have ')+grams(stock)
      return '<div><div class="between"><b>'+label(foods[id])+'</b>'+link(t('Editar','Edit'),'stock','data-id="'+id+'"')+'</div>'+note(line)+
        '<strong>'+ (purchase?(t('Comprar ','Buy ')+grams(purchase)+(count?' · '+count+' '+t('paq.','packs'):'')+(finite(cost)?' · $'+num(cost,2):'')):t('Cubierto','Covered'))+'</strong></div>'
    }).join('<hr>')
    sheet(t('Compras y despensa','Groceries and pantry'),'<div class="stack"><h3>'+date(week()[0])+' – '+date(week()[6])+'</h3><div class="notice">'+missing+' '+t('por comprar','to buy')+' · '+(known?'USD $'+num(items.reduce((a,b)=>a+b.cost,0),2):t('Faltan precios','Prices missing'))+'</div>'+
      note(t('Pesos comestibles en el estado indicado. Descontamos platos registrados y lotes disponibles. Ajusta manualmente la despensa si consumes ingredientes sueltos.','Edible weights in the listed state. Logged dishes and available batches are deducted. Adjust pantry manually for individual ingredients used.'))+
      (Object.values(plan).some(ss=>ss.some(s=>!s))?'<p class="warn">'+t('Lista parcial por platos sin opción compatible.','Partial list because some slots have no compatible dish.')+'</p>':'')+
      (rows||note(t('Sin ingredientes pendientes.','No ingredients needed.')))+
      btn(t('Ver toda la despensa','View full pantry'),'f.pantry','alt')+'</div>')
  }
  function inventory(id){
    const item=foods[id], stock=state().pantry?.[id]||{}
    sheet(label(item),form('stock',hidden('id',id)+note(t('Usa gramos en el estado de la ficha. Para precios, llena ambas casillas.','Use grams in the listed state. For pricing, fill both pack fields.'))+
      input('grams',t('Disponible (g)','On hand (g)'),stock.grams||0,0,100000,0.01,true)+
      input('pack',t('Gramos por empaque','Grams per pack'),stock.pack,0.01,100000,0.01)+
      input('price',t('USD por empaque','USD per pack'),stock.price,0,10000,0.01),
      t('Actualizar despensa','Update pantry')))
  }
  function catalog(){
    const list=ingredients.filter(r=>!blocked(r.id,prefs())).map(r=>
      '<details><summary>'+label(r)+' · #'+r.item+'</summary>'+note(grams(r.grams)+' · '+t('porción de referencia','reference serving'))+
      (show()?note(t('Por 100 g','Per 100 g')+' · '+energy(r.per100.kcal)+' · '+macros(r.per100))+nutritionBlock([r.per100]):'')+
      link(t('Registrar ingrediente','Log ingredient'),'single','data-id="'+r.id+'"')+'</details>').join('')
    sheet(t('Catálogo y cálculos','Catalog and calculations'),'<div class="stack">'+
      '<a href="'+source+'" target="_blank" rel="noreferrer">'+edition+' · USDA Nutritive Value of Foods ↗</a>'+
      note(t('Estimaciones genéricas. Los números son claves de la tabla 9. Multiplicamos cada valor por 100 g por los gramos comestibles y dividimos entre 100. Sumamos antes de redondear. Las trazas se aproximan a cero.','Generic estimates. Item numbers refer to table 9. Multiply each per-100 g value by edible grams and divide by 100. Totals round after summing. Trace amounts approximate zero.'))+
      note(t('El azúcar añadido se estima por la receta, no por la tabla. Un guion indica dato desconocido. Para platos sin azúcar añadida usa ingredientes simples sin endulzar. Dato de sodio sin condimentos extra.','Added sugar is estimated from ingredients, not the table. Dashes indicate unknown values. For no added sugar, use plain unsweetened ingredients. Sodium excludes additional seasoning.'))+
      '<a href="https://www.fda.gov/food/nutrition-facts-label/added-sugars-nutrition-facts-label" target="_blank" rel="noreferrer">'+t('FDA · Azúcares añadidos','FDA · Added sugars')+' ↗</a>'+
      note(t('Se muestran solo opciones compatibles con tus filtros.','Only items matching your filters are shown.'))+list+'</div>')
  }
  function compareReference(){
    const {risk,missing,infeasible,referenceOnly}=policy()
    const info=risk?t('El seguimiento numérico está en pausa por edad, peso, meta o una condición que requiere revisión.','Numerical tracking is paused because of age, weight, goal or a concern needing review.'):
      missing?t('Para comparar, completa tu perfil, revisa factores de riesgo y registra un peso medido en los últimos 30 días. Una estimación no basta.','To compare, complete your profile and risk review and record a measured weight from the last 30 days. Estimates are insufficient.'):
      infeasible?t('Sin menú compatible. Mantén tus exclusiones y revisa opciones con un profesional.','No compatible menu. Keep your exclusions and review options with a professional.'):
      t('Una referencia baja puede ser insuficiente, en especial si trabajas físicamente. No calculamos déficit, superávit ni peso ideal.','A low reference may be insufficient, especially for physical work. We do not calculate a deficit, surplus or ideal weight.')
    const canCompare=referenceOnly&&show()
    sheet(t('Referencia manual','Manual reference'),'<div class="stack"><div class="warn">'+info+'</div>'+
      note(t('Sin ajuste automático de porciones. Consulta a un profesional de nutrición antes de cambiar tu ingesta. Si hay pérdida involuntaria, consulta a tu médico.','No automatic serving changes. Consult a dietitian before changing your intake. See a clinician for unintentional weight loss.'))+
      (canCompare?form('reference',input('reference',t('Cifra para comparar (kcal/día)','Number to compare (kcal/day)'),prefs().reference,1,100000,1,true),
        t('Revisar comparación','Review comparison')):btn(t('Revisar perfil','Review profile'),'go.settings','alt')+
        (missing&&!risk?btn(t('Registrar peso medido','Record measured weight'),'h.weight','alt'):'')+
        (!show()&&!risk?note(t('Activa las cifras para comparar.','Enable numbers to compare.')):''))+
      (prefs().reference?btn(t('Borrar referencia','Remove reference'),'f.clearRef','ghost'):'')+
      '<a href="https://www.niddk.nih.gov/bwp" target="_blank" rel="noreferrer">'+t('Planificador del NIH','NIH Body Weight Planner')+' ↗</a>'+
      '<a href="https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html" target="_blank" rel="noreferrer">'+t('CDC · Uso del IMC desde los 20 años','CDC · BMI for ages 20 and older')+' ↗</a></div>')
  }
  function review(){
    const f=state(), end=today()
    const blocks=[-6,-13].map(n=>{
      const days=shortWeek(shift,shift(end,n))
      const measured=days.filter(d=>ctx.d.obs.some(o=>o.type==='weight'&&o.date===d&&!o.estimated&&o.status!=='review'&&o.status!=='excluded'&&o.value>0)).length
      const closed=days.filter(d=>f.complete?.[d]&&rowsAt(f,d).length)
      const matched=closed.filter(d=>f.days?.[d]?.length===4&&f.days[d].every(Boolean)&&finite(total(rowsAt(f,d)).kcal))
      const average=matched.length?matched.reduce((a,d)=>a+total(rowsAt(f,d)).kcal-planTotals(f.days[d]).kcal,0)/matched.length:null
      return {enough:measured>=4&&closed.length>=5,html:'<div class="notice"><b>'+date(days[0])+' – '+date(days[6])+'</b>'+
        note(t('Días con peso medido','Measured weight days')+' · '+measured+'/7 · '+t('Diarios completos','Complete logs')+' · '+closed.length+'/7')+
        (show()&&average!==null?note(t('Promedio de registro menos menú','Mean logged minus menu')+' · '+num(average,0)+' kcal · '+matched.length+' '+t('días comparables','comparable days')):'')+'</div>'}
    })
    sheet(t('Revisión semanal','Weekly review'),'<div class="stack">'+blocks.map(b=>b.html).join('')+
      note(blocks.every(b=>b.enough)?t('Hay cobertura para revisar ambas semanas. Comprueba cambios de equipo, enfermedad, hambre, fatiga y rendimiento antes de comparar.','There is enough coverage to review both weeks. Check device changes, illness, hunger, fatigue and performance first.'):
        t('Para comparar se buscan cuatro días con peso medido y cinco diarios cerrados en cada semana. No ajustes tu ingesta por un dato aislado.','Look for four measured weight days and five complete logs in each week. Avoid changing intake based on a single value.'))+
      note(t('No hay ajustes automáticos. Puedes pausar las cifras cuando lo necesites.','No automatic adjustments. You can pause numbers at any time.'))+
      btn(t('Preferencias','Preferences'),'f.prefs','alt')+'</div>')
  }

  const dateInput=d=>'<label>'+t('Fecha de consumo','Date eaten')+'<input type="date" name="date" required max="'+today()+'" value="'+e(d)+'"></label>'
  const token=()=>hidden('id',ctx.id())
  const compatible=()=>all.filter(r=>allowed(r,prefs()))
  function add(d){
    const slots=otherTimes(d), logs=rowsAt(state(),d)
    const available=slots.map((s,i)=>!okSlot(s,i,prefs())||logs.some(x=>x.slot===i)?'':
      link(label(dishes[s.id])+' · '+rations(s.qty),'eat','data-date="'+d+'" data-i="'+i+'"','btn alt')).join('')
    const other=ingredients.filter(x=>!blocked(x.id,prefs()))
    const list=compatible()
    const data='data-date="'+d+'"'
    const recent=[...new Map([...(state().logs||[])].filter(l=>
      l.dish?allowed(dishOf(l.dish),prefs()):l.food&&foodOf(l.food)&&!blocked(l.food,prefs())).map(l=>[l.dish||l.food,l])).values()].reverse().slice(0,4)
    sheet(t('Registrar comida','Log food'),'<div class="stack"><h3>'+date(d)+'</h3>'+
      available+link(t('Otra comida o etiqueta','Other food or label'),'manual',data,'btn')+
      (recent.length?'<details><summary>'+t('Repetir una comida','Repeat a meal')+'</summary><div class="stack">'+recent.map(l=>
        link(logName(l),'repeat','data-id="'+e(l.id)+'" '+data,'btn alt')).join('')+'</div></details>':'')+
      (list.length?form('pickDish',hidden('date',d)+select('dish',t('Más recetas','More recipes'),list.map(r=>opt(r.id,label(r))).join('')),t('Elegir receta','Choose recipe')):'')+
      (other.length?form('pickFood',hidden('date',d)+select('food',t('Un ingrediente','One ingredient'),other.map(r=>opt(r.id,label(r))).join('')),t('Elegir ingrediente','Choose ingredient')):'')+'</div>')
  }
  function manual(d){
    const nutrientInputs=show()?'<details><summary>'+t('Datos de etiqueta opcionales','Optional label details')+'</summary>'+
      note(t('Captura valores totales de lo consumido. Deja vacío lo que no sepas.','Enter totals for what you ate. Leave unknown values blank.'))+
      nutrients.map((k,i)=>input(k,headings()[i]+' ('+unit(k)+')')).join('')+'</details>':''
    sheet(t('Otra comida','Other food'),form('manual',token()+dateInput(d)+'<label>'+t('Qué comiste y cuánto','What and how much')+
      '<input name="name" required maxlength="100" placeholder="'+t('Ej. 2 tacos de pescado','E.g. 2 fish tacos')+'"></label>'+nutrientInputs+
      note(t('Registro libre. No modifica el menú ni tus filtros.','Free entry. Your menu and filters stay unchanged.')),t('Guardar consumo','Save entry')))
  }
  function single(id,d,g){
    const item=foodOf(id)
    if(!item||blocked(id,prefs()))return preferences()
    sheet(label(item),form('single',token()+dateInput(d)+hidden('food',id)+input('grams',t('Gramos consumidos','Grams eaten'),g||item.grams,0.1,10000,0.1,true)+
      (show()?note(grams(item.grams)+' ≈ '+energy(nutrition({[id]:item.grams}).kcal)):''),
      t('Confirmar consumo','Confirm entry')))
  }
  function eat(d,r,q,i=null) {
    if(!allowed(r,prefs()))return preferences()
    const batches=(state().batches||[]).filter(x=>x.dish===r.id&&x.left>0&&inWindow(x,d))
    sheet(label(r),form('eat',token()+hidden('dish',r.id)+
      (i===null?dateInput(d):hidden('date',d)+hidden('slot',i)+note(date(d)+' · '+dayNames()[i]))+
      input('qty',t('Raciones consumidas','Servings eaten'),q,0.25,10,0.25,true)+
      (batches.length?select('batch',t('Descontar del lote','Use prepared batch'),opt('',t('Sin lote','No batch'))+
        batches.map((x,n)=>opt(x.id,'#'+(n+1)+' · '+date(x.date)+' · '+rations(x.left))).join('')):'')+
      '<details><summary>'+t('Ver una ración','View one serving')+'</summary>'+portionList(r,1)+(show()?note(energy(stats[r.id].kcal)+' · '+macros(stats[r.id])):'')+'</details>',
      t('Confirmar consumo','Confirm entry')))
  }
  function logged(l){
    if(!l)return
    sheet(logName(l),'<div class="stack">'+note([date(l.date),l.qty?rations(l.qty):'',l.grams?grams(l.grams):''].filter(Boolean).join(' · '))+
      nutritionBlock([l])+note(t('Deshacer elimina solo esta entrada y devuelve la ración al lote si se conserva.','Undo removes only this entry and restores the serving to its batch if still available.'))+
      link(t('Deshacer registro','Undo entry'),'undo','data-id="'+e(l.id)+'"','btn danger')+'</div>')
  }
  function hours(d){
    const slots=otherTimes(d), long=longOn(d)
    sheet(date(d),'<div class="stack">'+note(t('Horarios sugeridos y editables. Cambiar turno restaura sus horas de ejemplo solo para este día.','Editable suggested times. Changing shifts resets sample times for this day only.'))+
      link(long?t('Usar turno normal','Use regular shift'):t('Usar turno largo','Use long shift'),'toggleShift','data-date="'+d+'"','btn alt')+
      form('hours',hidden('date',d)+dayNames().map((name,i)=>'<label>'+name+'<input name="time'+i+'" type="time" required value="'+e(timeOf(slots[i],i,long))+'"></label>').join(''),
      t('Guardar horas','Save times'))+'</div>')
  }
  async function action(key,el={}){
    const f=state(), a=el.dataset||{}, i=Number(a.i), d=a.date||today()
    if(key.startsWith('cart-'))return cart.action(key.slice(5),el)
    if(!validDate(d))return bad()
    if(/^upcoming[0-3]$/.test(key)){resetDay();return recipe(+key.slice(8))}
    if(/^dish[0-3]$/.test(key))return recipe(+key.slice(4))
    if(/^logged\d+$/.test(key))return logged(rowsAt(f,focus())[+key.slice(6)])
    switch(key){
      case 'open': return ctx.go('food')
      case 'target':return targetForm()
      case 'clearTarget':
        if(f.prefs){delete f.prefs.target;delete f.prefs.reference}
        return lift(t('Meta eliminada','Goal removed'))
      case 'today': offset=0;index=0;close();return render()
      case 'prev': case 'next':
        if(Math.abs(offset+(key==='next'?1:-1))>104)return toast(t('Límite de navegación.','Navigation limit reached.'))
        offset+=(key==='next'?1:-1);index=0;return render()
      case 'day': if(i>=0&&i<=6)index=i;close();return render()
      case 'prefs': return preferences()
      case 'week': storeDays(schedule());await save();return showWeek()
      case 'regen':
        f.seed=(f.seed||0)+1;storeDays(schedule(week(),true))
        await save();render();return showWeek()
      case 'hours': return hours(d)
      case 'toggleShift': {
        const long=!longOn(d)
        ;(f.long??={})[d]=long
        if(d===today()){ctx.d.late=long;ctx.d.lateDate=d}
        if(f.days?.[d]){
          for(const slot of f.days[d])if(slot)delete slot.time
        }
        await save();render();return hours(d)
      }
      case 'swap': return alternatives(i)
      case 'swapTo': {
        const r=dishOf(a.id), s=otherTimes(d)[i]
        if(!s || d<today() || !allowed(r,prefs())||r.slot!==kinds[i])return bad()
        storeDays(schedule())
        updates(d,i,{...s,id:r.id,qty:1})
        await save();render();return recipe(i)
      }
      case 'batch': return batchForm(dishOf(a.id))
      case 'batches': return showBatches()
      case 'discard': return sheet(t('Retirar lote','Remove batch'),'<div class="stack">'+
        note(t('Elimina las raciones restantes sin restaurar los ingredientes. Los registros se conservan.','Remove remaining servings without restoring ingredients. Logs are kept.'))+
        link(t('Retirar lote','Remove batch'),'discardNow','data-id="'+e(a.id)+'"','btn danger')+'</div>')
      case 'discardNow':
        f.batches=f.batches.filter(b=>b.id!==a.id)
        await save();render();return showBatches()
      case 'homeShop':resetDay();storeDays(schedule());await save();return cart.open()
      case 'shop': storeDays(schedule());await save();return cart.open()
      case 'pantry': return sheet(t('Despensa','Pantry'),ingredients.map(x=>
        link(label(x)+' · '+grams(f.pantry?.[x.id]?.grams||0),'stock','data-id="'+x.id+'"','btn alt')).join(''))
      case 'stock': return inventory(a.id)
      case 'catalog': return catalog()
      case 'reference': return compareReference()
      case 'clearRef': if(f.prefs)delete f.prefs.reference;return lift()
      case 'review': return review()
      case 'add': return add(d)
      case 'manual': return manual(d)
      case 'single': return single(a.id,d)
      case 'repeat': {
        const log=f.logs.find(x=>x.id===a.id)
        return log.dish?eat(d,dishOf(log.dish),log.qty):single(log.food,d,log.grams)
      }
      case 'eat': {
        const s=otherTimes(d)[i]
        if(!okSlot(s,i,prefs())||d>today())return bad()
        return eat(d,dishes[s.id],s.qty,i)
      }
      case 'undo':
        if(undoMeal(f,a.id))await lift(t('Entrada eliminada.','Entry deleted.'))
        return
      case 'done':
        if(d>today()||!rowsAt(f,d).length)return bad()
        if(d===today())storeDays({[d]:todayPlan()})
        f.complete??={}
        f.complete[d]=!f.complete[d]
        return lift()
    }
  }
  async function submit(key,v,formEl){
    if(key.startsWith('cart-'))return cart.submit(key.slice(5),v,formEl)
    const f=state(), d=v.date, i=Number(v.i), qty=Number(v.qty)
    if(d!==undefined&&!validDate(d))return bad()
    if(key==='target'){
      if(policy().risk||!inRange(+v.target))return bad()
      if(policy().infeasible)return preferences()
      if(!policy().eligible&&!v.checked)return toast(t('Confirma los datos o usa el menú sin meta.','Confirm the details or use meals without a goal.'))
      if(v.checked){ctx.d.profile.risk=false;ctx.d.profile.adultConfirmed=true}
      f.prefs??={};f.prefs.target=+v.target;delete f.prefs.reference
      ctx.d.profile.meals=true
      resetDay()
      for(const [day,slots] of Object.entries(f.days||{})){
        if(day>=today())f.days[day]=slots.map(s=>s&&!s.pin?{...s,fitted:-1}:s)
      }
      f.seed=(f.seed||0)+1
      storeDays(schedule(week(),true))
      await save();ctx.go('food')
      return toast(t('Menú y lista de compras actualizados.','Menu and shopping list updated.'))
    }
    if(key==='prefs'){
      const newPrefs={
        noAdded:!!v.noAdded, chicken:!!v.chicken, quick:!!v.quick, hide:!!v.hide, pause:!!v.pause,
        groups:Object.keys(groups).filter(k=>v['group_'+k]),
        avoid:ingredients.filter(item=>v['skip_'+item.id]).map(item=>item.id)
      }
      const old=prefs()
      const change=['noAdded','chicken','quick'].some(k=>newPrefs[k]!==!!old[k]) ||
        newPrefs.avoid.join(',')!==(old.avoid||[]).join(',') || newPrefs.groups.join(',')!==(old.groups||[]).join(',')
      if(old.target)newPrefs.target=old.target
      f.prefs=newPrefs
      if(old.reference&&policy().referenceOnly)f.prefs.reference=old.reference
      if(change){
        for(const [day,slots] of Object.entries(f.days||{})){
          if(day>=today())f.days[day]=slots.map((s,i)=>okSlot(s,i,newPrefs)&&s.pin?s:
            (s?.time?{time:s.time}:null))
        }
        storeDays(schedule(shortWeek(shift,today()),true))
      }
      return lift(t('Preferencias guardadas.','Preferences saved.'))
    }
    if(key==='portion'){
      const s=otherTimes(d)?.[i]
      if(d<today()||!okSlot(s,i,prefs())||s.id!==v.dish||!quarter(qty))return bad()
      storeDays(schedule())
      updates(d,i,{...s,qty,pin:!!v.pin})
      return lift(t('Plato actualizado.','Dish updated.'))
    }
    if(key==='hours'){
      const slots=otherTimes(d)
      if(d<today()||dayNames().some((_,i)=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(v['time'+i])))return bad()
      storeDays({[d]:slots.map((s,i)=>s?{...s,time:v['time'+i]}:null)})
      return lift(t('Horarios guardados.','Schedule saved.'))
    }
    if(key==='stock'){
      const g=Number(v.grams), pack=v.pack?Number(v.pack):null, price=v.price?Number(v.price):null
      if(!foodOf(v.id)||!finite(g)||g>100000||(pack!==null&&(!finite(pack)||pack<=0||pack>100000))||
        (price!==null&&(!finite(price)||price>10000))||((pack===null)!==(price===null)))return bad()
      // Freeze the current menu before stock edits so quantities do not jump while shopping.
      storeDays(offset<0?schedule(shortWeek(shift,today())):schedule())
      ;(f.pantry??={})[v.id]={grams:g,pack,price}
      await save();render();return groceries()
    }
    if(key==='batch'){
      const r=dishOf(v.dish)
      if(!allowed(r,prefs())||!Number.isInteger(qty*4)||qty<0.25||qty>40)return bad()
      storeDays(schedule())
      for(const [id,g] of Object.entries(r.parts)){
        const stock=f.pantry?.[id]
        if(stock)stock.grams=Math.max(0,stock.grams-g*qty)
      }
      ;(f.batches??=[]).push({id:ctx.id(),dish:r.id,date:today(),qty,left:qty})
      await save();render();return showBatches()
    }
    if(key==='reference'||key==='saveRef'){
      if(!policy().referenceOnly||!show())return compareReference()
      const number=Number(v.reference)
      if(!Number.isInteger(number)||number<1||number>100000)return bad()
      if(key==='reference'){
        const plan=planTotals(todayPlan())
        return sheet(t('Ese objetivo necesita revisión','This goal needs review'),form('saveRef',
          '<div class="warn">'+t('No podemos confirmar que esta cantidad sea adecuada. Nunca se usa para ajustar raciones.','We cannot confirm that this amount is appropriate. It never changes serving sizes.')+'</div>'+
          note(t('Menú de hoy','Today’s menu')+' · '+energy(plan.kcal)+' · '+t('Referencia','Reference')+' · '+energy(number))+
          note(t('Menú menos referencia','Menu minus reference')+' · '+num(plan.kcal-number,0)+' kcal')+
          hidden('reference',number)+check('reviewed',t('Entiendo que solo es una comparación pendiente de revisión.','I understand this is only a comparison pending review.')),
          t('Guardar solo para comparar','Save for comparison only')))
      }
      if(!v.reviewed)return toast(t('Confirma que comprendes el alcance.','Please acknowledge the limits.'))
      ;(f.prefs??={}).reference=number
      return lift()
    }
    if(!validDate(d)||d>today())return bad()
    if(key==='pickDish')return eat(d,dishOf(v.dish),1)
    if(key==='pickFood')return single(v.food,d)
    if(!v.id||f.logs?.some(x=>x.id===v.id))return
    let meal={id:v.id,date:d,source:'manual'}
    if(key==='eat'){
      const r=dishOf(v.dish)
      if(!allowed(r,prefs())||!quarter(qty))return bad()
      if(v.slot!==undefined){
        const slot=+v.slot, s=otherTimes(d)[slot]
        if(!okSlot(s,slot,prefs())||s.id!==v.dish||rowsAt(f,d).some(l=>l.slot===slot))return bad()
        meal.slot=slot
      }
      meal={...meal,...product(stats[r.id],qty),dish:r.id,qty,source:edition}
      if(v.batch)meal.batch=v.batch
    } else if(key==='single'){
      const g=Number(v.grams)
      if(!foodOf(v.food)||blocked(v.food,prefs())||!finite(g)||g<0.1||g>10000)return bad()
      meal={...meal,...nutrition({[v.food]:g}),food:v.food,grams:g,source:edition}
    } else if(key==='manual'){
      if(!v.name?.trim()||v.name.length>100)return bad()
      meal.name=v.name.trim()
      for(const k of nutrients){
        const val=v[k]!==undefined&&v[k]!==''?Number(v[k]):null
        if(val!==null&&(!finite(val)||val>100000))return bad()
        meal[k]=val
      }
    } else return
    if(!logMeal(f,meal))return toast(t('Verifica las raciones disponibles y la fecha del lote.','Check available servings and batch date.'))
    if(d===today())storeDays({[d]:todayPlan()})
    return lift(t('Consumo registrado.','Food logged.'))
  }
  function summary(from,to){
    const f=state(), logs=(f.logs||[]).filter(l=>l.date>=from&&l.date<=to)
    if(!logs.length)return t('Alimentación sin registros.','No food records.')
    const days=[...new Set(logs.map(l=>l.date))].sort()
    const complete=days.filter(d=>f.complete?.[d])
    const lines=[t('Alimentación','Nutrition')+' · '+logs.length+' '+t('registros','entries')+' · '+days.length+' '+t('días con datos','days logged')+' · '+complete.length+' '+t('diarios completos','complete days')]
    if(show()){
      const closed=complete.map(d=>total(logs.filter(l=>l.date===d)))
      const logged=total(logs)
      lines.push(t('Total registrado, incluye días parciales','Logged total, including partial days')+' · '+energy(logged.kcal)+' · '+macros(logged))
      if(closed.length)lines.push(t('Promedios diarios solo de diarios completos','Daily means for complete logs only')+' · '+nutrients.map((k,i)=>{
        const measured=closed.filter(x=>finite(x[k]))
        return headings()[i]+' '+(measured.length?quantity(total(measured)[k]/measured.length,k):'—')+' ('+measured.length+'/'+closed.length+')'
      }).join(' · '))
      lines.push(t('Son estimaciones. Un guion indica datos insuficientes.','Estimates only. A dash indicates missing values.'))
    }
    return lines.join('\n')
  }
  return {home,view,action,submit,summary,resetDay}
}
