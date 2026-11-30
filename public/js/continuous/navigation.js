import {mediaUrl} from '../media-url.mjs';
import {escaped} from '../api.js?v=nc7';
const modules={home:'site',live:'live-article',article:'article',community:'community',classifieds:'classifieds',contact:'contact',account:'account'};
const known={'/':'home','/index.html':'home','/noticia.html':'live','/noticia':'live','/comunidad.html':'community','/comunidad':'community','/clasificados.html':'classifieds','/clasificados':'classifieds','/contacto.html':'contact','/contacto':'contact','/cuenta.html':'account','/cuenta':'account','/publicidad.html':'plain','/publicidad':'plain'};
function kind(u){return u.origin===location.origin&&(known[u.pathname]||(/^\/noticias\/[a-z0-9-]+\/?$/i.test(u.pathname)?'article':null));}
function actual(u){return u.pathname+u.search+u.hash;}
function articleId(doc){const s=[...doc.querySelectorAll('script:not([src])')].map(x=>x.textContent).find(x=>x.includes('window.NC_ARTICLE_ID='));try{return JSON.parse(s.match(/window\.NC_ARTICLE_ID\s*=\s*("(?:[^"\\]|\\.)*")/)[1]);}catch{return '';}}
async function updateAds(root){const points=[['ad-top','cabecera'],['ad-inline','entre-noticias'],['ad-side','lateral'],['ad-article','lateral']];if(!points.some(([id])=>root.querySelector('#'+id)))return;try{const r=await fetch('/api/banners'),d=await r.json();if(!d.ok)return;for(const [id,pos] of points){const el=root.querySelector('#'+id),a=d.data.find(x=>x.placement===pos);if(el&&a&&/^https:\/\//i.test(a.image)){el.innerHTML=`<div class="ad-card"><span>PUBLICIDAD</span><a target="_blank" rel="noopener sponsored noreferrer" href="${escaped(/^https:\/\//i.test(a.url)?a.url:'/publicidad.html')}"><img loading="lazy" src="${escaped(mediaUrl(a.image))}" alt="${escaped(a.title||'Publicidad')}"></a></div>`;}}}catch{}}
export function startNavigation(afterPage){
 if(!kind(new URL(location.href))||!document.querySelector('.site-header')||!document.querySelector('main'))return;
 let seq=0,controller,current=new URL(location.href);
 history.replaceState({...history.state,ncRadio:true,scroll:scrollY},'',location.href);history.scrollRestoration='manual';
 function active(u){document.querySelectorAll('.nav a').forEach(a=>{const x=new URL(a.href);a.classList.toggle('active',x.pathname===u.pathname&&x.search===u.search);});}
 function init(root,u,type,id,prepared=false){window.NC_ARTICLE_ID=id||'';afterPage();active(u);if(type!=='home')void updateAds(root);if(!prepared&&modules[type])void import('./'+modules[type]+'.js?v=nc7').then(m=>{if(root.isConnected)return m.init(root,u,document.querySelector('#breaking'),id);}).then(()=>{if(root.isConnected&&['article','home','live'].includes(type))void updateAds(root);}).catch(e=>console.warn('Vista NC:',e));}
 async function go(target,{pop=false,restore=0}={}){
  const type=kind(target);if(!type)return;const id=++seq;controller?.abort();controller=new AbortController();document.querySelector('main')?.setAttribute('aria-busy','true');
  try{const r=await fetch(target.pathname+target.search,{signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);const doc=new DOMParser().parseFromString(await r.text(),'text/html');const next=doc.querySelector('main');if(!next||!doc.querySelector('.site-header'))throw Error('Página no disponible');if(id!==seq)return;
   const root=document.importNode(next,true), sourceBreaking=doc.querySelector('#breaking');
   const breaking=sourceBreaking?document.importNode(sourceBreaking,true):null;
   // Keep the masthead and radio alive; category results are rendered from the cached snapshot.
   
   if(type==='home'&&(target.searchParams.has('seccion')||target.searchParams.has('q'))){for(const selector of ['#lead-container','#news-grid','#policiales-grid']){const el=root.querySelector(selector);if(el)el.replaceChildren();}}
   if(!pop){history.replaceState({...history.state,scroll:scrollY},'',location.href);history.pushState({ncRadio:true,scroll:0},'',actual(target));}
   document.querySelector('#breaking')?.remove();if(breaking)document.querySelector('.site-header').after(breaking);
   document.querySelector('main').replaceWith(root);const foot=doc.querySelector('footer');if(foot&&document.querySelector('footer'))document.querySelector('footer').replaceWith(document.importNode(foot,true));
   document.body.dataset.page=type==='home'?'home':'';document.body.dataset.front=type==='home'&&!target.searchParams.has('seccion')&&!target.searchParams.has('q')?'cover':'';document.title=doc.title;current=target;
   for(const selector of ['link[rel="canonical"]','meta[name="description"]','meta[property^="og:"]','script[type="application/ld+json"]']){document.head.querySelectorAll(selector).forEach(n=>n.remove());doc.head.querySelectorAll(selector).forEach(n=>document.head.append(document.importNode(n,true)));}
   document.querySelector('.nav-more')?.removeAttribute('open');window.scrollTo({top:restore,left:0,behavior:'instant'});if(target.hash){try{document.getElementById(decodeURIComponent(target.hash.slice(1)))?.scrollIntoView();}catch{}}
   init(root,target,type,articleId(doc));
  }catch(e){if(id!==seq||e.name==='AbortError')return;console.warn('Navegación NC:',e);location.href=actual(target);}finally{if(id===seq)document.querySelector('main')?.removeAttribute('aria-busy');}
 }
 document.addEventListener('click',e=>{if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const a=e.target.closest('a[href]');if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;const raw=a.getAttribute('href');if(raw.startsWith('#'))return;const u=new URL(a.href);if(!kind(u))return;e.preventDefault();void go(u);});
 document.addEventListener('submit',e=>{if(e.target.id!=='search-form')return;e.preventDefault();const u=new URL('/',location.origin);u.search=new URLSearchParams(new FormData(e.target));void go(u);});
 window.addEventListener('popstate',e=>{const u=new URL(location.href);if(!kind(u))return location.reload();if(u.pathname===current.pathname&&u.search===current.search){current=u;return;}void go(u,{pop:true,restore:e.state?.scroll||0});});
 init(document.querySelector('main'),current,kind(current),articleId(document));
}
