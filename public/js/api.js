export const $=(q,root=document)=>root.querySelector(q);
export const $$=(q,root=document)=>[...root.querySelectorAll(q)];
export const token=()=>sessionStorage.getItem('nc_token')||'';
export const user=()=>{try{return JSON.parse(sessionStorage.getItem('nc_user')||'null');}catch{return null;}};
export const setSession=data=>{sessionStorage.setItem('nc_token',data.token);sessionStorage.setItem('nc_user',JSON.stringify(data.user));};
export const logout=()=>{sessionStorage.removeItem('nc_token');sessionStorage.removeItem('nc_user');};
export async function api(action,values={}){
  let r;try{r=await fetch('/api/v1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,token:token(),...values}),cache:'no-store'});}catch(e){throw Error('No se pudo conectar con el servidor editorial de NUEVO CHACO. Comprobá tu conexión y volvé a intentar. Detalle: '+String(e.message||e));}
  let d;try{d=await r.json();}catch{throw Error('El servidor editorial no devolvió JSON (HTTP '+r.status+'). Revisá la función /api/v1 de Cloudflare.');}
  if(!r.ok||!d.ok)throw Error(d.error||`Error HTTP ${r.status}`);
  return d.data;
}
export const notify=(where,text,error=false)=>{const node=typeof where==='string'?$(where):where;if(node){node.textContent=text;node.style.color=error?'#b33039':'#18365f';}};
export const formObject=form=>Object.fromEntries(new FormData(form).entries());
export function requiresLogin(){if(!user()){location.href='/cuenta.html?volver='+encodeURIComponent(location.pathname);return false;}return true;}
export function escaped(s){return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
export const statusBadge=s=>`<span class="badge ${escaped(s)}">${escaped(s)}</span>`;
export function humanDate(s){if(!s)return'';try{return new Date(s).toLocaleString('es-AR',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Argentina/Buenos_Aires'});}catch{return '';}}
