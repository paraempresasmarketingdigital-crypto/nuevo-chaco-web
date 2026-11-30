import {frontSelection,frontMarkup,newsCard} from '../front.mjs';
import {mediaUrl} from '../media-url.mjs';
import {esc,short,dateAR,safeUrl} from '../markdown.mjs';
import {richPlain} from '../richtext.mjs';
let staticSnapshot=null,staticRequest=null,liveSnapshot=null,liveRequest=null,liveAt=0,staticAt=0;
function getStatic(){if(staticSnapshot&&Date.now()-staticAt<60000)return Promise.resolve(staticSnapshot);return staticRequest??=fetch('/data/list.json').then(r=>{if(!r.ok)throw Error('Índice no disponible');return r.json();}).then(d=>{staticAt=Date.now();return staticSnapshot=d;}).catch(()=>staticSnapshot).finally(()=>staticRequest=null);}
function getLive(){if(liveSnapshot&&Date.now()-liveAt<60000)return Promise.resolve(liveSnapshot);return liveRequest??=fetch('/api/news').then(async r=>{const v=await r.json();if(!r.ok||!v.ok||!Array.isArray(v.data?.articles))throw Error('Noticias no disponibles');liveAt=Date.now();return liveSnapshot=v.data;}).catch(()=>null).finally(()=>liveRequest=null);}
export async function init(root,url,breaking,articleIdFromHtml){
const $=s=>root.querySelector(s)||(breaking?.matches(s)?breaking:breaking?.querySelector(s))||null;
const q=url.searchParams,section=q.get('seccion')||'',term=(q.get('q')||'').trim().toLocaleLowerCase('es-AR');
if(root.isConnected)document.body.dataset.front=section||term?'listing':'cover';
// Preferimos el HTML estático cuando está actualizado; si GitHub no publicó aún, abrimos la noticia en vivo.
let compiled=new Map();
const link=a=>{
  const s=compiled.get(a.id);
  return s&&s.updatedAt===a.updatedAt?'/noticias/'+encodeURIComponent(a.slug)+'/':'/noticia.html?slug='+encodeURIComponent(a.slug);
};

function card(a){return newsCard(a,link,mediaUrl);}
function banner(b,wide=false){if(!b)return wide?`<div class="ad-banner"><strong>Tu marca puede estar aquí</strong><span>PUBLICIDAD · Anunciá en NUEVO CHACO</span><a href="/publicidad.html">Consultar espacios</a></div>`:`<div class="ad-slot"><span>PUBLICIDAD</span><b>Tu marca puede estar aquí</b><small>Anunciá en NUEVO CHACO</small><a href="/publicidad.html">Consultar espacios</a></div>`;
  const url=safeUrl(b.url)||'/publicidad.html';return `<div class="ad-card"><span>PUBLICIDAD</span><a href="${esc(url)}" target="_blank" rel="noopener sponsored noreferrer">${b.image?`<img src="${esc(mediaUrl(b.image))}" alt="${esc(b.title)}">`:`<strong>${esc(b.title)}</strong>`}</a></div>`;
}
let articles=[];
 function render(data){
 articles=(data.articles||[]).filter(a=>a.status==='published'&&(!a.expiresAt||a.permanent===true||a.permanent==='true'||Date.parse(a.expiresAt)>Date.now()));const s=data.settings||{},b=data.banners||[];
 document.dispatchEvent(new CustomEvent('nc:headlines',{detail:articles.slice(0,8).map(a=>({title:a.title,url:link(a)}))}));
 if($('#page-subtitle')&&s.about)$('#page-subtitle').textContent=s.about;
 if($('#breaking')){$('#breaking').hidden=!s.breakingText;$('#breaking-text').textContent=s.breakingText||'';}
 const filtered=articles.filter(a=>(!section||String(a.category).toLocaleLowerCase('es-AR')===section.toLocaleLowerCase('es-AR'))&&(!term||[a.title,a.subtitle,a.category,a.authorName].join(' ').toLocaleLowerCase('es-AR').includes(term)));
 $('#page-title').textContent=section||(term?`Resultados de «${q.get('q')}»`:(s.heroTitle||'La actualidad del Chaco, en primer plano'));
 $('#news-count').textContent=filtered.length?filtered.length+' publicaciones':'';
 if(section||term){$('#list-heading').textContent=section||'Resultados de búsqueda';$('#lead-container').innerHTML='';const cta=$('.newsroom-cta');if(cta&&section){cta.href='/admin/#articles?category='+encodeURIComponent(section);cta.textContent='+ Añadir noticia en '+section;}}
 else {$('#lead-container').innerHTML=frontMarkup(filtered,link,mediaUrl);$('#list-heading').textContent='Más noticias del Chaco';}
 const listed=(section||term?filtered:frontSelection(filtered).remaining).slice(0,60);
 $('#news-grid').innerHTML=listed.length?listed.map(card).join(''):(filtered.length?'':'<div class="empty"><h2>No hay noticias disponibles</h2><p>Podés consultar otras secciones o volver más tarde.</p></div>');
 $('#policiales-grid').innerHTML=articles.filter(a=>String(a.category).toLowerCase()==='policiales').slice(0,4).map(card).join('')||'<p class="muted">Todavía no hay publicaciones en esta sección.</p>';
 if(section||term){const pg=$('#policiales-grid');if(pg){pg.hidden=true;if(pg.previousElementSibling)pg.previousElementSibling.hidden=true;}}
 const activeBanner=placement=>b.filter(x=>x.placement===placement&&safeUrl(x.image)).at(-1);
 const top=activeBanner('cabecera');$('#ad-top').innerHTML=top?banner(top,true):'';
 $('#ad-inline').innerHTML=banner(activeBanner('entre-noticias'),true);
 $('#ad-side').innerHTML=banner(activeBanner('lateral'));
 
 }
 // Guardamos únicamente la noticia elegida en esta pestaña para abrirla sin otra espera.
 root.addEventListener('click',event=>{
   const el=event.target.closest('a[href*="/noticia.html?slug="]');
   if(!el)return;
   try{
     const target=new URL(el.href,location.origin),selected=articles.find(x=>x.slug===target.searchParams.get('slug'));
     if(!selected||!selected.body||selected.status!=='published'||(selected.expiresAt&&!([true,'true'].includes(selected.permanent))&&Date.parse(selected.expiresAt)<=Date.now()))return;
     sessionStorage.setItem('nc_article_shortcache',JSON.stringify({at:Date.now(),item:selected}));
     sessionStorage.setItem('nc_related_shortcache',JSON.stringify(articles.slice(0,25).map(({id,slug,title,category})=>({id,slug,title,category}))));
   }catch{}
 },true);
 const pending=getLive();
 const snapshot=await getStatic();if(!root.isConnected)return;
 if(snapshot){compiled=new Map((snapshot.articles||[]).map(a=>[a.id,a]));render(snapshot);}
 if(!snapshot&&!liveSnapshot&&!root.querySelector('.lead-card'))render({articles:[],settings:{},banners:[]});
 if(liveSnapshot)render(liveSnapshot);
 void pending.then(fresh=>{if(root.isConnected&&fresh)render(fresh);});
}
