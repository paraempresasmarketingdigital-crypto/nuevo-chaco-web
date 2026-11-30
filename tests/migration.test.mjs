import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mediaUrl,legacyKey} from '../public/js/media-url.mjs';
import {isWebp,retrieveLegacy,legacyResponse} from '../lib/nc-legacy-media.mjs';
import {onRequest} from '../functions/api/[[path]].js';
const key='b6e70d8f72894ef78f38a3d76c8ca965.webp';
const old='https://diariodigitalnuevochaco.netlify.app/.netlify/functions/media?key='+key;
const host='https://nuevo-chaco.pages.dev';
const bytes=Uint8Array.from([82,73,70,70,0,0,0,0,87,69,66,80,0]);
test('Fotos históricas: conserva su identidad y no reescribe dominios ajenos',()=>{
 assert.equal(legacyKey(old),key);assert.equal(mediaUrl(old,host),host+'/api/media?key='+key);
 assert.equal(mediaUrl('https://diariodigitalnuevochaco.netlify.app/images/foto.webp',host),host+'/images/foto.webp');
 assert.equal(mediaUrl('https://example.com/foto.webp',host),'https://example.com/foto.webp');
 assert.equal(legacyKey('https://example.com/.netlify/functions/media?key='+key),null);
 assert.equal(mediaUrl('javascript:alert(1)',host),'');
});
test('Recuperación: acepta WebP real, rechaza HTML y consulta solo el origen conocido',async()=>{
 assert.ok(isWebp(bytes));assert.equal(isWebp(new TextEncoder().encode('<html>404</html>')),false);
 const b=await retrieveLegacy(key,async url=>{assert.equal(url,old);return new Response(bytes);});assert.deepEqual(new Uint8Array(b),bytes);
 await assert.rejects(()=>retrieveLegacy(key,async()=>new Response('No disponible')));
 await assert.rejects(()=>retrieveLegacy('http://example.com',async()=>{throw Error('No debería llegar');}),/Clave inválida/);
});
test('Cloudflare sirve copia recuperada sin volver a Netlify',async()=>{
 const r=await legacyResponse({request:new Request(host+'/api/media?key='+key),env:{ASSETS:{fetch:async u=>{assert.equal(new URL(u.url).pathname,'/images/legacy/'+key);return new Response(bytes,{headers:{'Content-Type':'image/webp'}});}}}},key);
 assert.equal(r.status,200);assert.deepEqual(new Uint8Array(await r.arrayBuffer()),bytes);
 const invalid=await onRequest({request:new Request(host+'/api/media?key=../../'),env:{}});assert.equal(invalid.status,400);
});
test('Cinta animada, función raíz y administración sin dependencias Netlify',()=>{
 const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(read('public/js/editorial-bar.js'),/nc-ticker-track/);assert.match(read('public/css/style.css'),/@keyframes nc-ticker-scroll/);
 assert.match(read('scripts/index.template.html'),/common\.js\?v=nc8/);
 assert.match(read('public/js/common.js'),/editorial-bar\.js\?v=nc8/);
 assert.match(read('public/js/api.js'),/fetch\('\/api\/v1'/);assert.match(read('public/js/admin.js'),/api\('mediaUpload'/);
 assert.match(read('public/js/continuous/navigation.js'),/querySelector\('main'\)\.replaceWith/);
 assert.match(read('public/js/continuous/radio.js'),/fetch\('\/api\/radio'/);
 assert.deepEqual(JSON.parse(read('public/_routes.json')).include,['/api/*']);
});
test('Acceso: JSON de error y método inválido, sin depender de claves',async()=>{
 const get=await onRequest({request:new Request(host+'/api/v1'),env:{}});assert.equal(get.status,405);assert.equal((await get.json()).ok,false);
 const post=await onRequest({request:new Request(host+'/api/v1',{method:'POST',headers:{'content-type':'application/json'},body:'{"action":"login"}'}),env:{}});assert.equal(post.status,503);assert.match((await post.json()).error,/GAS_WEBAPP_URL/);
});
