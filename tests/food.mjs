import assert from 'node:assert/strict'
import {makeWeek,nutrition,total,allowed,eligibility,shopping,logMeal,undoMeal,create} from '../public/pulso/food.js'
import {foods,dishes,nutrients} from '../public/pulso/food-data.js'
const today=()=> '2026-01-28'
const shift=(key,n)=>new Date(Date.parse(key)+86400000*n).toISOString().slice(0,10)
const date=today(), days=Array.from({length:7},(_,i)=>shift(date,i))
const equals=(a,b)=>assert.ok(Math.abs(a-b)<0.000001,a+' ≠ '+b)
assert.equal(Object.keys(foods).length,34)
assert.equal(Object.keys(dishes).length,32)
for(const r of Object.values(dishes)){
  assert.ok(r.es && r.en && r.stepES && r.stepEN)
  for(const id of Object.keys(r.parts))assert.ok(Object.hasOwn(foods,id))
  const m=nutrition(r.parts)
  for(const k of nutrients.filter(k=>k!=='added')){
    assert.ok(Number.isFinite(m[k]),r.id+' '+k)
    equals(m[k]*2.5,nutrition(r.parts,2.5)[k])
  }
}
equals(nutrition({chicken:86,rice:195}).kcal,142+216)
equals(nutrition({chicken:86,rice:195}).protein,27+5)
equals(nutrition({cheese:28}).sodium,176)
equals(nutrition({honey:21}).added,17)
assert.equal(nutrition({yogurt:227}).added,null)
assert.equal(total([]).kcal,null)
assert.equal(total([{kcal:100},{kcal:null}]).kcal,null)
const base=makeWeek(days)
assert.deepEqual(base,makeWeek(days,{prefs:{reference:100}}))
assert.ok(new Set(Object.values(base).flat().map(s=>s.id)).size>=21)
for(const goal of ['gain','strength','fatloss','hypertrophy','endurance','recomp']){
  assert.notDeepEqual(makeWeek(days,{},goal),base)
  assert.deepEqual(makeWeek(days,{prefs:{reference:1500}},goal),makeWeek(days,{},goal))
}
const p={noAdded:true,avoid:['chicken','cheese','yogurt','beef','peanut','almond']}
const strict=makeWeek(days,{prefs:p,days:base,seed:7},'fatloss',date,true)
for(const s of Object.values(strict).flat()){
  assert.ok(allowed(dishes[s.id],p))
  assert.equal(nutrition(dishes[s.id].parts).added,0)
}
const denied=makeWeek(days,{prefs:{avoid:Object.keys(foods)}})
assert.ok(Object.values(denied).flat().every(x=>x===null))
const pin={id:'sierra',qty:1.5,pin:true,time:'14:00'}
const frozen={days:{[date]:[null,pin]}}
assert.deepEqual(makeWeek(days,frozen,'gain','',true)[date][1],pin)
assert.notEqual(makeWeek(days,{...frozen,prefs:p})[date][1]?.id,pin.id)
const stock={chicken:{grams:200,pack:100,price:4.25}}
const cart=shopping({[date]:[null,{id:'sierra',qty:4}]},{pantry:stock})
const chicken=cart.find(x=>x.id==='chicken')
assert.deepEqual(chicken,{id:'chicken',need:580,grams:200,net:380,count:4,purchase:400,cost:17})
assert.equal(cart.find(x=>x.id==='oil').cost,null)
const f={batches:[{id:'s',date,dish:'sierra',qty:3,left:3}]}
const entry={id:'a',date,dish:'sierra',batch:'s',qty:0.5,slot:1}
assert.ok(logMeal(f,entry))
assert.ok(!logMeal(f,entry))
assert.equal(f.batches[0].left,2.5)
assert.ok(!logMeal(f,{...entry,id:'b',qty:3}))
assert.equal(shopping({[date]:[null,pin]},f).length,0)
assert.ok(undoMeal(f,'a'))
assert.ok(!undoMeal(f,'a'))
assert.equal(f.batches[0].left,3)
const profile={age:32,lang:'es',height:170,sex:'male',activity:'high',risk:false,goal:'general',estimatedWeight:72}
const wt={type:'weight',date,value:73}
const d={profile,obs:[],food:{}}
assert.equal(eligibility(d,date,shift).status,'missing_data')
d.obs.push({...wt,estimated:true},{...wt,status:'review'},{...wt,date:shift(date,-31)})
assert.equal(eligibility(d,date,shift).referenceOnly,false)
d.obs.push(wt)
assert.equal(eligibility(d,date,shift).referenceOnly,true)
assert.equal(eligibility(d,date,shift).autoAdjust,false)
for(const safety of [{risk:true},{risk:null},{pregnancy:true},{targetWeight:40},{age:19}]){
  assert.equal(eligibility({...d,profile:{...profile,...safety}},date,shift).referenceOnly,false)
}
let dialog='', msg='', saves=0
const ctx={d,today,shift,date:key=>key,t:(s,en)=>d.profile.lang==='es'?s:en,e:s=>String(s).replaceAll('<','&lt;'),btn:(s,k)=>s+k,row:(ic,h,desc,k)=>h+' '+desc+' '+k,icon:s=>s,num:(n,i)=>n.toFixed(i),
  sheet:(title,html)=>{dialog=title+html},toast:s=>{msg=s},id:()=>'token',save:async()=>{saves++},render:()=>{},close:()=>{dialog=''}}
const app=create(ctx)
const act=(key,dataset={})=>app.action(key,{dataset})
assert.match(app.view(),/Menú sugerido/)
assert.ok(!d.food.logs&&!d.food.days,'view must not create a plan or dietary log')
await act('add');assert.match(dialog,/Registrar comida/)
await act('dish1');assert.match(dialog,/Comí esto/)
await act('eat',{date,i:'1'});assert.match(dialog,/Confirmar consumo/)
const dish=base[date][1].id
await app.submit('batch',{dish,qty:3})
const values={id:'food1',dish,qty:'0.5',date,slot:'1',batch:'token'}
await app.submit('eat',values)
await app.submit('eat',values)
assert.equal(d.food.logs.length,1)
assert.equal(d.food.batches[0].left,2.5)
assert.ok(app.summary(date,date).includes('kcal'))
await act('undo',{id:'food1'})
assert.equal(d.food.batches[0].left,3)
assert.equal(d.food.logs.length,0)
await app.submit('manual',{id:'manual1',date,name:'<private>',kcal:'888'})
assert.equal(d.food.logs[0].protein,null)
assert.doesNotMatch(app.summary(date,date),/private/)
await act('done',{date})
assert.equal(d.food.complete[date],true)
await app.submit('single',{id:'single1',date,food:'egg',grams:'50'})
assert.ok(!d.food.complete[date])
await app.submit('reference',{reference:'1500'})
assert.equal(d.food.prefs?.reference,undefined)
await app.submit('saveRef',{reference:'1500',reviewed:'on'})
assert.equal(d.food.prefs.reference,1500)
assert.match(app.view(),/referencia en revisión/)
await app.submit('prefs',{noAdded:'on',skip_chicken:'on'})
assert.equal(d.food.logs.length,2)
for(const s of Object.values(d.food.days).flat())assert.ok(allowed(dishes[s.id],d.food.prefs))
d.profile.risk=true
assert.doesNotMatch(app.view()+app.summary(date,date),/kcal/)
await app.submit('saveRef',{reference:'500',reviewed:'on'})
assert.notEqual(d.food.prefs.reference,500)
d.profile.risk=false
d.profile.lang='en'
assert.match(app.view(),/Suggested menu/)
for(const key of ['week','prefs','reference','batches','shop','catalog','hours','review','add','dish0','dish1','dish2','dish3']){
  await act(key)
  assert.doesNotMatch(dialog,/undefined|NaN/)
}
assert.ok(saves>5)
console.log('Food tests passed, 34 traceable ingredients, 32 recipes, estimates, restrictions, menus, diary, stock, privacy and safety.')

const {firstWeek}=await import('../public/pulso/food.js')
const {populate,exerciseOn,starters}=await import('../public/pulso/start.js')
const empty=()=>({profile:{lang:'es'},obs:[],food:{},training:{}})
const fresh=populate(empty(),{},ctx)
assert.equal(exerciseOn(fresh),false)
assert.equal(fresh.obs.length,0)
assert.equal(fresh.profile.height,null)
assert.equal(fresh.profile.age,null)
assert.equal(fresh.profile.sex,'')
assert.doesNotMatch(starters({...ctx,link:(s)=>s,submit:(s)=>s},{},1,true),/workout|training|gym|entrena|ejercicio/i)
const answers={age:33,sex:'female',height:171,weight:74,meals:true,goal:'maintenance',target:'2100',checked:true}
const manual=populate(empty(),answers,ctx)
assert.equal(manual.obs.length,0)
assert.equal(manual.profile.estimatedWeight,74)
assert.equal(eligibility(manual,date,shift).budget,2100)
assert.equal(populate(empty(),{...answers,measured:true},ctx).obs[0].value,74)
for(const edit of [{target:'800'},{age:19},{targetWeight:41},{checked:false},{meals:false}]){
 const d=populate(empty(),{...answers,...edit},ctx)
 assert.equal(eligibility(d,date,shift).budget,null)
}
firstWeek(manual,date,shift)
assert.equal(Object.keys(manual.food.days).length,7)
const self=create({...ctx,d:manual,go:()=>{}})
assert.match(self.view(),/2100/)
const oldCart=shopping(manual.food.days,manual.food)
await self.submit('target',{target:'2400'})
assert.notDeepEqual(shopping(manual.food.days,manual.food),oldCart)
assert.equal(manual.food.prefs.target,2400)
assert.equal(manual.food.logs,undefined)
const kcal=slots=>slots.reduce((sum,s)=>sum+nutrition(dishes[s.id].parts,s.qty).kcal,0)
for(const day of Object.values(manual.food.days))assert.ok(Math.abs(kcal(day)-2400)<50)
await self.action('clearTarget')
assert.equal(eligibility(manual,date,shift).budget,null)
for(let seed=0;seed<30;seed++){
 const plan=makeWeek(days,{prefs:{noAdded:true,chicken:true,quick:true},seed},'fatloss','',true,1500)
 for(const day of Object.values(plan)){
  assert.ok(Math.abs(kcal(day)-1500)<50)
  assert.ok(day.every(s=>nutrition(dishes[s.id].parts).added===0))
 }
}
console.log('Optional profile, no default workout, meal budgets, shopping and lower-range portions passed')
