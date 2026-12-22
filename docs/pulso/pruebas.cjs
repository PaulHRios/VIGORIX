const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync('public/pulso/index.html','utf8').split('<script>')[1].split('</script>')[0];
const store={};
function stub(id){if(!store[id])store[id]={innerHTML:'',textContent:'',showModal(){this.open=true},close(){this.open=false},classList:{add(){},remove(){}},querySelector:stub,focus(){}};return store[id]}
const ctx=vm.createContext({document:{querySelector:stub,addEventListener(){}}, window:{scrollTo(){}},setTimeout:()=>{},clearTimeout:()=>{}});
vm.runInContext(script,ctx);const run=src=>vm.runInContext(src,ctx); const click=async id=>await run('handle("'+id+'")');
(async()=>{
assert.equal(run('avg()'),'117.5/73.5');
for(const k of ['settings','plus','health','weight','sleep','pulse','labs','table','help','close','home','measure','first','saveBP'])await click(k);
assert.equal(run('s.n'),27);assert.match(stub('#modal').innerHTML,/Entre lecturas/);
await click('close');await click('measure');assert.match(stub('#modal').innerHTML,/Entre lecturas/);
await click('second');await click('saveBP');assert.equal(run('s.n'),28);assert.equal(run('avg()'),'117.6/73.6');
for(let i=1;i<=7;i++){run('s.include=['+[1,2,4].map(m=>Boolean(m&i))+']');await click('report');await click('preview'); const out=stub('#copytext').textContent;assert.equal(out.includes('mmHg'),Boolean(i&1));assert.equal(out.includes('Sueño'),Boolean(i&2));assert.equal(out.includes('lpm'),Boolean(i&4));await click('doctor');assert(!stub('#copytext').textContent.includes('90 palabras'));await click('close')}
await click('reset');await click('shift');await click('shiftApply');assert.equal(run('duration()'),15);
await click('food');await click('goals');await click('goal2');assert.match(stub('#screen').innerHTML,/Ganar músculo/);await click('shop');await click('swap');await click('alt');await click('shop');assert.match(stub('#modal').innerHTML,/tortillas/);await click('close');await click('eat');assert(run('s.eaten'));await click('eat');assert(!run('s.eaten'));
await click('gym');await click('session');await click('set');await click('gym');await click('session');await click('set');assert.match(stub('#modal').innerHTML,/Sesión completada/);await click('restart');await click('dur0');assert.equal(run('duration()'),35);
for(const [k,n] of Object.entries({sleep:411,weight:82.1,pulse:64})){assert.equal(run('nums.'+k+'.slice().sort((a,b)=>a-b)[3]'),n)}
assert(!/fetch\(|localStorage|XMLHttpRequest|sessionStorage|indexedDB|WebSocket|sendBeacon|<input|<form/i.test(script))
console.log('OK · flows, medians, report combinations, sample-only memory')
})().catch(e=>{console.error(e);process.exit(1)});
