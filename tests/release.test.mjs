import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mediaUrl} from '../public/js/media-url.mjs';
import {richHtml} from '../public/js/richtext.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Portada publicada y plantilla comparten identidad y versión',()=>{
 for(const p of ['public/index.html','scripts/index.template.html']){const html=read(p);assert.match(html,/<body class="nc-editorial-v12"/);assert.match(html,/nch-original.png/);assert.match(html,/common\.js\?v=nc8/);assert.match(html,/style\.css\?v=nc8/);}
 assert.match(read('public/css/style.css'),/\.nc-front-leads \.lead-card>\.lead-copy\{position:static/);
});
test('Las fotografías históricas estáticas apuntan al host actual',()=>{
 const old='https://diariodigitalnuevochaco.netlify.app/.netlify/functions/media?key=b6e70d8f72894ef78f38a3d76c8ca965.webp';
 const render=u=>mediaUrl(u,'https://diariodigitalnuevochaco.pages.dev',{relative:true});
 assert.equal(render(old),'/api/media?key=b6e70d8f72894ef78f38a3d76c8ca965.webp');
 assert.match(richHtml('NC_RICH_V1:'+JSON.stringify({blocks:[{type:'image',src:old}]}),render),/src="\/api\/media\?key=/);
});
