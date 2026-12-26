// No sockets, no credentials, no disk database, no provider.
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {randomUUID} from 'node:crypto'
import {config,ledger,analyze,extract,handler} from './pulso.mjs'
const env={
  PULSO_ORIGIN:'http://127.0.0.1:8787',PULSO_MODEL:'gpt-example',PULSO_EFFORT:'high',
  PULSO_TOKEN:'a'.repeat(50),OPENAI_API_KEY:'x'.repeat(50),
  PULSO_MONTHLY_CENTS:100,PULSO_REQUEST_CENTS:50,PULSO_INPUT_CENTS_PER_M:100,
  PULSO_OUTPUT_CENTS_PER_M:300,PULSO_DB:'/var/private/example.db'
}
const cfg=config(env)
for(const option of [{PULSO_ORIGIN:'https://test.github.io'},{PULSO_ORIGIN:'http://localhost:9000'},{PULSO_DB:'file.db'},
  {PULSO_MODEL:'bad model'},{PULSO_TOKEN:'short'},{PULSO_TOKEN:env.OPENAI_API_KEY},{PULSO_MONTHLY_CENTS:0}])assert.throws(()=>config({...env,...option}))
const report='PULSO / 1\n7 días\nPresión arterial · media 118.5/75 mmHg · 12 lecturas · 6 pares · 0 excluidas\nPulso en reposo · mediana 63 bpm · 5/7 días · Apple\nNo enviar esta nota ni este nombre\nDetalle\nPeso · 85 kg'
assert.deepEqual(Object.values(extract(report)),report.split('\n').slice(1,4))
for(const sensitive of ['name: Example','persona@example.org','https://example.org','123-456-7890','2026-12-29','<script>']){
  assert.throws(()=>extract(report+'\n'+sensitive))
}
const cases=[
 'Sueño · mediana 436 min · 4/7 días · Apple',
 'Minimum heart rate during sleep · 50 bpm · Day 3 · Apple',
 'Día 3 · VO₂ max 41 mL/kg/min · estimado · VIGORIX',
 'Fuerza · 3 días con registro · 14 series · RPE medio 7.5 (12/14).',
 'Resting heart rate · median 59 bpm · 3/7 days · Manual',
 'Alimentación · 4 registros · 2 días con datos · 1 diarios completos',
 'Blood pressure · mean 115/70 mmHg · 26 readings · 13 pairs · 0 excluded',
 'Energía activa · mediana 500 kcal · 7/7 días · Apple'
]
for(const s of cases){
  try{assert.equal(extract('PULSO / 1\n'+s).m0,s)}
  catch{throw Error('Missed aggregate '+s)}
}
const body=()=>({report,lang:'es',id:randomUUID(),consent:true})
let sent=0,output={metric:'m1',topic:'timing'}
async function send(url,options){
  sent++
  assert.equal(url,'https://api.openai.com/v1/responses')
  const q=JSON.parse(options.body)
  assert.equal(q.store,false)
  assert.equal(q.text.format.type,'json_schema')
  assert.equal(q.reasoning.effort,'high')
  assert.ok(!q.input.includes('nombre')&&!q.input.includes('85 kg'))
  return {ok:true,json:async()=>({status:'completed',usage:{input_tokens:920,output_tokens:640},
    output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(output)}]}]})}
}
const db=ledger(':memory:')
const handle=handler(cfg,db,send)
const headers={host:cfg.host,origin:cfg.origin,authorization:'Bearer '+env.PULSO_TOKEN,'content-type':'application/json','sec-fetch-site':'same-origin'}
async function call(url,method,payload={},override={}){
  const req=Object.assign(Readable.from([Buffer.from(JSON.stringify(payload))]),{headers:{...headers,...override},url,method})
  const res={setHeader(){},writeHead(status){this.status=status},end(value){this.body=String(value)}}
  await handle(req,res)
  return res
}
const post=(payload,override)=>call('/api/pulso/analyze','POST',payload,override)
const status=()=>call('/api/pulso/status','GET',{}, {origin:undefined})
assert.deepEqual(JSON.parse((await status()).body),{model:cfg.model,effort:'high',maxRequestCents:50,remainingCents:100})
assert.equal((await call('/pulso/','GET')).status,200)
for(const u of ['/pulso/../server/pulso.mjs','/pulso/%2e%2e/.env','/.env','/pulso/index.html?data=1'])assert.equal((await call(u,'GET')).status,404)
assert.equal((await post(body(),{origin:'https://malformed.example'})).status,403)
assert.equal((await post(body(),{authorization:''})).status,401)
assert.equal((await post(body(),{'content-type':'text/plain'})).status,415)
assert.equal((await post({...body(),consent:false})).status,403)
assert.equal((await post({...body(),report:'X'.repeat(17000)})).status,413)
assert.equal((await post({...body(),name:'secret'})).status,400)
assert.equal(sent,0)
const request=body()
const result=await post(request)
assert.equal(result.status,200)
const text=JSON.parse(result.body).text
assert.ok(text.includes('118.5/75 mmHg')&&text.split(/\s+/).length<=90)
assert.equal((await post(request)).status,409)
assert.equal(sent,1)
assert.equal(JSON.parse((await status()).body).remainingCents,99)
output={metric:'m1',topic:'review',newValue:500}
assert.equal((await post(body())).status,502)
output={metric:'m777',topic:'imagined'}
assert.equal((await post(body())).status,502)
assert.equal((await post(body())).status,429)
assert.equal(sent,3)
db.close()
const failDb=ledger(':memory:')
const fail=()=>analyze({cfg,body:body(),db:failDb,send:async()=>{throw Error('network unavailable')}})
await assert.rejects(fail,{code:502})
await assert.rejects(fail,{code:502})
await assert.rejects(fail,{code:402})
assert.equal(failDb.balance(cfg,Date.now()),0)
failDb.close()
console.log('Private server tests passed offline.')
