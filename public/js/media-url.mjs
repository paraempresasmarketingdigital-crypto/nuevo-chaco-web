import {stripFrame} from './photo-frame.mjs';
// Only our two previous Netlify hosts; never redirect arbitrary external images.
const legacyHosts=new Set(['diariodigitalnuevochaco.netlify.app','nuevochacodiariodigital.netlify.app']);
export function legacyKey(value){try{const u=new URL(value);const key=u.searchParams.get('key');return u.protocol==='https:'&&legacyHosts.has(u.hostname)&&u.pathname==='/.netlify/functions/media'&&/^[a-f0-9]{32}\.webp$/.test(key||'')?key:null;}catch{return null;}}
export function mediaUrl(value,base=globalThis.location?.origin||'https://diariodigitalnuevochaco.pages.dev',{relative=false}={}){
 value=stripFrame(value);
 const local=p=>relative?p:new URL(p,base).href;
 if(typeof value==='string'&&/^\/(?:images\/[\w./-]+|api\/media\?key=[a-f0-9]{32}\.webp)$/.test(value)&&!value.includes('..'))return local(value);
 const key=legacyKey(value);if(key)return local('/api/media?key='+key);
 try{const u=new URL(value);if(u.protocol!=='https:')return '';if(legacyHosts.has(u.hostname)&&/^\/images\/[\w.-]+$/.test(u.pathname))return local(u.pathname);return u.href;}catch{return '';}
}
