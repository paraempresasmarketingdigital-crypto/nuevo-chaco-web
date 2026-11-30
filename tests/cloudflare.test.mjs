import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/[[path]].js';
const env={GAS_WEBAPP_URL:'https://script.google.com/macros/s/test123/exec'};
const req=(path,options={},e=env)=>onRequest({request:new Request('https://nuevo-chaco.pages.dev'+path,options),env:e});
test('Cloudflare: rutas públicas y privadas, validación y proxy editorial',async()=>{
 const old=globalThis.fetch;const calls=[];
 globalThis.fetch=async(url,opt)=>{assert.equal(url,env.GAS_WEBAPP_URL);const p=JSON.parse(opt.body);calls.push(p);return Response.json({ok:true,data:p});};
 try{
  for(const [path,action] of [['/api/news','publicIndex'],['/api/news?slug=nota-1','publicArticle'],['/api/banners','publicBanners'],['/api/radio','publicRadio'],['/api/radio-block?id=0123456789&fileId=abcdefghijk&start=2097152','publicRadioBlock']]){const r=await req(path);assert.equal(r.status,200);assert.equal((await r.json()).data.action,action);}
  const post=action=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,token:'demo'})});
  const me=await req('/api/v1',post('me'));assert.equal(me.status,200);assert.equal(me.headers.get('cache-control'),'no-store');
  assert.equal((await req('/api/v1',post('exportSnapshot'))).status,400);
  assert.equal((await req('/api/v1',{...post('me'),headers:{'Content-Type':'application/json',origin:'https://other.example'}})).status,403);
  assert.equal((await req('/api/radio-block?id=0123456789&fileId=abcdefghijk&start=1')).status,400);
  assert.equal((await req('/api/news',{},{})).status,503);
  assert.equal((await req('/api/inexistente')).status,404);
  assert.equal(calls.length,6);
 }finally{globalThis.fetch=old;}
});
