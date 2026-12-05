import fs from 'node:fs';
const url=process.env.GAS_WEBAPP_URL,key=process.env.GAS_EXPORT_KEY;
if(!url||!key)throw new Error('Faltan GitHub Secrets: GAS_WEBAPP_URL y GAS_EXPORT_KEY');
const r=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'exportSnapshot',exportKey:key}),redirect:'follow',signal:AbortSignal.timeout(45000)});
if(!r.ok)throw new Error(`GAS respondió HTTP ${r.status}`);
const result=await r.json();
if(!result.ok||!result.data||!Array.isArray(result.data.articles))throw new Error('Exportación inválida: '+String(result.error||'sin artículos'));
const d=result.data;if(d.articles.length>5000)throw new Error('Demasiadas noticias para esta publicación');
const file=new URL('../public/data/site.json',import.meta.url);
let old={};try{old=JSON.parse(fs.readFileSync(file,'utf8'));}catch{}
const normalized=x=>JSON.stringify({settings:x.settings,categories:x.categories,banners:x.banners,columnists:x.columnists||[],articles:x.articles});
if(normalized(old)!==normalized(d))fs.writeFileSync(file,JSON.stringify(d));
else console.log('Sin novedades: se mantiene la publicación anterior.');
console.log(`Sincronizadas: ${d.articles.length} noticias, ${d.categories?.length||0} categorías.`);
