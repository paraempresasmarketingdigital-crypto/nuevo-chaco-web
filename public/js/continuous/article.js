import {mediaUrl} from '../media-url.mjs';
import {api,escaped,notify as baseNotify,humanDate} from '../api.js?v=nc7';
export async function init(root,url,breaking,articleIdFromHtml){
const $=s=>root.querySelector(s)||(breaking?.matches(s)?breaking:breaking?.querySelector(s))||null;
const notify=(where,text,error=false)=>{const el=typeof where==='string'?$(where):where;if(el)baseNotify(el,text,error);};
try{
  const comments=await api('publicComments',{articleId:articleIdFromHtml});
  $('#comments-list').innerHTML=comments.length?comments.map(x=>`<div class="comment"><b>${escaped(x.userName)}</b><small> · ${escaped(humanDate(x.createdAt))}</small><p>${escaped(x.body)}</p></div>`).join(''):'<p class="muted">Todavía no hay comentarios.</p>';
}catch(e){notify('#comment-status',e.message,true);}
$('#comment-form').addEventListener('submit',async e=>{
  e.preventDefault();const button=$('#comment-form button');button.disabled=true;
  try{await api('commentCreate',{articleId:articleIdFromHtml,body:$('#comment-form textarea').value});notify('#comment-status','Comentario enviado a moderación.');$('#comment-form').reset();}
  catch(err){notify('#comment-status',err.message,true);}finally{button.disabled=false;}
});
try{const data=await(await fetch('/data/list.json')).json();const ad=(data.banners||[]).find(x=>x.placement==='lateral');if(ad&&$('#ad-article'))$('#ad-article').innerHTML=ad.image?`<span>PUBLICIDAD</span><a target="_blank" rel="noopener sponsored noreferrer" href="${escaped(ad.url)}"><img src="${escaped(mediaUrl(ad.image))}" alt="${escaped(ad.title)}"></a>`:`<span>PUBLICIDAD</span><strong>${escaped(ad.title)}</strong>`;$('#more-news').innerHTML=(data.articles||[]).filter(x=>x.id!==articleIdFromHtml).slice(0,6).map(x=>`<a class="aside-link" href="/noticias/${encodeURIComponent(x.slug)}/"><span class="asidetag">${escaped(x.category)}</span>${escaped(x.title)}</a>`).join('');}catch{}
}
