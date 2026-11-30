import {api,setSession,user,logout,notify as baseNotify,formObject} from '../api.js?v=nc8';
export async function init(root,url,breaking,articleIdFromHtml){
const $=s=>root.querySelector(s)||(breaking?.matches(s)?breaking:breaking?.querySelector(s))||null;
const notify=(where,text,error=false)=>{const el=typeof where==='string'?$(where):where;if(el)baseNotify(el,text,error);};
const logged=user();if(logged){$('#logged').classList.remove('hide');$('#identity').textContent=logged.name+' · '+logged.role;}
$('#logout')?.addEventListener('click',()=>{logout();location.reload();});
for(const name of ['login','signup']){
 const form=$('#'+name);form?.addEventListener('submit',async ev=>{ev.preventDefault();const btn=form.querySelector('button');btn.disabled=true;
   try{const d=await api(name,formObject(form));setSession(d);const back=url.searchParams.get('volver');location.href=back&&back.startsWith('/')&&!back.startsWith('//')?back:(['admin1','admin2','journalist'].includes(d.user.role)?'/admin/':'/comunidad.html');}
   catch(e){notify('#'+name+'-status',e.message,true);}finally{btn.disabled=false;}
 });
}
}
