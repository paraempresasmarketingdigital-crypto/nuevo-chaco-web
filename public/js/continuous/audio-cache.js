import {fetchRadioBlob as original} from '/js/radio-audio.js?v=nc8';
// Only music is cached. Public catalog does not expose a content hash/version; a short TTL
// reduces stale copies when a Drive file is changed in place without a size change.
const TTL=6*3600000, MAX=60*1024*1024;
let dbPromise;
function db(){return dbPromise??=new Promise((resolve,reject)=>{const r=indexedDB.open('nc-radio-cache-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('tracks',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Caché bloqueada'));});}
function request(req){return new Promise((ok,bad)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>bad(req.error);});}
async function save(key,blob){const d=await db();const all=await request(d.transaction('tracks').objectStore('tracks').getAll());const tx=d.transaction('tracks','readwrite'),s=tx.objectStore('tracks');let bytes=blob.size;for(const x of all.filter(x=>x.key!==key).sort((a,b)=>b.at-a.at)){if(Date.now()-x.at>TTL||bytes+x.blob.size>MAX)s.delete(x.key);else bytes+=x.blob.size;}s.put({key,blob,at:Date.now()});await new Promise((ok,bad)=>{tx.oncomplete=ok;tx.onerror=()=>bad(tx.error);tx.onabort=()=>bad(tx.error);});}
export async function fetchRadioBlob(track,options={}){
 if(options.admin||track.kind!=='random'||!track.fileId||!track.size)return original(track,options);
 const key=JSON.stringify([track.id,track.fileId,track.size]);
 try{const d=await db(),entry=await request(d.transaction('tracks').objectStore('tracks').get(key));if(entry&&Date.now()-entry.at<TTL&&entry.blob?.size===Number(track.size)){options.onProgress?.(100);return entry.blob;}}catch{}
 const blob=await original(track,options);if(blob.size<=MAX)void save(key,blob).catch(()=>{});return blob;
}
