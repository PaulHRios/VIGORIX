// Profile answers stay in a transient draft until the user chooses how to save.
export const healthGoals={
 general:['Observar mi salud','Track my health'],fatloss:['Bajar de peso','Lose weight'],maintenance:['Mantener mi peso','Maintain weight'],gain:['Subir de peso','Gain weight'],hypertrophy:['Ganar músculo','Gain muscle'],recomp:['Recomposición corporal','Body recomposition']
}
export const exerciseOn=d=>d.profile.exerciseEnabled??Boolean(d.training.active||d.training.logs?.length||d.training.favorites?.length)
export const inRange=n=>Number.isInteger(n)&&n>=1500&&n<=4000
export function safetyCheck(t){
 return t('Tengo 20 años o más. No estoy en embarazo, posparto o lactancia ni tengo una dieta médica, antecedentes de trastornos alimentarios o pérdida involuntaria de peso.','I am 20 or older. I am not pregnant, postpartum or nursing and have no prescribed diet, history of eating disorders or unintended weight loss.')
}
export function targetNote(t){
 return t('Es una meta elegida por ti. Una cifra baja puede ser insuficiente, sobre todo si haces trabajo físico. Si tienes dudas, deja la meta en blanco y revísala en consulta.','This is your own goal. A low intake may be inadequate, especially for physical work. If unsure, leave it blank and review with a clinician.')
}
export function starters(ctx,v,step,storage){
 const {e,t,btn,submit,link,icon}=ctx
 const select=(k,opt)=>`<select name="${k}">${Object.entries(opt).map(([key,pair])=>`<option value="${key}" ${v[k]===key?'selected':''}>${t(...pair)}</option>`).join('')}</select>`
 const amount=(name,min,max,step=1)=>`<input type="number" inputmode="${step===1?'numeric':'decimal'}" min="${min}" max="${max}" step="${step}" name="${name}" placeholder="—" value="${e(v[name])}">`
 const check=(k,title,defaultOn=false)=>`<label class="check"><input type="checkbox" name="${k}" ${(v[k]??defaultOn)?'checked':''}>${title}</label>`
 const heading=`<section class="hero start-hero"><div class="kicker">${t('Tu perfil','Your profile')} · ${step}/2</div>
 <h1>${step===1?t('Cuéntame de ti','Tell me about yourself'):t('¿Cuál es tu objetivo?','What’s your goal?')}</h1>
 <p>${step===1?t('Completa solo lo que sepas. Puedes cambiarlo después.','Enter what you know. You can change it later.'):t('Puedes seguir tu salud con o sin un menú semanal.','Track your health with or without weekly meals.')}</p></section>`
 if(step===1)return heading+`<form class="stack" data-f="basics" autocomplete="off">
 <div class="card stack">
  <div class="duo"><label>${t('Peso · kg','Weight · kg')}${amount('weight',20,600,0.01)}</label><label>${t('Estatura · cm','Height · cm')}${amount('height',75,250,0.1)}</label></div>
  ${check('measured',t('Me pesé hoy. Registrar esta medición.','I weighed myself today. Log this reading.'))}
  <div class="duo"><label>${t('Edad · años','Age · years')}${amount('age',18,115)}</label><label>${t('Sexo','Sex')}${select('sex',{'':['Sin indicar','Unspecified'],female:['Femenino','Female'],male:['Masculino','Male'],other:['Otro','Other']})}</label></div>
  <label>${t('¿Cómo es un día habitual?','What is your usual day like?')}${select('activity',{'':['Sin indicar','Unspecified'],low:['Paso mucho tiempo sentado','Mostly seated'],moderate:['Camino con frecuencia','I walk frequently'],high:['Hago trabajo físico','Physical work']})}</label>
 </div>
 ${submit(t('Continuar','Continue'))}
 <p class="muted small line">${icon('shield')}${t('Para adultos. Tus respuestas se quedan en este dispositivo.','For adults. Your answers stay on this device.')}</p>
 <div class="between wrap">${link(t('Explorar sin guardar','Explore without saving'),'guest')}${storage?link(t('Restaurar copia','Restore backup'),'restore'):''}</div></form>`
 return heading+`<form class="stack" data-f="interests" autocomplete="off">
 <div class="card stack">
 <label>${t('Quiero','I want to')}${select('goal',healthGoals)}</label>
 <label>${t('Peso objetivo · kg (opcional)','Goal weight · kg (optional)')}${amount('targetWeight',20,600,0.1)}</label>
 </div>
 <div class="card stack">
 ${check('meals',t('Organizar mis comidas','Plan my meals'),true)}
 <fieldset class="stack meal-options" id="meal-options" ${v.meals===false?'hidden disabled':''}>
 <label>${t('Meta diaria · kcal (opcional)','Daily goal · kcal (optional)')}${amount('target',1500,4000)}</label>
 <div class="stack" id="target-options" ${v.target?'':'hidden'}><small>${t('El generador admite de 1,500 a 4,000 kcal.','Planner range is 1,500 to 4,000 kcal.')} ${targetNote(t)}</small>${check('checked',safetyCheck(t))}<small>${t('Sin confirmar, tendrás recetas sin ajuste de calorías.','Without confirmation, recipes keep their original portions.')}</small></div>
 <details><summary>${t('Preferencias de comida','Meal preferences')}</summary>
 ${check('quick',t('Platillos rápidos','Quick meals'))}${check('chicken',t('Prefiero pollo','Prefer chicken'))}${check('noAdded',t('Sin azúcares añadidos','No added sugars'))}
 </details></fieldset></div>
 ${storage?submit(t('Guardar mi perfil','Save my profile')):''}
 <div class="between wrap">${link(t('Volver','Back'),'backStart')}<button class="link" type="submit" value="temporary">${t('Usar sin guardar','Use without saving')}</button></div>
 </form>`
}
export function populate(d,v,ctx){
 const p=d.profile,meals=!!v.meals
 const weight=+v.weight||null
 Object.assign(p,{age:+v.age||null,height:+v.height||null,sex:v.sex||'',activity:v.activity||'',goal:v.goal||'general',targetWeight:+v.targetWeight||null,
 estimatedWeight:v.measured?null:weight,meals,exerciseEnabled:false,complete:true})
 if(weight&&v.measured){
  const now=new Date()
  d.obs.push({type:'weight',date:ctx.today(),time:now.toTimeString().slice(0,5),sec:now.getSeconds(),id:ctx.id(),status:'ok',value:weight,unit:'kg',source:'manual',estimated:false})
 }
 if(meals){
   const prefs=d.food.prefs={quick:!!v.quick,chicken:!!v.chicken,noAdded:!!v.noAdded}
   if(v.target){
    prefs.target=+v.target
    if(v.checked){p.risk=false;p.adultConfirmed=true}
   }
 }
 return d
}
