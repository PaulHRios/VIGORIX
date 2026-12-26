// Dedicated worker import. No DOM, network, external DTD resolution or XML tree.
// Throw codes only. Never send a parser excerpt or the original filename to the UI.
import { sax } from './sax.js'
const MiB = 2**20
const LIMITS = { zip:1024*MiB, xml:512*MiB, json:8*MiB, index:8*MiB, rows:20000, samples:800000, names:512 }
const fail = (code='FORMAT')=>{throw new Error(code)}
const check = (ok,code)=>{if(!ok)fail(code)}
const limited = n=>check(n,'LIMIT')
const decode = bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes)
const read = async (file,offset,n)=>new DataView(await file.slice(offset,offset+n).arrayBuffer())
const u32 = (dv,i)=>dv.getUint32(i,true)
const u16 = (dv,i)=>dv.getUint16(i,true)
const crcTable = Uint32Array.from({length:256},(_,v)=>{
  for(let i=0;i<8;i++) v=(v&1) ? 0xedb88320^(v>>>1) : v>>>1
  return v
})
function crc32(crc,bytes) {
  for(let i=0;i<bytes.length;i++) crc=crcTable[(crc^bytes[i])&255]^(crc>>>8)
  return crc
}

// Classic single-disk ZIP. Locate one export.xml (English or Spanish) in the central directory.
// No extraction to disk, no local-file scanning, no nested archive recursion.
async function zipEntry(file) {
  const endSize=Math.min(file.size,65535+22)
  const tail=await read(file,file.size-endSize,endSize)
  let end=endSize-22
  while(end>=0 && (u32(tail,end)!==0x06054b50 || end+22+u16(tail,end+20)!==endSize)) end--
  check(end>=0 && u32(tail,end+4)===0,'ZIP')
  const count=u16(tail,end+10), length=u32(tail,end+12), pos=u32(tail,end+16)
  check(count>0 && count<65535 && count===u16(tail,end+8) && pos+length===file.size-endSize+end,'ZIP')
  limited(length<=LIMITS.index)
  const directory=await read(file,pos,length)
  let offset=0, entry
  for(let i=0;i<count;i++) {
    check(offset+46<=length && u32(directory,offset)===0x02014b50,'ZIP')
    const nameBytes=u16(directory,offset+28)
    const next=offset+46+nameBytes+u16(directory,offset+30)+u16(directory,offset+32)
    check(next<=length,'ZIP')
    const path=decode(new Uint8Array(directory.buffer,offset+46,nameBytes))
    if(/(^|\/)export(?:aci[oó]n|ar)?\.xml$/i.test(path.normalize("NFC"))) {
      check(!entry && !path.includes('\\') && !path.includes('\0') && !path.startsWith('/') &&
        !path.split('/').some(p=>p==='.'||p==='..') && u16(directory,offset+34)===0,'ZIP')
      entry={path,flag:u16(directory,offset+8),method:u16(directory,offset+10),crc:u32(directory,offset+16),
        compressed:u32(directory,offset+20),size:u32(directory,offset+24),at:u32(directory,offset+42)}
    }
    offset=next
  }
  check(entry && offset===length,'ZIP')
  const {path,flag,method,crc,compressed,size,at}=entry
  check(!(flag&0x2041) && (method===0 || method===8) && at+30<pos && compressed>0 && size>0,'ZIP')
  limited(size<=LIMITS.xml)
  const local=await read(file,at,30)
  const n=u16(local,26), start=at+30+n+u16(local,28)
  check(u32(local,0)===0x04034b50 && u16(local,6)===flag && u16(local,8)===method &&
    start+compressed<=pos && decode((await read(file,at+30,n)).buffer)===path,'ZIP')
  if (!(flag&8)) check(u32(local,14)===crc && u32(local,18)===compressed && u32(local,22)===size,'ZIP')
  const stream=file.slice(start,start+compressed).stream()
  if (method===0) {check(compressed===size,'ZIP'); return {stream,crc,size}}
  let dc
  try {dc=new DecompressionStream('deflate-raw')} catch {fail('DEFLATE')}
  return {stream:stream.pipeThrough(dc),crc,size}
}

const aliases = {
  HKQuantityTypeIdentifierBodyMass:'weight',HKQuantityTypeIdentifierWaistCircumference:'waist',
  HKQuantityTypeIdentifierRestingHeartRate:'rest',HKQuantityTypeIdentifierHeartRate:'hr',
  HKQuantityTypeIdentifierVO2Max:'vo2',HKQuantityTypeIdentifierStepCount:'steps',
  HKQuantityTypeIdentifierActiveEnergyBurned:'energy',HKCategoryTypeIdentifierSleepAnalysis:'sleep',
  HKQuantityTypeIdentifierBloodPressureSystolic:'sys',HKQuantityTypeIdentifierBloodPressureDiastolic:'dia'
}
const units = {weight:'kg',waist:'cm',rest:'bpm',hr:'bpm',vo2:'mL/kg/min',steps:'',energy:'kcal',sleep:'min',bp:'mmHg'}
const conversion = {
  weight:{kg:1,lb:0.45359237,lbs:0.45359237,g:0.001},
  waist:{cm:1,in:2.54,m:100,mm:0.1},
  hr:{bpm:1,'count/min':1,'beats/min':1},rest:{bpm:1,'count/min':1,'beats/min':1},
  vo2:{'ml/kg/min':1,'ml/(kg*min)':1,'ml/(kg·min)':1,'ml/min/kg':1,'ml/min·kg':1,'ml/(min*kg)':1,'ml/(min·kg)':1},
  steps:{'':1,count:1,steps:1},energy:{kcal:1,kj:1/4.184,j:1/4184},
  bp:{mmhg:1}
}
const own = (o,k)=>Object.hasOwn(o,k)
const round = v=>Math.round(v*10000)/10000
const dayTime = v=>new Date(v).toISOString()
const day = value=>typeof value==='string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) && dayTime(value).slice(0,10)===value
const iso = s=>dayTime(s)
const shift = (date,days)=>dayTime(Date.parse(date)+86400000*days).slice(0,10)
const timestamp = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)(?::([0-5]\d)(\.\d{1,9})?)? ?(Z|[+-]\d\d:?\d\d)?$/
function stamp(s,zoneRequired=false) {
  if(typeof s!=='string'||s.length>40) return null
  const a=timestamp.exec(s)
  if(!a || !day(a[1]) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(a[2]) || (zoneRequired&&!a[5])) return null
  const zone=(a[5]||'').replace(/([+-]\d\d)(\d\d)$/,'$1:$2')
  if (zone && zone!=='Z' && !/^[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00)$/.test(zone)) return null
  const ms=Date.parse(a[1]+'T'+a[2]+':'+(a[3]||'00')+(a[4]||'')+zone)
  if(!Number.isFinite(ms)) return null
  const offset=zone && zone!=='Z' ? (zone[0]==='-'?-1:1)*(Number(zone.slice(1,3))*60+Number(zone.slice(4))) :
    zone ? 0 : -new Date(ms).getTimezoneOffset()
  if (!zone && iso(ms+offset*60000).slice(0,16)!==a[1]+'T'+a[2]) return null
  return {ms, offset, date:a[1]}
}
function local(ms,offset) {
  const s=iso(ms+offset*60000)
  return {date:s.slice(0,10),time:s.slice(11,16),sec:Number(s.slice(17,19)),start:iso(ms)}
}
const number = v=>typeof v==='number'?v:typeof v==='string' && v.length<=32 && /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(v.trim())?Number(v):NaN
const asleep = new Set(['asleep','asleepunspecified','asleepcore','asleepdeep','asleeprem','core','deep','rem'])
function intervals(records) {
  const merged=[]
  for (const span of records.sort((a,b)=>a[0]-b[0])) {
    const prev=merged.at(-1)
    if (prev && span[0]<=prev[1]) {
      if (span[1]>prev[1]) {prev[1]=span[1];prev[2]=span[2]}
    } else merged.push(span.slice())
  }
  return merged
}
function subtractAwake(sleep,awake) {
  const out=[]
  let j=0
  for (const [a,b,off] of sleep) {
    let start=a
    while(j<awake.length && awake[j][1]<=a) j++
    for(let i=j;i<awake.length && awake[i][0]<b;i++) {
      const [u,v]=awake[i]
      if(start<u) out.push([start,u,off])
      start=Math.max(start,v)
    }
    if(start<b) out.push([start,b,off])
  }
  return out
}
function overlaps(ranges,at) {
  let lo=0,hi=ranges.length
  while(lo<hi) {
    const mid=(lo+hi)>>>1
    if(ranges[mid][1]<=at)lo=mid+1
    else hi=mid
  }
  return ranges[lo]?.[0]<=at
}
function group(map,k,make) {
  if (!map.has(k)) map.set(k,make())
  return map.get(k)
}


function collector({from,to,types}) {
  check(day(from) && day(to) && from<=to && Array.isArray(types) && types.length)
  const wanted = new Set(types.filter(k=>own(units,k)))
  check(wanted.size)
  const sleepFrom=shift(from,-1), sleepTo=shift(to,1)
  const byDay=new Map(), pulses=[], pairs=new Map(), sleep=[], wake=[], sourceIDs=new Map()
  const obs=[], ids=new Map()
  let ignored=0, count=0
  const inWindow=date=>date>=from && date<=to
  const skip=()=>{ignored++}
  function push(type,moment,value,extra={},suffix=moment.start) {
    const externalId='apple:'+type+':'+suffix
    const existing=ids.get(externalId)
    if (existing) {
      if(existing.value!==value || existing.dia!==extra.dia) existing.status='review'
      return skip()
    }
    limited(obs.length<LIMITS.rows)
    const o={id:crypto.randomUUID(),source:'apple',externalId,type,...moment,value,unit:units[type],...extra}
    obs.push(o)
    ids.set(externalId,o)
  }
  function sample(record,xml=false) {
    if (!record || typeof record!=='object' || typeof record.type!=='string') return skip()
    const k = own(aliases,record.type)?aliases[record.type]:(xml?'':record.type)
    const type = k==='sys' || k==='dia' ? 'bp' : k
    if(!wanted.has(type)) return skip()
    const sleepType = type==='sleep'
    const aggregate = type==='steps'||type==='energy'
    const raw = record.startDate ?? record.start ?? (typeof record.date==='string' && (record.time || aggregate) ?
      record.date+'T'+(record.time||'00:00'):null)
    if (typeof raw!=='string') return skip()
    // Avoid parsing all timestamps of unselected years from a multi-year export.
    const date=raw.slice(0,10)
    if(sleepType ? date<sleepFrom || date>sleepTo : !inWindow(date)) return skip()
    const time=stamp(raw,xml||sleepType)
    if(!time)return skip()
    let stop=time
    if (record.endDate || record.end) stop=stamp(record.endDate??record.end,xml||sleepType)
    if(!stop || stop.ms<time.ms || stop.ms-time.ms>86400000) return skip()
    if (sleepType) {
      if(typeof record.value!=='string'||stop.ms===time.ms)return skip()
      const state=record.value.replace(/^HKCategoryValueSleepAnalysis/,'').toLowerCase()
      if (!asleep.has(state) && state!=='awake')return skip()
      limited(++count<=LIMITS.samples)
      ;(state==='awake'?wake:sleep).push([time.ms,stop.ms,stop.offset])
      return
    }
    const original=number(record.value)
    const rawUnit=record.unit??(xml?null:units[type])
    if (typeof rawUnit!=='string'||rawUnit.length>40||!Number.isFinite(original)||original<0||(!aggregate&&original===0))return skip()
    const unit=rawUnit.toLowerCase().replaceAll(' ','')
    if(!own(conversion[type],unit))return skip()
    const factor=conversion[type][unit], value=original*factor
    if (!(value<1e9) || (!aggregate && (value>999 || round(value)<=0))) return skip()
    limited(++count<=LIMITS.samples)
    if (type==='hr') {
      const context=!xml && ['asleep','awake'].includes(record.context)?record.context:''
      pulses.push([time.ms,time.offset,value,context])
      return
    }
    if (aggregate || type==='bp') {
      // Source strings may contain private names. Only use their per-import ordinals internally.
      const src=record.sourceName??record.source??''
      if(typeof src!=='string'||src.length>512) return skip()
      const source=group(sourceIDs,src,()=>sourceIDs.size)
      limited(sourceIDs.size<=LIMITS.names)
      if(aggregate) {
        const sets=group(byDay,type+':'+time.date,()=>new Map())
        group(sets,source,()=>[]).push([time.ms,stop.ms,value,time.offset])
        return
      }
      if (k==='bp') {
        const dia=number(record.dia)
        if (!Number.isFinite(dia) || dia<=0 || dia>=1000)return skip()
        return push('bp',local(time.ms,time.offset),round(value),{dia:round(dia),...(dia>=value?{status:'review'}:{})})
      }
      const parts=group(pairs,source+':'+time.ms,()=>({time}))
      if(parts[k]!=null && parts[k]!==value)parts.conflict=true
      parts[k]=value
      return
    }
    const extra=type==='vo2'?{context:'watch'}:{}
    if(factor!==1) Object.assign(extra,{origUnit:unit,origValue:original})
    push(type,local(time.ms,time.offset),round(value),extra)
  }
  function totals() {
    // Select a single source per type and start day by unique coverage, then
    // sample count. This is a local approximation, not Apple's closed merging rule.
    for(const [k,sets] of byDay) {
      const type=k.split(':')[0], date=k.slice(type.length+1)
      let best=null, n=0
      for(const values of sets.values()) {
        let previous=null, coverage=0, samples=0, sum=0
        n+=values.length
        // Prefer the longest interval with a given start, then first recorded value.
        for (const v of values.sort((a,b)=>a[0]-b[0]||b[1]-a[1])) {
          if(previous && (v[0]<previous[1] || v[0]===previous[0]))continue
          previous=v
          sum+=v[2]
          samples++
          coverage+=v[1]-v[0]
        }
        if(!best || coverage>best.coverage || (coverage===best.coverage && samples>best.samples)) {
          best={coverage,samples,sum,first:values[0]}
        }
      }
      ignored+=n-best.samples
      const {sum,first,samples}=best
      if (sum>=1e9) {skip();continue}
      const result=type==='steps'?Math.round(sum):round(sum)
      push(type,local(first[0],first[3]),result,{aggregate:'sum-single-source',samples,sources:sets.size},date)
    }
  }
  function sleepAndHR() {
    const awake=intervals(wake)
    const sleeping=subtractAwake(intervals(sleep),awake)
    const nights=new Map()
    let episode=[],end=0,offset=0
    function flush() {
      if(!episode.length)return
      const date=local(end,offset).date
      if(inWindow(date)) {
        const night=group(nights,date,()=>({parts:[]}))
        for(const range of episode)night.parts.push(range)
        night.offset=offset
      }
      episode=[]
    }
    // Gaps up to 90 minutes group fragments into the same sleep episode.
    // Awake gaps are never counted. Assign the episode to the local date of waking.
    for(const part of sleeping) {
      if(part[0]-end>90*60000)flush()
      end=part[1]
      offset=part[2]
      episode.push(part)
    }
    flush()
    for(const [date,{parts,offset}] of nights) {
      const last=parts.at(-1)[1], minutes=Math.round(parts.reduce((s,[a,b])=>s+(b-a),0)/60000)
      if(minutes<=0 || minutes>1440){skip();continue}
      limited(parts.length<=2048)
      push('sleep',local(last,offset),minutes,{
        start:iso(parts[0][0]),end:iso(last),intervals:parts.map(([a,b])=>[iso(a),iso(b)]),
        context:'main',aggregate:'intervals'
      },date)
    }
    const minima=new Map()
    for(const [ms,off,value,explicit] of pulses) {
      const context=explicit || (overlaps(sleeping,ms)?'asleep':overlaps(awake,ms)?'awake':'unknown')
      const moment=local(ms,off)
      const groupKey=moment.date+':'+context
      const prior=minima.get(groupKey)
      if(!prior || prior.value>value || (prior.value===value && prior.moment.start>moment.start))
        minima.set(groupKey,{moment,value,context,samples:1+(prior?.samples||0)})
      else prior.samples++
    }
    for(const [key,{moment,value,context,samples}] of minima) push('hr',moment,round(value),{context,aggregate:'min',samples},key)
  }
  function finish() {
    for(const {time,sys,dia,conflict} of pairs.values()) {
      if(conflict||!sys||!dia){skip();continue}
      push('bp',local(time.ms,time.offset),round(sys),{dia:round(dia),...(dia>=sys?{status:'review'}:{})})
    }
    totals()
    sleepAndHR()
    obs.sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.sec-b.sec)
    return {obs,ignored}
  }
  return {sample,finish}
}

async function parseXml(entry,c,progress) {
  const parser=sax.parser(true,{strictEntities:true,noscript:true})
  let depth=0, roots=0, attrs=0, processed=0, crc=0xffffffff
  parser.onerror=()=>fail()
  parser.ondoctype=dtd=>{
    // Apple embeds a DTD consisting of element and attribute declarations.
    // sax does not resolve DTDs. Reject any entity or external identifier anyway.
    check(/^\s*HealthData(?:\s|\[|$)/.test(dtd) &&
      !/(?:<!\s*ENTITY|\bSYSTEM\b|\bPUBLIC\b|%\s*[\w.-]+\s*;)/i.test(dtd),'UNSAFE')
  }
  parser.onsgmldeclaration=()=>fail('UNSAFE')
  parser.onopentagstart=()=>{attrs=0}
  parser.onattribute=()=>limited(++attrs<=100)
  parser.onopentag=node=>{
    limited(++depth<=48)
    if(depth===1)check(node.name==='HealthData' && ++roots===1)
    if(node.name==='Record')c.sample(node.attributes,true)
  }
  parser.onclosetag=()=>{depth--}
  const reader=entry.stream.getReader()
  const utf8=new TextDecoder('utf-8',{fatal:true})
  try {
    for(;;) {
      const {value,done}=await reader.read()
      if(done) break
      processed+=value.byteLength
      limited(processed<=LIMITS.xml)
      check(processed<=entry.size,'ZIP')
      if(entry.crc!=null)crc=crc32(crc,value)
      for(let i=0;i<value.length;i+=16384)parser.write(utf8.decode(value.subarray(i,i+16384),{stream:true}))
      progress(Math.floor(95*processed/entry.size))
    }
    parser.write(utf8.decode()).close()
    check(roots===1 && depth===0)
    check(processed===entry.size && (entry.crc==null || ((crc^0xffffffff)>>>0)===entry.crc),'ZIP')
  } catch(error) {
    try {await reader.cancel()} catch { /* original error takes precedence */ }
    throw error
  } finally {reader.releaseLock()}
}

export async function readApple(file,options={},onProgress=()=>{}) {
  let prior=-1
  const progress=n=>{if(n>prior){prior=n;onProgress(n)}}
  try {
    progress(0)
    check(file?.size>0)
    limited(file.size<=LIMITS.zip)
    const c=collector(options)
    const start=await read(file,0,Math.min(file.size,128))
    const zipped=start.byteLength>=4 && u32(start,0)===0x04034b50
    const textStart=new TextDecoder().decode(start.buffer).trimStart()
    if (zipped) {
      await parseXml(await zipEntry(file),c,progress)
    } else if (/^[\[{]/.test(textStart) || /\.json$/i.test(file.name)) {
      limited(file.size<=LIMITS.json)
      const json=JSON.parse(decode(await file.arrayBuffer()))
      const list=Array.isArray(json)?json:json?.records
      check(Array.isArray(list))
      for(let i=0;i<list.length;i++) {
        c.sample(list[i])
        if(!(i%1000))progress(Math.floor(i*95/list.length))
      }
    } else {
      limited(file.size<=LIMITS.xml)
      await parseXml({size:file.size,stream:file.stream()},c,progress)
    }
    progress(97)
    const result=c.finish()
    progress(100)
    return result
  } catch (error) {
    const code=error?.message
    fail(['ZIP','DEFLATE','LIMIT','UNSAFE'].includes(code)?code:'FORMAT')
  }
}
