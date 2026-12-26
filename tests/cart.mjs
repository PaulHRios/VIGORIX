import assert from 'node:assert/strict'
import {createCart} from '../public/pulso/cart.js'
import {shopping,makeWeek} from '../public/pulso/food.js'
import {foods} from '../public/pulso/food-data.js'

let html,toast,stock,detail=0,writes=0,offset=0,en=false
const ctx={
  d:{food:{pantry:{apple:{grams:50}}}},
  e:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;'),
  t:(a,b)=>en?b:a, date:s=>s, num:n=>String(n), icon:n=>n,
  sheet:(title,body)=>{html=title+body},toast:s=>{toast=s},save:async()=>{writes++}
}
const days=()=>Array.from({length:7},(_,i)=>new Date(Date.UTC(2026,1,i+1+offset)).toISOString().slice(0,10))
const pending=[
  {id:'apple',net:180,purchase:200,count:2,cost:4},
  {id:'egg',net:60,purchase:60,count:null,cost:null},
  {id:'bread',net:120,purchase:120,count:null,cost:3},
  {id:'honey',net:0,purchase:0,count:0,cost:0}
]
const sources={
  days,items:d=>pending.slice(0,d.length),partial:d=>d.length===1,
  name:id=>foods[id][en?'en':'es'],stock:id=>{stock=id},detail:()=>detail++
}
let cart=createCart(ctx,sources)
const click=(k,dataset)=>cart.action(k,{dataset})
const check=id=>click('check',{id})
const checked=id=>html.includes('aria-checked="true" data-a="f.cart-check" data-id="'+id+'"')
cart.open()
assert.match(html,/2026-02-01 – 2026-02-07/)
assert.match(html,/3 por comprar/)
assert.match(html,/2 paq. · 200 g/)
assert.doesNotMatch(html,/Miel|undefined|NaN/)
assert.equal(writes,0)
await check('apple')
assert.ok(checked('apple'))
await check('bread')
assert.match(html,/1 por comprar/)
await check('apple')
assert.ok(!checked('apple') && checked('bread'))
assert.deepEqual(ctx.d.food.pantry,{apple:{grams:50}})
cart=createCart(ctx,sources)
cart.open()
assert.ok(checked('bread'))
const platform=Object.getOwnPropertyDescriptor(globalThis,'navigator')
let copied='',shared
try {
  const stub={clipboard:{writeText:async s=>{copied=s}},share:async data=>{shared=data}}
  Object.defineProperty(globalThis,'navigator',{value:stub,configurable:true})
  await click('copy')
  assert.match(copied,/Huevo/)
  assert.doesNotMatch(copied,/Pan integral|Miel|USD|calor/)
  await click('share')
  assert.equal(shared.text,copied)
  stub.share=async()=>{throw {name:'AbortError'}}
  copied=''
  await click('share')
  assert.equal(copied,'')
  delete stub.clipboard
  await click('copy')
  assert.match(html,/textarea/)
  await click('back')
  assert.ok(checked('bread'))
} finally {
  if(platform)Object.defineProperty(globalThis,'navigator',platform)
  else delete globalThis.navigator
}
await click('days',{n:'1'})
assert.match(html,/Lista parcial/)
assert.doesNotMatch(html,/Huevo/)
await check('apple')
assert.match(html,/Lista completa/)
await click('copy')
assert.match(toast,/todos/)
await click('days',{n:'3'})
assert.ok(!checked('apple') && !checked('bread'))
await click('days',{n:'7'})
assert.ok(!checked('apple') && checked('bread'))
offset=7
cart.open()
assert.ok(!checked('bread'))
offset=0
pending[2].net=pending[2].purchase=150
cart.open()
assert.ok(!checked('bread'))
await check('bad-id')
assert.equal(writes,4)
await click('detail')
await click('stock',{id:'apple'})
assert.equal(stock,'apple')
assert.equal(detail,1)
en=true
const integrated=createCart(ctx,{...sources,items:days=>shopping(makeWeek(days),ctx.d.food)})
integrated.open()
assert.match(html,/Shopping list/)
assert.match(html,/left to buy/)
assert.doesNotMatch(html,/NaN|undefined/)
createCart(ctx,{...sources,items:()=>[]}).open()
assert.match(html,/No items to buy/)
assert.doesNotMatch(html,/f.cart-copy/)
console.log('Cart tests passed · dates, quantity changes, pantry, check/uncheck, copy, sharing and empty lists')
