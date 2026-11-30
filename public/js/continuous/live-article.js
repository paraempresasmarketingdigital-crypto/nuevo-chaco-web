import {mediaUrl} from '../media-url.mjs';
import {api,escaped,user,notify as baseNotify,humanDate} from '../api.js?v=nc7';
import {richHtml} from '../richtext.mjs';
export async function init(root,url,breaking,articleIdFromHtml){
const $=s=>root.querySelector(s)||(breaking?.matches(s)?breaking:breaking?.querySelector(s))||null;
const notify=(where,text,error=false)=>{const el=typeof where==='string'?$(where):where;if(el)baseNotify(el,text,error);};
const slug=url.searchParams.get('slug')||'';
const link=a=>a.compiled?'/noticias/'+encodeURIComponent(a.slug)+'/':'/noticia.html?slug='+encodeURIComponent(a.slug);
async function load(){
 const r=await fetch('/api/news?slug='+encodeURIComponent(slug));
 const d=await r.json();if(!r.ok||!d.ok||!d.data)throw Error(d.error||'No se pudo obtener la noticia.');return d.data;
}
function cachedArticle(){
 try{const d=JSON.parse(sessionStorage.getItem('nc_article_shortcache')||'null');const a=d?.item;
   if(a&&a.slug===slug&&a.status==='published'&&a.body&&Date.now()-d.at<45000&&(!a.expiresAt||a.permanent===true||a.permanent==='true'||Date.parse(a.expiresAt)>Date.now()))return a;
 }catch{}return null;
}
function showArticle(a){
 if(root.isConnected)document.title=a.title+' | NUEVO CHACO';
 const source=a.sourceName&&a.sourceUrl&&a.showSource!==false&&a.showSource!=='false'?`<a href="${escaped(a.sourceUrl)}" target="_blank" rel="noopener noreferrer nofollow">Fuente: ${escaped(a.sourceName)}</a>`:'';
 $('#live-article').innerHTML=`<div class="eyebrow">${escaped(a.category||'Actualidad')}</div><h1 class="article-title">${escaped(a.title)}</h1>${a.subtitle?`<p class="article-subtitle">${escaped(a.subtitle)}</p>`:''}<div class="byline">${escaped(a.authorName||'Redacción NUEVO CHACO')} · ${escaped(humanDate(a.publishedAt))}</div>${a.image?`<figure class="article-hero"><img src="${escaped(mediaUrl(a.image))}" alt="${escaped(a.imageAlt||a.title)}">${source?`<figcaption class="source">${source}</figcaption>`:''}</figure>`:source?`<div class="source">${source}</div>`:''}<div class="article-body">${richHtml(a.body||'',mediaUrl)}</div>`;
 const staff=user();if(staff&&['admin1','admin2','journalist'].includes(staff.role)){const aLink=document.createElement('a');aLink.className='editor-article-link';aLink.href='/admin/#articles?edit='+encodeURIComponent(a.id);aLink.textContent='Editar esta noticia';$('#live-article').prepend(aLink);}
}
async function loadComments(a){
 try{const comments=await api('publicComments',{articleId:a.id});$('#comments-list').innerHTML=comments.length?comments.map(x=>`<div class="comment"><b>${escaped(x.userName)}</b><small> · ${escaped(humanDate(x.createdAt))}</small><p>${escaped(x.body)}</p></div>`).join(''):'<p class="muted">Todavía no hay comentarios.</p>';}
 catch{$('#comments-list').innerHTML='<p class="muted">Los comentarios están temporalmente no disponibles.</p>';}
 $('#comment-form').onsubmit=async e=>{e.preventDefault();const button=$('#comment-form button');button.disabled=true;try{await api('commentCreate',{articleId:a.id,body:$('#comment-form textarea').value});notify('#comment-status','Comentario enviado a moderación.');$('#comment-form').reset();}catch(err){notify('#comment-status',err.message,true);}finally{button.disabled=false;}};
}
async function loadRelated(a){
 let list;try{list=JSON.parse(sessionStorage.getItem('nc_related_shortcache')||'null');}catch{}
 if(!Array.isArray(list)||!list.length){try{const r=await fetch('/data/list.json');const d=await r.json();if(r.ok&&Array.isArray(d.articles))list=d.articles.map(x=>({...x,compiled:true}));}catch{}}
 if(!Array.isArray(list)||!list.length){try{const r=await fetch('/api/news');const d=await r.json();list=d.ok?d.data.articles:[];}catch{list=[];}}
 $('#more-news').innerHTML=list.filter(x=>x.id!==a.id).slice(0,6).map(x=>`<a class="aside-link" href="${link(x)}"><span class="asidetag">${escaped(x.category)}</span>${escaped(x.title)}</a>`).join('');
}
async function main(){
 if(!/^[a-z0-9-]{3,120}$/.test(slug))throw Error('Dirección de noticia inválida.');
 const early=cachedArticle();
 if(early){showArticle(early);void loadComments(early);void loadRelated(early);}
 try{
   const fresh=await load();
   if(!early||fresh.updatedAt!==early.updatedAt||fresh.body!==early.body||fresh.image!==early.image)showArticle(fresh);
   if(!early){void loadComments(fresh);void loadRelated(fresh);}
 }catch(e){if(early)console.warn('No se pudo actualizar la noticia desde la red:',e);else throw e;}
}
await main().catch(e=>{$('#live-article').innerHTML='<h1>Noticia no disponible</h1><p>'+escaped(e.message)+'</p><p><a href="/">Volver a la portada</a></p>';$('.comments').hidden=true;});
}
