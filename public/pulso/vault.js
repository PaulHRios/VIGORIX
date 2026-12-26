// Local-only. Never serialize a password or store a decryption key alongside the data.
const encoder = new TextEncoder(), decoder = new TextDecoder('utf-8',{fatal:true});
const bytes = n => crypto.getRandomValues(new Uint8Array(n));
export const uid = () => crypto.randomUUID();
export const version=1;
const rounds=600000;
function b64(buf) {
  const a=new Uint8Array(buf), parts=[];
  for(let i=0;i<a.length;i+=16384)parts.push(String.fromCharCode(...a.subarray(i,i+16384)));
  return btoa(parts.join(''));
}
function raw(str) {
  if(typeof str!=='string'||str.length>64000000)throw Error('format');
  return Uint8Array.from(atob(str),v=>v.charCodeAt(0));
}
export function parse(text) {
  return JSON.parse(text,(k,v)=>{
    if(['__proto__','constructor','prototype'].includes(k))throw Error('format');
    return v;
  });
}
export async function keys(password, salt=b64(bytes(16))) {
  if(!password||raw(salt).length!==16)throw Error('key');
  const pass=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:raw(salt),iterations:rounds,hash:'SHA-256'},pass,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  return {key,salt};
}
const meta=(salt,rev)=>encoder.encode(JSON.stringify(['pulso',version,rounds,salt,rev]));
export async function seal(text,token) {
  const iv=bytes(12),rev=uid(),salt=token.salt;
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:meta(salt,rev)},token.key,encoder.encode(text));
  return {format:'pulso',version,rounds,salt,iv:b64(iv),rev,data:b64(data)};
}
export async function openVault(box,password) {
  if(box?.format!=='pulso'||box.version!==version||box.rounds!==rounds||raw(box.iv).length!==12||typeof box.rev!=='string')throw Error('format');
  const token=await keys(password,box.salt);
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw(box.iv),additionalData:meta(box.salt,box.rev)},token.key,raw(box.data));
  const data=parse(decoder.decode(plain));
  if(data.version!==version||!data.profile||!Array.isArray(data.obs)||!data.food||!data.health||!data.training)throw Error('format');
  return {token,data};
}
let connection;
function db(){
 if(!connection)connection=new Promise((resolve,reject)=>{
   const req=indexedDB.open('vigorix-pulso-local',1);
   req.onerror=()=>reject(req.error);
   req.onblocked=()=>reject(Error('blocked'));
   req.onupgradeneeded=()=>req.result.createObjectStore('vault');
   req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();connection=null};resolve(db)};
 });
 return connection;
}
// One encrypted snapshot, written atomically with a revision check across tabs.
export async function snapshot(next, expected=null){
 const store=await db();
 return new Promise((resolve,reject)=>{
   const tx=store.transaction('vault',next===undefined?'readonly':'readwrite');
   const table=tx.objectStore('vault'), req=table.get('local');
   let previous, conflict=false;
   req.onsuccess=()=>{
    previous=req.result;
    if(next===undefined)return;
    if((previous?.rev??null)!==expected){conflict=true;tx.abort();return}
    if(next===null)table.delete('local');else table.put(next,'local');
   };
   tx.onabort=()=>reject(conflict?Error('conflict'):tx.error||Error('storage'));
   tx.oncomplete=()=>resolve(previous);
 });
}

