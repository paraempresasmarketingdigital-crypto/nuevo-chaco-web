import {mediaUrl} from './media-url.mjs';
import {api,escaped,user} from './api.js?v=nc7';
import {mountRadio} from './continuous/radio.js?v=nc7';
import {mountEditorialBar,updateSocialPanel} from './editorial-bar.js?v=nc7';
import {startNavigation} from './continuous/navigation.js?v=nc7';
const publicPage=!location.pathname.startsWith('/admin');
if(location.pathname==='/'||location.pathname==='/index.html')document.body.dataset.front=new URLSearchParams(location.search).size?'listing':'cover';
if(publicPage){
 document.body.classList.add('nc-editorial-v12');
 const header=document.querySelector('.site-header'),brand=header?.querySelector('.brand');
 header?.classList.add('nc-masthead');
 if(brand&&!brand.querySelector('.brand-seal'))brand.innerHTML='<img class="brand-seal" src="/images/nch-original.png" alt="Isotipo original nch"><span class="brand-text"><span class="brand-title">NUEVO <strong>CHACO</strong></span><small>Tenemos que hablar</small></span>';
 mountRadio();mountEditorialBar();
}
async function loadPublicSettings(){try{
 const resp=await fetch('/data/list.json',{cache:'default'});if(!resp.ok)throw Error();
 const d=await resp.json(),s=d.settings||{},cats=d.categories||[];
 updateSocialPanel(s);
 document.dispatchEvent(new CustomEvent('nc:headlines',{detail:(d.articles||[]).filter(a=>a.slug&&a.status==='published').slice(0,8).map(a=>({title:a.title,url:'/noticias/'+encodeURIComponent(a.slug)+'/'}))}));
 const nav=document.querySelector('.nav>.wrap');
 const media=document.querySelector('.nc-header-media');if(media){const social=document.createElement('div');social.className='nc-social';for(const [key,label,host] of [['facebookUrl','Facebook','facebook.com'],['instagramUrl','Instagram','instagram.com'],['youtubeUrl','YouTube','youtube.com']]){try{const url=new URL(s[key]);if(url.protocol!=='https:'||!(url.hostname===host||url.hostname.endsWith('.'+host)))continue;const a=document.createElement('a');a.href=url.href;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';social.append(a);}catch{}}media.prepend(social);}

 if(nav&&cats.length){
  const featured=['Policiales','Política','Economía','Sociedad','Locales','Deportes','Cultura','Opinión'];
  const ordered=[...cats].sort((a,b)=>{const ai=featured.indexOf(a.name),bi=featured.indexOf(b.name);return (ai<0?100:ai)-(bi<0?100:bi);});
  const primary=ordered.filter(c=>featured.includes(c.name)),extra=ordered.filter(c=>!featured.includes(c.name));
  const link=c=>`<a href="/?seccion=${encodeURIComponent(c.name)}">${escaped(c.name)}</a>`;
  nav.innerHTML='<a href="/">Portada</a>'+primary.map(link).join('')+(extra.length?`<details class="nav-more"><summary>Más secciones</summary><div class="nav-more-panel">${extra.map(link).join('')}</div></details>`:'')+'<a href="/clasificados.html">Clasificados</a>';
 }
 // La identidad visual aprobada es fija; no hereda colores de otros diarios.
 document.documentElement.style.setProperty('--navy','#102847');
}catch{}}
void loadPublicSettings();
document.addEventListener('error',e=>{const img=e.target;if(img?.tagName!=='IMG'||img.src.endsWith('/images/placeholder.svg'))return;const next=mediaUrl(img.src);if(next&&next!==img.src){img.src=next;return;}img.src='/images/placeholder.svg';},true);

// Edición visual: sólo aparece cuando una cuenta editorial inicia sesión.
let editorObservers=[];
function refreshEditor(){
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
