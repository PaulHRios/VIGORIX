import {best1RM} from '../src/utils/strength.js'
import {encodeRoutine,decodeRoutine} from '../src/utils/shareCodec.js'
import assert from 'node:assert/strict'
import {readFile,access} from 'node:fs/promises'
import vm from 'node:vm'
import {keys,seal,openVault,parse,uid} from '../public/pulso/vault.js'
import {prepare,legacy,merge,undo} from '../public/pulso/transfer.js'
import {build,pdf} from '../public/pulso/reports.js'

const d={version:1,profile:{lang:'es',name:'LOCAL-ONLY'},health:{campaigns:[{start:'2025-02-01'}]},obs:[],food:{},training:{},imports:[]}
const from='2025-02-01',to='2025-02-07'
const shift=(s,n)=>new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10)
const ctx={t:(a,b)=>a,shift,num:n=>String(Math.round(n*10)/10),d}
for(let i=0;i<28;i++){
 d.obs.push({type:'bp',date:shift(from,Math.floor(i/4)),time:['08:00','08:02','19:01','19:03'][i%4],value:i%2?119:116,dia:i%2?78:74,notes:'PRIVATE'})
}
const report=()=>build(ctx,{},['bp'],from,to)
assert.match(report().text,/117.5\/76 mmHg/)
assert.match(report().text,/28\/28 · 14\/14/)
d.obs.at(-1).status='review'
assert.match(report().text,/27\/28 · 13\/14/)
d.obs.push({type:'lab',name:'TEST-LAB',op:'<',ref:'≤42',value:20,date:to,time:'08:00',unit:'mg/L'})
assert.doesNotMatch(report().text,/TEST-LAB|2025-|LOCAL-ONLY|PRIVATE/)
const consult=build(ctx,{},['bp','lab'],from,to,true)
assert.match(consult.content,/<20 mg\/L/)
assert.match(consult.text,/2025-02-01/)
const binary=await pdf(consult.text+'\n'.repeat(120),'es').text()
assert.ok(binary.startsWith('%PDF-1.4'))
assert.ok(binary.endsWith('%%EOF\n'))
assert.match(binary,/\/Count [3-5]/)
assert.equal(pdf('測定','es'),null)

const old=legacy({body:[{id:'b1',weight:180,unit:'lb',measured_at:'2025-02-03T22:15:00Z'}],logs:[{weight:15,unit:'kg',logged_at:'2025-02-01T06:00:00Z',reps:8}],profile:{age:36}})
const pack=prepare(d,old)
assert.equal(pack.total,2)
merge(d,pack,'VIGORIX',to,true)
assert.equal(prepare(d,old).duplicate,2)
assert.equal(d.profile.age,36)
assert.equal(d.obs.at(-1).value,180*0.45359237)
d.obs.at(-1).revisions=[{value:80}]
undo(d,d.imports[0])
assert.equal(d.obs.length,30)
assert.equal(d.training.logs.length,0)
assert.equal(d.profile.age,undefined)
const p={date:to,time:'06:30',type:'hr',start:to+'T06:30:00Z',value:51,source:'apple',context:'unknown',externalId:'pulse-unknown'}
d.obs.push(p)
const next=prepare(d,{obs:[{...p,context:'asleep',externalId:'pulse-asleep'},{type:'sleep',date:to,time:'07:00',source:'apple',externalId:'night-7',start:to+'T01:00:00Z',end:to+'T07:00:00Z',value:360}]})
assert.equal(next.conflicts,1)
assert.equal(next.total,1)
merge(d,next,'Apple',to,false)
assert.match(build(ctx,{},['hr','sleep'],from,to).text,/durante sueño/)
assert.doesNotMatch(build(ctx,{},['hr'],from,to).text,/durante sueño/)
const pass=uid(),token=await keys(pass),box=await seal(JSON.stringify(d),token)
assert.ok(!JSON.stringify(box).includes('LOCAL-ONLY'))
assert.notEqual(box.iv,(await seal(JSON.stringify(d),token)).iv)
assert.deepEqual((await openVault(box,pass)).data,parse(JSON.stringify(d)))
await assert.rejects(openVault(box,uid()))
await assert.rejects(openVault({...box,rev:uid()},pass))
assert.throws(()=>parse('{"__proto__":{}}'))

const base=new URL('../public/pulso/',import.meta.url)
const sw=await readFile(new URL('sw.js',base),'utf8'),handlers={}
const scope='https://example.org/VIGORIX/pulso/'
let requests
vm.runInNewContext(sw,{URL,Request,self:{registration:{scope},addEventListener(k,h){handlers[k]=h}},caches:{open:async()=>({addAll(list){requests=list}})}})
let ready
handlers.install({waitUntil(task){ready=task}})
await ready
for(const r of requests){
 assert.ok(r.url.startsWith(scope))
 await access(new URL(r.url.slice(scope.length),base))
}
for(const path of ['https://example.org/api/pulso/status',scope+'private.json',scope+'?other']){
 handlers.fetch({request:new Request(path),respondWith(){assert.fail('Cache must ignore non-app data')}})
}
console.log('Pulso · reports, PDF, migration, sleep cross-reference, vault and offline assets passed')

const set=best1RM([{weight:95,reps:5,unit:'kg'},{weight:100,reps:5,unit:'lb'}])
assert.equal(set.set.unit,'kg')
const shared=decodeRoutine(encodeRoutine('Test',{profile:{age:99},exercises:[{id:1,conditions:['A'],notes:'PRIVATE'}]}))
assert.deepEqual(shared,{name:'Test',routine:{exercises:[{id:1}]}})
