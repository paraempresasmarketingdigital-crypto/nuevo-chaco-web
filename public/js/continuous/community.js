import {api,escaped,notify as baseNotify,formObject,user,requiresLogin,humanDate} from '../api.js?v=nc7';
export async function init(root,url,breaking,articleIdFromHtml){
const $=s=>root.querySelector(s)||(breaking?.matches(s)?breaking:breaking?.querySelector(s))||null;
const notify=(where,text,error=false)=>{const el=typeof where==='string'?$(where):where;if(el)baseNotify(el,text,error);};
const msg=where=>e=>notify(where,e.message,true);
async function load(){
 try{const [posts,polls]=await Promise.all([api('publicCommunity'),api('publicPolls')]);
   $('#threads').innerHTML=posts.length?posts.map(p=>`<article class="community-post"><span class="eyebrow">Comunidad</span><h3>${escaped(p.title)}</h3><small>${escaped(p.userName)} · ${escaped(humanDate(p.createdAt))}</small><p>${escaped(p.body)}</p><button class="btn outline small report" data-kind="community" data-id="${p.id}">Denunciar</button></article>`).join(''):'<p class="muted">Todavía no hay publicaciones aprobadas.</p>';
   $('#polls').innerHTML=polls.map(p=>`<div class="poll"><h3>${escaped(p.question)}</h3>${p.options.map((o,i)=>`<button class="vote" data-id="${p.id}" data-index="${i}" ${p.hasVoted?'disabled':''}>${escaped(o)}${p.hasVoted?' · '+p.counts[i]+' votos':''}</button>`).join('')}</div>`).join('')||'<p class="muted">No hay encuestas abiertas.</p>';
 }catch(e){notify('#community-status',e.message,true);}
}
await load();
$('#post-form')?.addEventListener('submit',async e=>{e.preventDefault();if(!requiresLogin())return;const button=$('#community-submit');button.disabled=true;try{const form=e.target;const saved=await api('communityCreate',formObject(form));notify('#community-status',saved.published?'Publicación visible en la comunidad.':'Publicación enviada a moderación.');form.reset();await load();}catch(e){msg('#community-status')(e);}finally{button.disabled=false;}});
$('#polls')?.addEventListener('click',async e=>{const btn=e.target.closest('.vote');if(!btn)return;if(!requiresLogin())return;try{await api('pollVote',{id:btn.dataset.id,optionIndex:Number(btn.dataset.index)});await load();}catch(e){msg('#community-status')(e);}});
$('#threads')?.addEventListener('click',async e=>{const btn=e.target.closest('.report');if(!btn)return;if(!requiresLogin())return;const reason=prompt('Motivo de la denuncia (mínimo 5 caracteres):');if(!reason)return;try{await api('reportCreate',{targetType:btn.dataset.kind,targetId:btn.dataset.id,reason});notify('#community-status','Denuncia recibida.');}catch(e){msg('#community-status')(e);}});
// Mensajería entre lectores, con buscador y bloqueo.
$('#account-name').textContent=user()?.name||'Visitante';
$('#message-form')?.addEventListener('submit',async e=>{e.preventDefault();if(!requiresLogin())return;try{await api('messageSend',formObject(e.target));notify('#community-status','Mensaje enviado.');e.target.reset();await loadInbox();}catch(e){msg('#community-status')(e);}});
async function loadInbox(){if(!user())return;try{const [dir,msgs]=await Promise.all([api('publicDirectory'),api('inbox')]);$('#toId').innerHTML='<option value="">Elegí un destinatario</option>'+dir.filter(x=>x.id!==user().id).map(x=>`<option value="${x.id}">${escaped(x.name)} (${escaped(x.role)})</option>`).join('');$('#inbox').innerHTML=msgs.map(x=>`<div class="comment"><b>${escaped(x.fromName)}</b> → ${escaped(x.toName)}<p>${escaped(x.body)}</p><small>${escaped(humanDate(x.createdAt))}</small>${x.fromId!==user().id?`<button class="btn small outline block-person" data-id="${x.fromId}">Bloquear remitente</button>`:''}</div>`).join('')||'<p class="muted">No tenés mensajes.</p>';}catch(e){msg('#community-status')(e);}}
await loadInbox();
$('#inbox')?.addEventListener('click',async e=>{const b=e.target.closest('.block-person');if(!b)return;if(!confirm('¿Bloquear mensajes de esta persona?'))return;try{await api('blockUser',{toId:b.dataset.id,block:true});notify('#community-status','Usuario bloqueado.');}catch(e){msg('#community-status')(e);}});
}
