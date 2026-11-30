import {escaped} from '../api.js?v=nc8';
export async function init(root,url,breaking,articleIdFromHtml){
const $=s=>root.querySelector(s)||(breaking?.matches(s)?breaking:breaking?.querySelector(s))||null;
try{const s=(await(await fetch('/data/list.json')).json()).settings;$('#contact-email').innerHTML=`<a href="mailto:${escaped(s.contactEmail||'')}" class="btn">${escaped(s.contactEmail||'Correo aún no configurado')}</a>`;$('#about').textContent=s.about||'';}catch{}
}
