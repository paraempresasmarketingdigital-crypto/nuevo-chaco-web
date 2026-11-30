import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {markdown,safeUrl} from '../public/js/markdown.mjs';
const ROOT=path.resolve(import.meta.dirname,'..');
test('Markdown no ejecuta HTML y admite formato editorial',()=>{
 const r=markdown('**Destacado**\n\n<script>alert(1)</script>\n\n[Fuente](https://example.com/)');
 assert.match(r,/<strong>Destacado<\/strong>/);assert.match(r,/&lt;script&gt;/);assert.doesNotMatch(r,/<script>/);
 assert.match(r,/rel="noopener noreferrer nofollow"/);assert.equal(safeUrl('javascript:alert(1)'),'');
});
test('Compilación estática: SEO, noticia y atribución bajo fotografía',()=>{
 const t=fs.mkdtempSync(path.join(os.tmpdir(),'nc-build-'));
 try{
  for(const p of ['scripts','public/js','public/data'])fs.mkdirSync(path.join(t,p),{recursive:true});
  fs.copyFileSync(path.join(ROOT,'scripts/build.mjs'),path.join(t,'scripts/build.mjs'));
  fs.copyFileSync(path.join(ROOT,'scripts/index.template.html'),path.join(t,'scripts/index.template.html'));
  fs.copyFileSync(path.join(ROOT,'public/js/markdown.mjs'),path.join(t,'public/js/markdown.mjs'));
  fs.copyFileSync(path.join(ROOT,'public/js/front.mjs'),path.join(t,'public/js/front.mjs'));
  fs.copyFileSync(path.join(ROOT,'public/js/media-url.mjs'),path.join(t,'public/js/media-url.mjs'));
  fs.copyFileSync(path.join(ROOT,'public/js/photo-frame.mjs'),path.join(t,'public/js/photo-frame.mjs'));
  fs.copyFileSync(path.join(ROOT,'public/js/richtext.mjs'),path.join(t,'public/js/richtext.mjs'));
  fs.writeFileSync(path.join(t,'package.json'),'{"type":"module"}');
  fs.writeFileSync(path.join(t,'public/data/site.json'),JSON.stringify({settings:{siteUrl:'https://ejemplo.netlify.app',siteName:'NUEVO CHACO'},categories:[],banners:[],articles:[{id:'id-1',slug:'nota-local-100',title:'Una noticia de prueba',subtitle:'Bajada de prueba',body:'Texto **informativo** <script>alert(1)</script>',status:'published',image:'https://example.com/foto.jpg',sourceName:'NORTE',sourceUrl:'https://www.diarionorte.com/',showSource:true,authorName:'Periodista',category:'Policiales',publishedAt:'2026-11-11T10:00:00Z',updatedAt:'2026-11-11T10:00:00Z'},{id:'2',slug:'sin-publicar',title:'Borrador',status:'draft'}]}));
  const result=spawnSync(process.execPath,[path.join(t,'scripts/build.mjs')],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  const html=fs.readFileSync(path.join(t,'public/noticias/nota-local-100/index.html'),'utf8');
  assert.match(html,/<title>Una noticia de prueba \| NUEVO CHACO<\/title>/);
  assert.match(html,/<figcaption><div class="source"><a href="https:\/\/www.diarionorte.com\/"/);
  assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html,/NewsArticle/);assert.equal(fs.existsSync(path.join(t,'public/noticias/sin-publicar/index.html')),false);
  const list=JSON.parse(fs.readFileSync(path.join(t,'public/data/list.json')));assert.equal('body' in list.articles[0],false);
 }finally{fs.rmSync(t,{recursive:true,force:true});}
});
test('Formularios y paneles principales están en el paquete',()=>{
 for(const f of ['index.html','admin.html','comunidad.html','clasificados.html','cuenta.html','publicidad.html','contacto.html'])assert.ok(fs.existsSync(path.join(ROOT,'public',f)),f);
 const js=fs.readFileSync(path.join(ROOT,'public/js/admin.js'),'utf8');
 for(const action of ['articleSave','articleRestore','feedTest','mediaUpload','userSave','moderate','classifiedSave','bannerSave','pollSave'])assert.ok(js.includes(action),action);
});
test('Rediseño: isotipo del PDF, tipografía Montserrat y edición visual',()=>{
 const read=name=>fs.readFileSync(path.join(ROOT,name),'utf8');
 assert.ok(fs.existsSync(path.join(ROOT,'public/images/nch-original.png')));
 assert.ok(read('scripts/index.template.html').includes('nch-original.png'));
 assert.ok(read('public/css/style.css').includes('Montserrat'));
 assert.ok(read('public/js/common.js').includes('✎ Editar portada'));
 assert.ok(read('public/js/common.js').includes('Editar este espacio publicitario'));
});
test('Redacción: publicación continua y selección RSS desde panel',()=>{
 const read=name=>fs.readFileSync(path.join(ROOT,name),'utf8');
 assert.match(read('public/js/admin.js'),/Publicar y crear otra/);
 assert.match(read('public/js/admin.js'),/Publicar seleccionadas en NUEVO CHACO/);
 assert.match(read('APPS_SCRIPT/Code.gs'),/function feedPublishSelected/);
 assert.match(read('APPS_SCRIPT/Code.gs'),/function migrarNuevoChaco/);
});
test('Comunidad de texto y fotos en clasificados',()=>{const read=name=>fs.readFileSync(path.join(ROOT,name),'utf8');assert.doesNotMatch(read('public/comunidad.html'),/id="community-photo"/);assert.doesNotMatch(read('public/js/continuous/community.js'),/communityImageUpload/);assert.match(read('public/clasificados.html'),/id="classified-file"/);assert.match(read('public/js/continuous/classifieds.js'),/classifiedImageUpload/);});
