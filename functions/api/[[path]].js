import weather from '../../lib/nc-weather.mjs';
import {legacyResponse} from '../../lib/nc-legacy-media.mjs';
// NUEVO CHACO — Cloudflare Pages: puente editorial y lecturas públicas con caché regional.
const json=(body,status=200,ttl=0)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':ttl?`public, max-age=${Math.min(ttl,30)}, s-maxage=${ttl}`:'no-store'}});
const err=(error,status)=>json({ok:false,error},status);
function gasUrl(env){try{const u=new URL(env.GAS_WEBAPP_URL);if(u.origin==='https://script.google.com'&&/^\/macros\/s\/[\w-]+\/exec$/.test(u.pathname)&&!u.search&&!u.hash)return u.href;}catch{}return null;}
async function call(url,payload,timeout=26000){const r=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),redirect:'follow',signal:AbortSignal.timeout(timeout)});if(!r.ok)throw Error('Servidor editorial HTTP '+r.status);const text=await r.text();if(text.length>4500000)throw Error('Respuesta demasiado grande');let d;try{d=JSON.parse(text);}catch{throw Error('Apps Script devolvió una página en lugar de JSON. Revisá el acceso público del /exec.');}if(typeof d?.ok!=='boolean')throw Error('Respuesta editorial inválida');return d;}
export async function onRequest(ctx){
 const {request,env}=ctx,u=new URL(request.url),name=u.pathname.replace(/^\/api\//,'').replace(/\/$/,'');
 const known=['v1','news','banners','radio','radio-block','weather','media','health'];
 if(!known.includes(name))return err('Ruta inexistente',404);
 if(request.method!==(name==='v1'?'POST':'GET'))return err('Método no permitido',405);
 if(name==='media')return legacyResponse(ctx,u.searchParams.get('key'));
 if(name==='weather'){
  const cache=globalThis.caches?.default,key=new Request(new URL('/api/weather',u.origin));
  if(cache){try{const hit=await cache.match(key);if(hit)return hit;}catch{}}
  const result=await weather(request);
  if(cache&&result.ok){const task=cache.put(key,result.clone()).catch(()=>{});if(ctx.waitUntil)ctx.waitUntil(task);else await task;}
  return result;
 }
 const url=gasUrl(env);if(!url)return json({ok:false,release:'NC-CF-7',error:'Falta configurar GAS_WEBAPP_URL en Cloudflare Pages'},503);
 if(name==='health'){try{const d=await call(url,{action:'ping'},12000);return json({ok:d.ok===true,release:'NC-CF-7',editorial:d.ok===true?'conectado':'no disponible'},d.ok===true?200:502);}catch(e){return json({ok:false,release:'NC-CF-7',editorial:'no disponible',error:String(e.message||e).slice(0,120)},502);}}
 if(name==='v1'){
  const origin=request.headers.get('origin');if(origin&&origin!==u.origin)return err('Origen no autorizado',403);
  if(!(request.headers.get('content-type')||'').includes('application/json'))return err('Se requiere JSON',415);
  try{
   if(Number(request.headers.get('content-length')||0)>3400000)return err('Solicitud demasiado grande',413);
   const body=await request.text();if(body.length>3400000)return err('Solicitud demasiado grande',413);
   const p=JSON.parse(body);if(!p||typeof p.action!=='string'||!/^\w{2,32}$/.test(p.action)||p.action==='exportSnapshot')return err('Acción no permitida',400);
   return json(await call(url,p,55000));
  }catch(e){return err('No se pudo completar la consulta editorial: '+String(e.message||e).slice(0,150),502);}
 }
 let p,ttl,key=new URL('/api/'+name,u.origin),bypass=false;
 if(name==='news'){
  const slug=u.searchParams.get('slug');if(slug&&!/^[a-z0-9-]{1,120}$/.test(slug))return err('Identificador incorrecto',400);
  p=slug?{action:'publicArticle',slug}:{action:'publicIndex'};if(slug)key.searchParams.set('slug',slug);ttl=60;bypass=u.searchParams.has('revisar');
 }else if(name==='banners'){p={action:'publicBanners'};ttl=0;bypass=true;}
 else if(name==='radio'){p={action:'publicRadio'};ttl=120;}
 else{
  const id=u.searchParams.get('id'),fileId=u.searchParams.get('fileId'),start=Number(u.searchParams.get('start'));
  if(!/^[\w-]{10,100}$/.test(id||'')||!/^[-\w]{10,100}$/.test(fileId||'')||!u.searchParams.has('start')||!Number.isInteger(start)||start<0||start>=15*1024*1024||start%(2*1024*1024))return err('Fragmento inválido',400);
  p={action:'publicRadioBlock',id,fileId,start};ttl=120;for(const k of ['id','fileId','start'])key.searchParams.set(k,String(p[k]));
 }
 const cache=globalThis.caches?.default,cacheKey=new Request(key.href,{method:'GET'});
 if(cache&&!bypass){try{const hit=await cache.match(cacheKey);if(hit)return hit;}catch{}}
 try{
  const data=await call(url,p);if(!data.ok)return err(data.error||'Contenido no disponible',name==='news'?404:502);
  const response=json(data,200,bypass?0:ttl);
  if(cache&&!bypass){const task=cache.put(cacheKey,response.clone()).catch(()=>{});if(ctx.waitUntil)ctx.waitUntil(task);else await task;}
  return response;
 }catch(e){return err('No se pudo consultar el servidor editorial: '+String(e.message||e).slice(0,150),502);}
}
