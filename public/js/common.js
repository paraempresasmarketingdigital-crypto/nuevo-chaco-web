import {mountHeaderTV,syncHeaderTV} from './header-tv.mjs?v=nc-tv17';
import {navMarkup} from './front.mjs?v=nc11';
import {mediaUrl} from './media-url.mjs';
import {api,escaped,user} from './api.js?v=nc8';
import {mountRadio} from './continuous/radio.js?v=nc-tv17';
import {mountEditorialBar,updateSocialPanel} from './editorial-bar.js?v=nc8';
import {startNavigation} from './continuous/navigation.js?v=nc11';
const publicPage=!location.pathname.startsWith('/admin');
// Los tres accesos permanecen visibles; solo se habilitan con una URL válida.
const ncNetworks=[
 ['facebookUrl','Facebook','facebook.com','#1877f2','<path fill="currentColor" d="M14 21v-8h2.7l.4-3H14V8.1c0-.9.3-1.5 1.6-1.5h1.6V3.9c-.3 0-1.3-.1-2.4-.1-2.5 0-4.3 1.5-4.3 4.4V10H8v3h2.5v8z"/>'],
 ['instagramUrl','Instagram','instagram.com','#b52b78','<rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.8" r="1.2" fill="currentColor"/>'],
 ['youtubeUrl','YouTube','youtube.com','#e00019','<rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor"/><path d="M10 8.5 16 12 10 15.5z" fill="white"/>']
];
function renderHeaderSocial(settings={}){
 const media=document.querySelector('.nc-header-media');if(!media)return;
 let row=media.querySelector('.nc-header-social');
 if(!row){row=document.createElement('div');row.className='nc-header-social';row.setAttribute('role','group');row.setAttribute('aria-label','Redes sociales de Nuevo Chaco');Object.assign(row.style,{display:'flex',justifyContent:'flex-end',alignItems:'center',flexWrap:'wrap',gap:'7px',marginTop:'7px'});media.append(row);}
 row.replaceChildren();
 for(const [key,label,host,color,art] of ncNetworks){
  let href='';try{const u=new URL(settings[key]);const validHost=u.hostname===host||u.hostname.endsWith('.'+host)||(key==='youtubeUrl'&&u.hostname==='youtu.be');if(u.protocol==='https:'&&validHost&&!u.username&&!u.password)href=u.href;}catch{}
  const item=document.createElement(href?'a':'span');
  if(href){item.href=href;item.target='_blank';item.rel='noopener noreferrer';}else{item.setAttribute('role','link');item.setAttribute('aria-disabled','true');}
  item.setAttribute('aria-label',href?label:label+' (próximamente)');item.title=href?'Seguir en '+label:label+' · próximamente';
  Object.assign(item.style,{display:'inline-flex',alignItems:'center',justifyContent:'center',width:'36px',height:'36px',flex:'0 0 36px',border:'1px solid #dbe2eb',borderRadius:'7px',background:'#fff',color:color,opacity:href?'1':'0.55',cursor:href?'pointer':'default',textDecoration:'none'});
  item.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+art+'</svg>';row.append(item);
 }
}
if(location.pathname==='/'||location.pathname==='/index.html')document.body.dataset.front=(['seccion','q'].some(k=>new URLSearchParams(location.search).has(k)))?'listing':'cover';
if(publicPage){
 document.body.classList.add('nc-editorial-v12');
 const header=document.querySelector('.site-header'),brand=header?.querySelector('.brand');
 header?.classList.add('nc-masthead');
 if(brand&&!brand.querySelector('.brand-seal'))brand.innerHTML='<img class="brand-seal" src="/images/nch-original.png" alt="Isotipo original nch"><span class="brand-text"><span class="brand-title">NUEVO <strong>CHACO</strong></span><small>Tenemos que hablar</small></span>';
 mountRadio({autoplay:false});mountHeaderTV();mountEditorialBar();renderHeaderSocial();
}
async function loadPublicSettings(){try{
 const resp=await fetch('/data/list.json',{cache:'default'});if(!resp.ok)throw Error();
 const d=await resp.json(),s=d.settings||{},cats=d.categories||[];
 updateSocialPanel(s);renderHeaderSocial(s);
 document.dispatchEvent(new CustomEvent('nc:headlines',{detail:(d.articles||[]).filter(a=>a.slug&&a.status==='published').slice(0,8).map(a=>({title:a.title,url:'/noticias/'+encodeURIComponent(a.slug)+'/'}))}));
 const nav=document.querySelector('.nav>.wrap');
 if(nav&&cats.length){const markup=navMarkup(cats);const t=document.createElement('template');t.innerHTML=markup;const current=nav.cloneNode(true);current.querySelectorAll('.active').forEach(a=>a.classList.remove('active'));current.querySelectorAll('[class=""]').forEach(a=>a.removeAttribute('class'));const next=nav.cloneNode(false);next.append(t.content.cloneNode(true));if(!current.isEqualNode(next))nav.replaceChildren(t.content);}
 // La identidad visual aprobada es fija; no hereda colores de otros diarios.
 document.documentElement.style.setProperty('--navy','#102847');
}catch{}}
if(publicPage)void loadPublicSettings();
if(publicPage)document.addEventListener('error',e=>{const img=e.target;if(img?.tagName!=='IMG'||img.src.endsWith('/images/placeholder.svg'))return;const next=mediaUrl(img.src);if(next&&next!==img.src){img.src=next;return;}img.src='/images/placeholder.svg';},true);

// Edición visual: sólo aparece cuando una cuenta editorial inicia sesión.
let editorObservers=[];
function refreshEditor(){if(publicPage)syncHeaderTV();
 updateSocialPanel();
 editorObservers.forEach(o=>o.disconnect());editorObservers=[];document.querySelector('.editor-fab')?.remove();document.body.classList.remove('staff-editor');
const editorialUser=user();
if(editorialUser&&['admin1','admin2','journalist'].includes(editorialUser.role)){
 document.body.classList.add('staff-editor');
 const current=new URLSearchParams(location.search).get('seccion');
 const fab=document.createElement('div');fab.className='editor-fab';
 fab.innerHTML=`<a href="/admin/#articles${current?'?category='+encodeURIComponent(current):''}">+ Redactar noticia</a><a href="/admin/#dashboard">Administrar periódico</a>`;
 document.body.append(fab);
 const admin=editorialUser.role!=='journalist';
 if(window.NC_ARTICLE_ID){const edit=document.createElement('a');edit.href='/admin/#articles?edit='+encodeURIComponent(window.NC_ARTICLE_ID);edit.textContent='✎ Editar esta noticia';edit.className='editor-article-link';document.querySelector('.article-layout article')?.prepend(edit);}
 if(admin){
  const open=document.createElement('button');open.type='button';open.textContent='✎ Editar portada';fab.prepend(open);
  open.onclick=async()=>{
   const backdrop=document.createElement('div');backdrop.className='nc-inline-backdrop';backdrop.innerHTML=`<div class="nc-inline-dialog" role="dialog" aria-modal="true"><div class="admin-toolbar"><h2>Editar portada de NUEVO CHACO</h2><button type="button" id="nc-inline-close" class="btn outline small">Cerrar</button></div><form id="nc-inline-form" class="stack"><label>Gran titular / presentación <input class="input" name="heroTitle" maxlength="180"></label><label>Texto debajo del titular <textarea name="about" rows="3" maxlength="1200"></textarea></label><label>Cinta de último momento (opcional)<input class="input" name="breakingText" maxlength="200"></label><button class="btn" type="submit">Guardar cambios de portada</button><p id="nc-inline-result" role="status"></p></form><div class="editor-tools"><a href="/admin/#banners">Modificar publicidades</a><a href="/admin/#categories">Secciones y menú</a><a href="/admin/#settings">Más ajustes</a></div></div>`;
   document.body.append(backdrop);
   const result=backdrop.querySelector('#nc-inline-result'),form=backdrop.querySelector('form');
   backdrop.querySelector('#nc-inline-close').onclick=()=>backdrop.remove();
   backdrop.addEventListener('click',e=>{if(e.target===backdrop)backdrop.remove();});
   try{const r=await fetch('/data/list.json',{cache:'no-store'});if(r.ok){const data=await r.json();for(const name of ['heroTitle','about','breakingText'])form.elements[name].value=data.settings?.[name]||'';}}catch{}
   form.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(form).entries());try{result.textContent='Guardando…';await api('settingsSave',{item:d});result.textContent='Cambios guardados. Se publicarán en Cloudflare Pages tras la sincronización.';if(document.querySelector('#page-title')&&!new URLSearchParams(location.search).has('seccion'))document.querySelector('#page-title').textContent=d.heroTitle;if(document.querySelector('#page-subtitle'))document.querySelector('#page-subtitle').textContent=d.about;}catch(error){result.textContent=error.message;}};
  };

  function addBannerEdits(){
   for(const [id,pos] of [['ad-top','cabecera'],['ad-side','lateral'],['ad-inline','entre-noticias'],['ad-article','lateral']]){
    const slot=document.getElementById(id);if(!slot||slot.querySelector('.ad-editor-link'))continue;
    const a=document.createElement('a');a.className='ad-editor-link';a.href='/admin/#banners?placement='+pos;a.textContent='✎ Editar este espacio publicitario';slot.append(a);
   }
  }
  addBannerEdits();
  const slots=document.querySelectorAll('#ad-top,#ad-side,#ad-inline,#ad-article');slots.forEach(el=>{const observer=new MutationObserver(()=>addBannerEdits());observer.observe(el,{childList:true});editorObservers.push(observer);});
 }
}

}
if(publicPage)startNavigation(refreshEditor);else refreshEditor();
