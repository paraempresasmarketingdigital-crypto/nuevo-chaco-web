import {mediaUrl} from '../media-url.mjs';
import {api,escaped,notify as baseNotify,formObject,requiresLogin,humanDate,user} from '../api.js?v=nc7';
export async function init(root,url,breaking,articleIdFromHtml){
const $=s=>root.querySelector(s)||(breaking?.matches(s)?breaking:breaking?.querySelector(s))||null;
const notify=(where,text,error=false)=>{const el=typeof where==='string'?$(where):where;if(el)baseNotify(el,text,error);};
async function load(){try{const entries=await api('publicClassifieds');$('#classified-list').innerHTML=entries.length?entries.map(x=>`<article class="classified">${x.image?`<img loading="lazy" alt="" src="${escaped(mediaUrl(x.image))}">`:''}<span class="eyebrow">${escaped(x.category)}</span><h3>${escaped(x.title)}</h3><div class="price">${escaped(x.price||'Consultar')}</div><p>${escaped(x.description)}</p><small>${escaped(x.location)} · ${escaped(humanDate(x.createdAt))}</small><p><strong>Contacto: </strong>${escaped(x.phone)}</p></article>`).join(''):'<p class="muted">Todavía no hay clasificados aprobados.</p>';}catch(e){notify('#classified-status',e.message,true);}}
await load();
const staff=['admin1','admin2'].includes(user()?.role);
if(staff){const button=$('#classified-form button[type=submit]');if(button)button.textContent='Publicar clasificado ahora';}
async function uploadClassifiedPhoto(file){const img=await createImageBitmap(file),f=Math.min(1,1300/img.width),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*f);canvas.height=Math.round(img.height*f);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);const blob=await new Promise(ok=>canvas.toBlob(ok,'image/webp',.75));if(!blob||blob.size>1000000)throw Error('Imagen demasiado grande.');const base64=await new Promise((ok,bad)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=bad;r.readAsDataURL(blob);});return (await api('classifiedImageUpload',{mime:'image/webp',base64})).url;}

$('#classified-form')?.addEventListener('submit',async e=>{e.preventDefault();if(!requiresLogin())return;try{const d=formObject(e.target);const file=$('#classified-file')?.files?.[0];if(file){notify('#classified-status','Subiendo foto…');d.image=await uploadClassifiedPhoto(file);}await api('classifiedCreate',d);notify('#classified-status',staff?'Clasificado publicado correctamente.':'Tu aviso se envió a moderación.');e.target.reset();if(staff)await load();}catch(err){notify('#classified-status',err.message,true);}});
}
