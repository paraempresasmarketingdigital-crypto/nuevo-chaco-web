import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {frontParts,markupKey,headerShell} from '../public/js/front.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('La portada compilada tiene todos los espacios preparados desde el primer HTML',()=>{
 const h=read('public/index.html');for(const id of ['lead-container','news-grid','policiales-grid','ad-top','ad-inline','ad-side'])assert.match(h,new RegExp('id="'+id+'" data-nc-markup="[0-9]+-[a-f0-9]+"'));
 assert.match(h,/data-radio-placeholder/);assert.match(h,/nc-editorial-bar/);assert.match(h,/nc-ticker-group.*nc-ticker-link/);
});
test('La huella editorial ignora campos que no modifican el HTML de portada',()=>{
 const a={id:'1',slug:'test',title:'Noticia',subtitle:'Bajada',image:'https://example.org/foto.jpg',category:'Actualidad',publishedAt:'2026-11-29T12:00:00Z'};
 const link=x=>'/noticias/'+x.slug+'/',src=x=>x;
 const old=frontParts([a],[],link,src),same=frontParts([{...a,body:'texto nuevo',updatedAt:'otro'}],[],link,src),newer=frontParts([{...a,title:'Otro titular'}],[],link,src);
 assert.equal(markupKey(old.lead),markupKey(same.lead));assert.notEqual(markupKey(old.lead),markupKey(newer.lead));
});
