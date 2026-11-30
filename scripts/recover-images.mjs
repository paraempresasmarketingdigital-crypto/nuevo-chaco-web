import fs from 'node:fs/promises';
import path from 'node:path';
import {legacyKey} from '../public/js/media-url.mjs';
import {retrieveLegacy,isWebp} from '../lib/nc-legacy-media.mjs';
const root=path.resolve(import.meta.dirname,'..'),dir=path.join(root,'public/images/legacy');
const snapshot=JSON.parse(await fs.readFile(path.join(root,'public/data/site.json'),'utf8'));
const keys=new Set();function scan(x){if(typeof x==='string'){for(const url of x.match(/https:\/\/(?:diariodigitalnuevochaco|nuevochacodiariodigital)\.netlify\.app\/\.netlify\/functions\/media\?key=[a-f0-9]{32}\.webp/g)||[]){const key=legacyKey(url);if(key)keys.add(key);}}else if(Array.isArray(x))x.forEach(scan);else if(x&&typeof x==='object')Object.values(x).forEach(scan);}scan(snapshot.articles);scan(snapshot.banners);
await fs.mkdir(dir,{recursive:true});let recovered=0,existing=0,missing=0;
const queue=[...keys];await Promise.all(Array.from({length:Math.min(4,queue.length)},async()=>{while(queue.length){const key=queue.shift(),dest=path.join(dir,key);try{if(isWebp(await fs.readFile(dest))){existing++;continue;}}catch{}try{await fs.writeFile(dest,new Uint8Array(await retrieveLegacy(key)));recovered++;}catch(e){missing++;console.warn(`Foto ${key}: ${e.message}`);}}}));console.log(`Fotografías antiguas: ${existing} ya guardadas, ${recovered} recuperadas, ${missing} pendientes. Se conservan las referencias originales.`);
