import assert from 'node:assert/strict'
import { deflateRawSync, crc32 } from 'node:zlib'
import { readApple } from '../public/pulso/apple.js'

const types=['weight','waist','rest','hr','steps','energy','vo2','sleep','bp']
const options={from:'2026-03-08',to:'2026-03-09',types}
const file=(s,name='export.xml')=>new File([s],name)
const json=records=>file(JSON.stringify({records}),'shortcut.json')
const attrs=object=>Object.entries(object).map(([name,value])=>name+'="'+value+'"').join(' ')
const when=(clock,offset='-0600',date='2026-03-08')=>date+' '+clock+':00 '+offset
const item=(type,value,unit,startDate=when('08:00'),endDate=startDate,sourceName='Private Name')=>
  '<Record '+attrs({type:'HKQuantityTypeIdentifier'+type,value,unit,startDate,endDate,sourceName})+'/>'
const pulse=(value,time,zone)=>item('HeartRate',value,'count/min',when(time,zone))
const sleep=(startDate,endDate,value)=>'<Record '+attrs({type:'HKCategoryTypeIdentifierSleepAnalysis',
  value:'HKCategoryValueSleepAnalysis'+value,startDate,endDate})+'/>'
const dtd=`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE HealthData [
<!-- Storage declarations, like the ones Apple Health includes. -->
<!ELEMENT HealthData (ExportDate,Me,Record*)>
<!ATTLIST HealthData locale CDATA #REQUIRED>
<!ELEMENT Record EMPTY>
<!ATTLIST Record type CDATA #REQUIRED>
]>
<HealthData locale="es_MX">
<ExportDate value="2026-03-09 10:00:00 -0600"/>
<Me HKCharacteristicTypeIdentifierDateOfBirth="2001-05-08"/>
`
const study=dtd+[
  item('BodyMass',150,'lb'),item('BodyMass',150,'lb'),
  item('BodyMass',10,'kg',when('11:23','-0700','2026-01-01')),
  item('RestingHeartRate',63,'count/min'),item('WaistCircumference',31,'in'),item('VO2Max',41.5,'mL/min·kg'),
  item('StepCount',100,'count',when('07:00'),when('08:00')),
  item('StepCount',100,'count',when('07:00'),when('08:00')),
  item('StepCount',150,'count',when('08:00'),when('09:00')),
  item('StepCount',500,'count',when('07:00'),when('07:10'),'Other'),
  item('ActiveEnergyBurned',41.84,'kJ'),
  '<Correlation type="HKCorrelationTypeIdentifierBloodPressure">',
  item('BloodPressureSystolic',119,'mmHg'),item('BloodPressureDiastolic',79,'mmHg'),'</Correlation>',
  item('BloodPressureSystolic',122,'mmHg',when('12:00')),item('BloodPressureDiastolic',81,'mmHg',when('12:00'),when('12:00'),'Other'),
  sleep(when('20:30','-0700','2026-03-07'),when('09:00'),'InBed'),
  sleep(when('23:00','-0700','2026-03-07'),when('01:00','-0700'),'AsleepDeep'),
  sleep(when('00:30','-0700'),when('06:00'),'AsleepCore'),
  sleep(when('04:00'),when('04:10'),'Awake'),
  sleep(when('06:15'),when('07:00'),'AsleepREM'),
  pulse(51,'01:10','-0700'),pulse(44,'05:20'),pulse(70,'04:05'),pulse(64,'06:03'),pulse(79,'09:20'),
  item('BasalEnergyBurned',1200,'kcal')
].join('\n')+'</HealthData>'

// Small self-contained ZIP fixture builder, including data descriptors.
function zip(entries) {
  const files=[],central=[]
  let at=0
  for (const {name='apple_health_export/export.xml',data=study,method=8,corrupt=false,descriptor=false} of entries) {
    const bytes=Buffer.from(data)
    const zipped=method?deflateRawSync(bytes):bytes
    const crc=corrupt?0:crc32(bytes)
    const flag=descriptor?8:0
    const path=Buffer.from(name)
    const local=Buffer.alloc(30),idx=Buffer.alloc(46)
    local.writeUInt32LE(0x04034b50);idx.writeUInt32LE(0x02014b50)
    local.writeUInt16LE(flag,6);idx.writeUInt16LE(flag,8)
    local.writeUInt16LE(method,8);idx.writeUInt16LE(method,10)
    local.writeUInt16LE(path.length,26);idx.writeUInt16LE(path.length,28)
    const sizes=Buffer.alloc(12)
    sizes.writeUInt32LE(crc);sizes.writeUInt32LE(zipped.length,4);sizes.writeUInt32LE(bytes.length,8)
    if(!descriptor)sizes.copy(local,14)
    sizes.copy(idx,16)
    idx.writeUInt32LE(at,42)
    const tail=descriptor?sizes:Buffer.alloc(0)
    files.push(local,path,zipped,tail)
    at+=local.length+path.length+zipped.length+tail.length
    central.push(idx,path)
  }
  const index=Buffer.concat(central),end=Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10)
  end.writeUInt32LE(index.length,12);end.writeUInt32LE(at,16)
  return file(Buffer.concat([...files,index,end]),'export.zip')
}
const progress=[]
const {obs,ignored}=await readApple(file(study),options,n=>progress.push(n))
assert.equal(progress[0],0)
assert.equal(progress.at(-1),100)
assert.ok(progress.every((n,i)=>!i||n>progress[i-1]))
assert.ok(ignored>=7)
assert.ok(!JSON.stringify(obs).match(/Private Name|Other|2001-05-08/))
const pick=(type,context)=>obs.find(o=>o.type===type && (!context || o.context===context))
assert.equal(pick('weight').value,68.0389)
assert.equal(pick('weight').origUnit,'lb')
assert.equal(pick('waist').value,78.74)
assert.equal(pick('rest').value,63)
assert.equal(pick('vo2').value,41.5)
assert.equal(pick('steps').value,250)
assert.equal(pick('steps').sources,2)
assert.equal(pick('energy').value,10)
assert.equal(pick('bp').value,119)
assert.equal(pick('bp').dia,79)
assert.equal(pick('sleep').value,395) // 23:00–06:00 across spring DST, minus 10 minutes awake, plus 45 minutes
assert.equal(pick('sleep').date,'2026-03-08')
assert.equal(pick('sleep').intervals.length,3)
assert.equal(pick('hr','asleep').value,44)
assert.equal(pick('hr','asleep').time,'05:20')
assert.equal(pick('hr','awake').value,70)
assert.equal(pick('hr','unknown').value,64)
assert.equal(obs.length,11)
assert.equal(new Set(obs.map(o=>o.externalId)).size,obs.length)
assert.equal(new Set(obs.map(o=>o.id)).size,obs.length)
assert.ok(obs.every(o=>o.source==='apple'))
const comparable=records=>records.map(({id,...o})=>o)
for (const entry of [{method:0},{method:8},{method:8,descriptor:true},{name:'exportación de salud/exportación.xml'}]) {
  const compressed=zip([{name:'apple_health_export/export_cda.xml',data:'<ignore/>'},entry])
  const out=await readApple(compressed,options)
  assert.deepEqual(comparable(out.obs),comparable(obs))
}
const onlyHR=await readApple(file(study),{...options,types:['hr']})
assert.equal(onlyHR.obs.length,1)
assert.equal(onlyHR.obs[0].context,'unknown')
assert.equal(onlyHR.obs[0].value,44)
const shortcut=await readApple(json([
  {type:'bp',date:'2026-03-09',time:'20:52',value:123,dia:77},
  {type:'weight',value:73,unit:'kg',start:'2026-03-09T21:15:32-07:00',notes:'Secret'},
  {type:'steps',value:99,date:'2026-03-09'},
  {type:'sleep',value:'asleep',start:'2026-03-08T21:30:00-06:00',end:'2026-03-09T05:30:00-06:00'},
  {type:'hr',value:50,start:'2026-03-09T00:03:00-06:00'},
  {type:'waist',value:-2,unit:'cm',start:'2026-03-09T04:00Z'},
  {type:'weight',value:80,unit:'oz',start:'2026-03-09T04:01Z'},
  {type:'rest',value:63,start:'2026-03-09T24:01Z'},
  {type:'lab',value:1},{type:'__proto__'},null
]),options)
assert.equal(shortcut.obs.length,5)
assert.equal(shortcut.obs.find(o=>o.type==='hr').context,'asleep')
assert.equal(shortcut.obs.find(o=>o.type==='weight').date,'2026-03-09')
assert.equal(shortcut.obs.find(o=>o.type==='sleep').value,480)
assert.ok(!JSON.stringify(shortcut).includes('Secret'))
for (const bad of [
  zip([{corrupt:true}]),zip([{},{}]),zip([{name:'../export.xml'}]),zip([{name:'other.xml'}]),
  zip([{method:99}]),file('bad xml'),file('<HealthData><Record></HealthData>'),
  file('<!DOCTYPE HealthData SYSTEM "https://example.invalid/no"><HealthData/>'),
  file('<!DOCTYPE HealthData [<!ENTITY secret "no">]><HealthData>&secret;</HealthData>'),
  file('<HealthData><Record startDate="&unknown;"/></HealthData>'),
  file('<HealthData>'+'<X>'.repeat(60)+'</X>'.repeat(60)+'</HealthData>'),file('{}','input.json')
]) await assert.rejects(readApple(bad,options),/^(Error: )?(ZIP|FORMAT|LIMIT|UNSAFE)$/)
const many=file(dtd+item('HeartRate',52,'count/min').repeat(1000)+'</HealthData>')
const reduced=await readApple(many,options)
assert.equal(reduced.obs[0].samples,1000)
console.log('Apple import OK · ZIP stored/deflate, XML and DTD, JSON, offsets, sleep, HR contexts, coverage, pairing, privacy, bounds')
