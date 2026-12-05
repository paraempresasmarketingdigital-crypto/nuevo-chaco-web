import {columnistsMarkup} from '../columnists.mjs?v=nc11';
import {frontParts,markupKey} from '../front.mjs?v=nc8';
import {mediaUrl} from '../media-url.mjs';
let staticSnapshot=null,staticRequest=null,liveSnapshot=null,liveRequest=null,liveAt=0,staticAt=0;
function getStatic(){if(staticSnapshot&&Date.now()-staticAt<60000)return Promise.resolve(staticSnapshot);return staticRequest??=fetch('/data/list.json',{signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error('Índice no disponible');return r.json();}).then(d=>{staticAt=Date.now();return staticSnapshot=d;}).catch(()=>staticSnapshot).finally(()=>staticRequest=null);}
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

const src=value=>mediaUrl(value,location.origin,{relative:true})||'/images/placeholder.svg';
let articles=[], lastData=null;
const desired=new Map();
function setHtml(selector,markup){const el=$(selector);if(!el||desired.get(selector)===markup)return;desired.set(selector,markup);const key=markupKey(markup);if(el.dataset.ncMarkup===key)return;el.dataset.ncMarkup=key;const template=document.createElement('template');template.innerHTML=markup;el.replaceChildren(template.content);}
function setText(selector,text){const el=$(selector);if(el&&el.textContent!==text)el.textContent=text;}
function publishHeadlines(){if(root.isConnected)document.dispatchEvent(new CustomEvent('nc:headlines',{detail:articles.slice(0,8).map(a=>({title:a.title,url:link(a)}))}));}
root.ncPublishHeadlines=publishHeadlines;
function render(data){
 if(!data||data===lastData)return;lastData=data;
 articles=(data.articles||[]).filter(a=>a.status==='published'&&(!a.expiresAt||a.permanent===true||a.permanent==='true'||Date.parse(a.expiresAt)>Date.now()));
 const s=data.settings||{},parts=frontParts(articles,data.banners,link,src,section,term);
 publishHeadlines();
 if(s.about)setText('#page-subtitle',s.about);
 if($('#breaking')){$('#breaking').hidden=!s.breakingText;setText('#breaking-text',s.breakingText||'');}
 setText('#page-title',section||(term?`Resultados de «${q.get('q')}»`:(s.heroTitle||'La actualidad del Chaco, en primer plano')));
 setText('#news-count',parts.count?parts.count+' publicaciones':'');
 setText('#list-heading',section|| (term?'Resultados de búsqueda':'Más noticias del Chaco'));
 setHtml('#lead-container',parts.lead);setHtml('#news-grid',parts.grid);setHtml('#policiales-grid',parts.police);
 const pg=$('#policiales-grid');if(pg){pg.hidden=!!(section||term);if(pg.previousElementSibling)pg.previousElementSibling.hidden=pg.hidden;}
 if(section){const cta=$('.newsroom-cta');if(cta){cta.href='/admin/#articles?category='+encodeURIComponent(section);cta.textContent='+ Añadir noticia en '+section;}}
 if(section==='Columnistas'){const profiles=Array.isArray(data.columnists)?data.columnists:[];setHtml('#lead-container','');setHtml('#news-grid',columnistsMarkup(profiles,link,src,q.get('autor')||'',term,q.get('pagina')||1));setText('#news-count',profiles.length+' columnistas');setText('#list-heading','Columnistas');const cta=$('.newsroom-cta');if(cta){cta.href='/admin/#columnists';cta.textContent='+ Crear columnista';}}
 setHtml('#ad-top',parts.top);setHtml('#ad-inline',parts.inline);setHtml('#ad-side',parts.side);
 if(root.isConnected)delete document.body.dataset.ncQueryPending;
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
 const snapshot=await getStatic();
 if(snapshot)compiled=new Map((snapshot.articles||[]).map(a=>[a.id,a]));
 const initial=liveSnapshot||snapshot;
 if(initial)render(initial);
 else if(!root.querySelector('.lead-card')||section||term)render({articles:[],settings:{},banners:[]});
 // Never replace a populated static page with an unavailable response. Subsequent
 // updates patch only changed slots; an identical index preserves the image DOM.
 void pending.then(fresh=>{if(fresh&&fresh!==initial)render(fresh);});
}
