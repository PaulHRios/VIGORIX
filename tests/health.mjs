import assert from 'node:assert/strict'
import {create, bpStats, sleepSpans, compareDaily, chartPeriods,series} from '../public/pulso/health.js'

// All examples are synthetic. No external services, database or patient records.
const today='2026-03-10'
function shifted(by) {
  const dt=new Date(today+'T12:00:00Z')
  dt.setUTCDate(dt.getUTCDate()+by)
  return dt.toISOString().slice(0,10)
}
function exampleWeek() {
  return Array.from({length:28},(_,i)=>({
    type:'bp',id:`bp-${i}`,value:i<4?126:119,dia:i<4?82:75,
    date:shifted(Math.floor(i/4)-6),time:['07:00','07:01','20:00','20:01'][i%4],
    note:'DO-NOT-EXPORT',status:'ok',unit:'mmHg',source:'manual'
  }))
}
const week=exampleWeek()
const full=bpStats(week,shifted(-6),today)
assert.equal(full.total,28)
assert.equal(full.scheduled,28)
assert.equal(full.sessions,14)
assert.equal(full.quick,0)
assert.equal(full.sys,120)
assert.equal(full.dia,76)
assert.equal(bpStats([...week,...week],shifted(-6),today).total,28)
assert.equal(bpStats(week,shifted(-5),today).sys,119)
const partial=week.slice(1).concat([{...week[1],id:'extra',slot:'extra'}, {...week[3],id:'extra2'}, {...week[5],id:'skip',status:'review'}])
const incomplete=bpStats(partial,shifted(-6),today)
assert.deepEqual([incomplete.total,incomplete.scheduled,incomplete.extra,incomplete.excluded.length,incomplete.sessions],[29,27,2,1,13])
assert.equal(bpStats([{...week[0],sec:20},week[1]],shifted(-6),today).quick,1)
assert.equal(bpStats([{...week[0],dia:222}],shifted(-6),today).sys,null)
assert.equal(bpStats([{...week[0],value:210}],shifted(-6),today).sys,210)
assert.equal(bpStats([],today,today).dia,null)
const days=Object.fromEntries(Array.from({length:43},(_,i)=>[shifted(-i),i===0?1000:i<=7?80:i<=14?72:64]))
const c=compareDaily(days,today)
assert.equal(c.delta,16)
assert.equal(c.current.n,7)
assert.equal(c.reference.n,28)
assert.equal(c.repeated,true)
assert.equal(compareDaily({...days,[shifted(-1)]:null,[shifted(-2)]:null,[shifted(-3)]:null,[shifted(-4)]:null},today).delta,null)
assert.equal(compareDaily({},today).repeated,false)
const decade=chartPeriods({'2016-03-31':1,'2016-04-01':42,'2016-04-20':48,'2026-03-11':33},today,3650)
assert.equal(decade.length,120)
assert.deepEqual(decade[0],{key:'2016-04',value:45,n:2})
assert.equal(decade.at(-1).value,null)
assert.equal(chartPeriods(days,today,365).length,12)
assert.equal(chartPeriods(days,today,7)[0].key,shifted(-6))
const night={type:'sleep',value:360,date:today,time:'07:00',source:'Apple',unit:'min',
  intervals:[['2026-03-09T23:00Z','2026-03-10T03:00Z'],['2026-03-10T05:00Z','2026-03-10T07:00Z']]}
assert.equal(sleepSpans([night,{...night,intervals:[['2026-03-10T01:00Z','2026-03-10T03:00Z']]}]).length,2)
assert.deepEqual(sleepSpans([{...night,status:'review'}]),[])
assert.equal(series([night,night,...week],'sleep')[today],360)
assert.equal(series([{type:'hr',value:84,date:today},{type:'hr',value:62,date:today},
  {type:'hr',value:33,date:today,status:'review'},night],'hr')[today],62)
assert.equal(series([{type:'rest',value:61,date:today},{type:'rest',value:67,date:today},
  {type:'rest',value:91,date:today,estimated:true},night],'rest')[today],64)
function fixture() {
  let last='',toasted='',saves=0,i=0
  const e=s=>String(s??'').replaceAll('<','&lt;').replaceAll('"','&quot;')
  const ctx={
    d:{profile:{lang:'es',unit:'kg'},health:{},obs:[]},today:()=>today,e,t:(es,en)=>ctx.d.profile.lang==='es'?es:en,
    btn:(txt,k)=>`<button data-a="${k}">${e(txt)}</button>`,row:(_,name,txt)=>e(name)+' '+e(txt),
    sheet:(title,html)=>{last=`${title} ${html}`},date:k=>k,icon:()=>'',id:()=>String(i++),
    save:async()=>{saves++},render:()=>{},close:()=>{},toast:txt=>{toasted=txt}
  }
  return {ctx,h:create(ctx),html:()=>last,msg:()=>toasted,n:()=>saves}
}
const {h,ctx,html,msg,n}=fixture()
assert.equal(h.bp(),null)
assert.match(h.view(),/<h1>Salud/)
await h.action('help')
assert.match(html(),/911/)
const plan={start:shifted(-6),arm:'left',am:'07:00',pm:'19:00'}
await h.submit('setup',{...plan,am:'14:00'})
assert.equal(h.bp(),null)
await h.submit('setup',plan)
assert.equal(h.bp().end,today)
await h.submit('setup',plan)
assert.equal(ctx.d.health.campaigns.length,1)
ctx.d.obs=week
assert.equal(h.bp().dia,76)
assert.match(h.summary(shifted(-6),today),/120\/76/)
assert.doesNotMatch(h.summary(shifted(-6),today),/DO-NOT-EXPORT/)
assert.doesNotMatch(h.summary(today,today),/28/)
await h.action('week',{dataset:{id:h.bp().id}})
assert.match(html(),/120\/76/)
assert.match(html(),/3360/)
assert.match(h.home(),/Semana completa/)
assert.match(h.home(),/Mañana 2\/2 · Noche 2\/2/)
await h.action('bpchart',{dataset:{span:'3650'}})
assert.match(html(),/120\/76 mmHg · n=28/)
ctx.d.obs=[{...week[24],value:135,dia:85},{...week[25],value:131,dia:81},
  {...week[26],value:119,dia:74},{...week[27],status:'review'}]
assert.match(h.home(),/Mañana 2\/2 · Noche 1\/2/)
assert.match(h.summary(today,today),/Mañana 133\/83 \(n=2\) · Noche 119\/74 \(n=1\)/)
assert.match(h.summary(today,today),/Media 128\/80 mmHg · n=3/)
ctx.d.obs=week
await h.action('log')
assert.match(html(),/Siguiente/)
ctx.d.obs=[]
const record=(type,value,...overrides)=>h.submit('record',Object.assign({type,date:shifted(-2),time:'12:31',value},...overrides))
await record('bp',80,{dia:120})
assert.equal(ctx.d.obs.length,0)
assert.match(msg(),/Revisa/)
await record('bp',128,{dia:74,pulse:63,note:'<img src=x>'})
assert.equal(h.bp().scheduled,1)
const first=ctx.d.obs[0]
await h.action('edit',{dataset:{id:first.id}})
assert.doesNotMatch(html(),/<img/)
await record('bp',126,{id:first.id,dia:78})
assert.equal(ctx.d.obs[0].revisions[0].value,128)
assert.equal(ctx.d.obs[0].pulse,undefined)
await h.action('remove',{dataset:{id:first.id}})
assert.equal(h.bp().scheduled,0)
await h.action('rest')
assert.equal(ctx.d.health.timer.kind,'rest')
const current={live:'1',dia:74}
await record('bp',128,current)
assert.equal(h.bp().total,0)
ctx.d.health.timer.end=Date.now()-500
await record('bp',128,current)
assert.equal(h.bp().total,1)
assert.equal(ctx.d.health.timer.kind,'second')
const reopened=create({...ctx,d:structuredClone(ctx.d)})
assert.match(reopened.home(),/Segunda toma/)
await record('bp',122,current)
assert.equal(h.bp().total,1)
ctx.d.health.timer.end=Date.now()-500
await record('bp',122,current)
assert.equal(h.bp().total,2)
assert.equal(h.bp().sessions,1)
assert.equal(ctx.d.health.timer,undefined)
await record('weight',150,{unit:'lb'})
assert.equal(ctx.d.obs.at(-1).value,150*.45359237)
await record('waist',30,{unit:'in'})
assert.equal(ctx.d.obs.at(-1).value,30*2.54)
await record('weight',80,{unit:'kg',estimated:'on'})
assert.equal(ctx.d.obs.at(-1).estimated,true)
await record('lab',100,{unit:'mg/dL',name:'Test',ref:'90–110',op:'<'})
await h.action('details-lab')
assert.match(html(),/&lt;100/)
assert.doesNotMatch(html(),/viewBox/)
ctx.d.obs.push(night,{type:'hr',date:today,time:'05:13',value:55,unit:'bpm',start:'2026-03-10T05:13Z',id:'hr1'},
  {type:'hr',date:today,time:'04:13',value:53,unit:'bpm',start:'2026-03-10T04:13Z',id:'hr2'})
await h.action('pulse')
assert.match(html(),/Al dormir/)
assert.match(html(),/Contexto desconocido/)
await record('strength',8,{exercise:'A',context:'B',load:12,effort:8})
await record('walk',11,{route:'C',effort:6})
await record('steps',0)
await record('energy',100)
await record('rest',60)
await record('vo2',44)
ctx.d.profile.lang='en'
assert.match(h.view(),/<h1>Health/)
for(const type of ['bp','sleep','hr','rest','weight','waist','vo2','lab','strength','walk','steps','energy']) {
  await h.action('new-'+type)
  assert.match(html(),/data-f="h.record"/)
  await h.action('details-'+type)
  assert.doesNotMatch(html(),/NaN|undefined|\[object Object\]/)
}
assert(n()>8)
console.log('Health checks passed: BP series, clocks, coverage, trends, units, histories, sleep intervals, reports and bilingual views.')

