import assert from 'node:assert/strict'
import { create, plan, blocked, substitutions, progressFor, restLeft } from '../public/pulso/training.js'
import { moves, gear, areas, groups } from '../public/pulso/training-data.js'

const equipment=Object.keys(gear)
const get=id=>moves.find(m=>m.id===id)
assert.equal(new Set(moves.map(m=>m.id)).size,moves.length)
for (const m of moves) {
  assert.ok(m.needs.every(k=>equipment.includes(k)) && m.avoid.every(k=>k in areas))
  assert.ok(m.cue.every(Boolean) && m.name.every(Boolean) && m.group in groups)
}
for(const profile of [{pregnancy:true},{age:17},{mobility:'severe'},{avoidAreas:['unknown']}]) {
  assert.ok(blocked(profile))
  assert.deepEqual(plan(profile),[])
}
assert.deepEqual(plan({avoidAreas:['wrist']},{muscle:'chest'})[0].items,[])
assert.ok(plan({level:'balanced',equipment:['dumbbells']},{muscle:'chest'})[0].items.every(m=>!get(m.id).needs.includes('bench')))
assert.deepEqual(plan({}, {days:3}).map(d=>d.group),['push','pull','lower'])
for (const level of ['beginner','balanced','advanced']) {
  for(const eq of [[],['bench'],equipment,['dumbbells']]) {
    for(const zone of Object.keys(areas)) {
      const p={equipment:eq,level,avoidAreas:[zone]}
      for (const r of plan(p,{days:5,minutes:45})) {
        const used=new Set(r.items.map(x=>x.id))
        assert.equal(used.size,r.items.length)
        for (const [idx,item] of r.items.entries()) {
          assert.ok(item.sets>=1 && item.sets<=3)
          for (const m of [get(item.id),...substitutions(p,r,idx)]) {
            assert.ok(m.needs.every(g=>eq.includes(g)) && !m.avoid.includes(zone))
            assert.ok(m.level<={beginner:1,balanced:2,advanced:3}[level])
            if (m.id!==item.id) assert.ok(!used.has(m.id))
          }
        }
      }
    }
  }
}
assert.ok(plan({level:'advanced'}, {},true)[0].items.every(i=>i.sets===1 && get(i.id).level===1))
assert.equal(plan({}, {},true)[0].minutes,10)
assert.deepEqual(plan({},{}),plan({},{}))
const prior={exercise_id:'quads_goblet',reps:12,weight:100,unit:'lb',rpe:6,date:'2026-03-03',sessionId:'z'}
const item={id:'quads_goblet',sets:2,low:8,high:12}
assert.equal(progressFor([prior],item,'kg').load,45.36)
assert.equal(progressFor([prior],item,'kg').mode,'repeat')
assert.equal(progressFor([prior,prior],item,'kg').mode,'ready')
assert.equal(progressFor([prior,{...prior,rpe:9}],item,'kg').mode,'ease')
assert.equal(progressFor([prior],item,'kg','z'),null)

let sid=0, saved='', dialog='', top=false, now=Date.parse('2026-03-04T10:00:00Z')
const original=Date.now
Date.now=()=>now
const ctx={
  d:{profile:{level:'beginner',unit:'kg',equipment,lang:'es'},training:{},obs:[]},
  id:()=>String(++sid), t:(es,en)=>ctx.d.profile.lang==='es'?es:en,
  e:s=>String(s).replaceAll('<','&lt;'), today:()=> '2026-03-04', date:k=>k,
  num:n=>String(n),save:async()=>{saved=JSON.stringify(ctx.d)},sheet:(_,html)=>{dialog=html},
  render:scroll=>{top=scroll}, toast(){},close:()=>{dialog=''},go(){},
  btn:(label,key)=>key+' '+label, row:(_,title,desc,action)=>[title,desc,action].join(' ')
}
let ui=create(ctx)
const tr=()=>ctx.d.training
const click=(key,dataset={})=>ui.action(key,{dataset})
const config=(days=1,minutes=30,muscle='full')=>ui.submit('config',{days,minutes,level:'balanced',muscle,goal:'general'},
  {querySelectorAll:key=>key.includes('equipment')?[{value:'dumbbells'}]:[]})
const resume=()=>{ctx.d=JSON.parse(saved);ui=create(ctx)}
assert.ok(ui.view().includes('t.begin'))
assert.ok(ui.home().includes('t.start'))
assert.ok(!saved)
await click('config')
assert.ok(dialog.includes('t.config'))
await config(4)
assert.ok(ui.view().includes('Día 4'))
await click('day',{index:'1'})
assert.equal(tr().day,1)
await click('favorite')
assert.equal(tr().favorites.length,1)
const cur=tr().favorites[0]
assert.ok(cur.group==='lower')
const alt=substitutions(ctx.d.profile,cur,0)[0]
assert.ok(alt)
await click('choose',{id:alt.id,index:'0'})
assert.equal(tr().edits[1].items[0].id,alt.id)
await click('day',{index:'0'})
await click('day',{index:'1'})
assert.ok(ui.view().includes(alt.name[0]))
await click('load',{index:'0'})
await click('begin')
assert.ok(top && tr().active && tr().active.routine.items[0].id===cur.items[0].id)
assert.ok(ui.view().includes('t.set'))
const token=tr().active.id+'-0-0'
const set={reps:'9',weight:'16',unit:'kg',rpe:'7',token}
await ui.submit('set',{...set,reps:'-2'})
assert.ok(!tr().logs)
await ui.submit('set',set)
await ui.submit('set',set)
assert.equal(tr().logs.length,1)
assert.equal(tr().logs[0].weight,16)
assert.ok(restLeft(tr().active)>0)
resume()
assert.ok(ui.view().includes('Descanso'))
now+=15000
const left=restLeft(tr().active)
await click('pause')
now+=90000
resume()
assert.equal(restLeft(tr().active),left)
await click('resume')
assert.equal(restLeft(tr().active),left)
await click('extend')
assert.equal(restLeft(tr().active),left+30000)
await click('ready')
assert.equal(restLeft(tr().active),0)
await click('undo')
assert.ok(!tr().logs.length && tr().active.setIndex===0)
await ui.submit('set',set)
await click('skip')
await click('undo')
assert.equal(tr().active.setIndex,1)
assert.equal(tr().logs.length,1)
while(tr().active.index<tr().active.routine.items.length) await click('skip')
assert.ok(ui.view().includes('t.commit'))
await click('commit')
assert.ok(!tr().active && tr().history.length===1)
assert.ok(ui.summary('2026-03-04','2026-03-04').includes('16 kg'))
assert.ok(!ui.summary('2026-03-05','2026-03-09').includes('16 kg'))
ctx.d.profile.pregnancy=true
await click('begin')
assert.ok(!tr().active && !ui.view().includes('t.begin'))
await click('manual')
assert.ok(dialog.includes('t.manual'))
await ui.submit('manual',{date:'2026-02-31',exercise:'other',reps:1,weight:'0',unit:'lb'})
assert.equal(tr().logs.length,1)
await ui.submit('manual',{date:'2026-02-25',exercise:'other',reps:1,weight:'0',unit:'lb'})
assert.equal(tr().logs.length,2)
await click('delete',{id:tr().logs[1].id})
assert.equal(tr().logs.length,1)
ctx.d.profile.lang='en'
ctx.d.profile.pregnancy=false
tr().legacy=[{name:'<untrusted>',routine:{items:[{exercise:{variant:'chest_wall'}}]}}]
await click('library')
assert.ok(dialog.includes('&lt;untrusted>') && dialog.includes('Adapt to my profile'))
await click('legacy',{index:'0'})
assert.ok(ui.view().includes('Wall push-up'))
await click('begin')
ctx.d.profile.avoidAreas=['shoulder']
assert.ok(!ui.view().includes('t.set'))
await click('commit')
assert.equal(tr().history.length,1)
Date.now=original
console.log('Training module OK · '+moves.length+' exercises, filters, plans, offline session, safety, backups, report, ES/EN')
