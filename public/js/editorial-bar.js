const timezone='America/Argentina/Cordoba';
const dateFormat=new Intl.DateTimeFormat('es-AR',{timeZone:timezone,weekday:'long',day:'numeric',month:'long',year:'numeric'});
const timeFormat=new Intl.DateTimeFormat('es-AR',{timeZone:timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
let socialSettings={};
const networks=[['facebookUrl','Facebook','facebook.com'],['instagramUrl','Instagram','instagram.com'],['youtubeUrl','YouTube','youtube.com']];
export function updateSocialPanel(settings=socialSettings){socialSettings=settings;const panel=document.querySelector('.nc-social-panel');if(!panel)return;const list=panel.querySelector('.nc-social-list');list.replaceChildren();for(const [key,label,host] of networks){try{const u=new URL(settings[key]);if(u.protocol!=='https:'||!(u.hostname===host||u.hostname.endsWith('.'+host)))continue;const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label+' →';list.append(a);}catch{}}panel.hidden=!list.childElementCount;}
export function mountEditorialBar(){const header=document.querySelector('.site-header');if(!header||header.querySelector('.nc-editorial-bar'))return;
const bar=document.createElement('div');bar.className='nc-editorial-bar';bar.innerHTML=`<div class="wrap nc-bar-inner"><div class="nc-datetime"><time class="nc-date"></time><time class="nc-clock"></time><span>Resistencia, Chaco</span></div><div class="nc-weather"><span class="nc-weather-value">Tiempo: consultando…</span><a href="https://www.met.no/en" target="_blank" rel="noopener noreferrer" title="Estimación meteorológica de MET Norway, adaptada al español">MET Norway</a></div></div><section class="nc-ticker nc-ticker-running" aria-label="Últimas noticias"><b>ÚLTIMAS NOTICIAS</b><div class="nc-ticker-window"><div class="nc-ticker-track"><div class="nc-ticker-group"></div><div class="nc-ticker-group nc-ticker-copy" aria-hidden="true"></div></div></div><button type="button" class="nc-ticker-pause" aria-label="Pausar desplazamiento de titulares" aria-pressed="false" title="Pausar cinta">❚❚</button></section>`;
header.append(bar);const date=bar.querySelector('.nc-date'),clock=bar.querySelector('.nc-clock'),weather=bar.querySelector('.nc-weather-value');
function tick(){const now=new Date();date.textContent=dateFormat.format(now);date.dateTime=now.toISOString();clock.textContent=timeFormat.format(now);clock.dateTime=now.toISOString();}tick();setInterval(tick,10000);
const ticker=bar.querySelector('.nc-ticker'),viewport=ticker.querySelector('.nc-ticker-window'),track=ticker.querySelector('.nc-ticker-track'),groups=[...track.querySelectorAll('.nc-ticker-group')],pause=ticker.querySelector('.nc-ticker-pause');
let signature='',pending=null,paused=false,staticSignature=null;
try{paused=localStorage.getItem('nc_ticker_paused')==='1';}catch{}
function size(){
 const width=viewport.clientWidth;if(!width)return;
 track.style.setProperty('--nc-ticker-width',width+'px');
 const distance=groups[0].getBoundingClientRect().width;
 track.style.setProperty('--nc-ticker-duration',Math.max(12,distance/55)+'s');
}
function normalize(items){const seen=new Set();return (Array.isArray(items)?items:[]).filter(x=>{
 if(!x||typeof x.title!=='string'||!x.title.trim()||typeof x.url!=='string'||!x.url.startsWith('/')||x.url.startsWith('//'))return false;
 // Accept only the two editorial routes, never an external or executable link.
 try{const u=new URL(x.url,location.origin);if(u.origin!==location.origin||!(/^\/noticias\/[a-z0-9-]+\/?$/i.test(u.pathname)||(u.pathname==='/noticia.html'&&u.searchParams.has('slug'))))return false;}catch{return false;}
 if(seen.has(x.url))return false;seen.add(x.url);return true;
 }).slice(0,8).map(x=>({title:x.title.trim(),url:x.url}));}
function render(items){
 const stories=normalize(items);const key=JSON.stringify(stories);if(key===signature){pending=null;return;}
 if(signature&&paused&&ticker.matches(':focus-within')){pending=items;return;}pending=null;signature=key;
 const entries=stories.length?stories:[{title:'Ver portada',url:'/'}];
 for(let i=0;i<groups.length;i++){const fragment=document.createDocumentFragment();for(const story of entries){const a=document.createElement('a');a.className='nc-ticker-link';a.href=story.url;a.textContent=story.title;if(i)a.tabIndex=-1;fragment.append(a);}groups[i].replaceChildren(fragment);}
 ticker.classList.toggle('nc-ticker-empty',!stories.length);size();
}
function flush(){if(pending&&!ticker.matches(':hover,:focus-within'))render(pending);}
ticker.addEventListener('pointerleave',flush);ticker.addEventListener('focusout',()=>setTimeout(flush,0));
function syncPause(){ticker.classList.toggle('nc-ticker-paused',paused);pause.setAttribute('aria-pressed',String(paused));pause.setAttribute('aria-label',paused?'Reanudar desplazamiento de titulares':'Pausar desplazamiento de titulares');pause.title=paused?'Reanudar cinta':'Pausar cinta';pause.textContent=paused?'▶':'❚❚';}
pause.addEventListener('click',()=>{paused=!paused;try{localStorage.setItem('nc_ticker_paused',paused?'1':'0');}catch{}syncPause();});
syncPause();
render([]);if(typeof ResizeObserver!=='undefined'){const resize=new ResizeObserver(size);resize.observe(viewport);}else window.addEventListener('resize',size);
document.fonts?.ready.then(size);
// The persistent header receives the existing static/live news events without restarting on identical lists.
document.addEventListener('nc:headlines',e=>{const news=normalize(e.detail);if(news.length||signature==='')render(news);});
// Periodic refresh uses the small published index, never Apps Script. Failed requests retain the last headlines.
let headlinesBusy=false;async function refreshHeadlines(){if(headlinesBusy||document.hidden)return;headlinesBusy=true;try{const r=await fetch('/data/list.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)});if(!r.ok)return;const d=await r.json();if(!Array.isArray(d.articles))return;const news=normalize(d.articles.filter(a=>a.status==='published'&&a.slug&&(!a.expiresAt||[true,'true'].includes(a.permanent)||Date.parse(a.expiresAt)>Date.now())).map(a=>({title:a.title,url:'/noticias/'+encodeURIComponent(a.slug)+'/'})));const key=JSON.stringify(news);if(news.length&&key!==staticSignature){staticSignature=key;render(news);}}catch{}finally{headlinesBusy=false;}}
void refreshHeadlines();setInterval(refreshHeadlines,120000);
let refreshing=false;async function refresh(){if(refreshing)return;refreshing=true;try{const r=await fetch('/api/weather',{signal:AbortSignal.timeout(8000)});const data=await r.json();if(!r.ok||!data.ok||!Number.isFinite(data.temperature))throw Error();weather.textContent=`${Math.round(data.temperature)} °C · ${data.condition}${Number.isFinite(data.humidity)?' · Humedad '+Math.round(data.humidity)+' %':''}`;weather.title='Estimación meteorológica para '+new Date(data.validAt).toLocaleString('es-AR',{timeZone:timezone});}catch{weather.textContent='Tiempo no disponible';}finally{refreshing=false;}}
// No bloquea la portada ni depende de Apps Script. Se consulta después de inicializar el documento.
if(document.readyState==='complete')setTimeout(refresh,500);else window.addEventListener('load',()=>setTimeout(refresh,500),{once:true});setInterval(()=>{if(!document.hidden)void refresh();},15*60*1000);
document.addEventListener('click',e=>{if(e.target.closest('.nc-promo-play')){const b=document.querySelector('#nc-radio .nc-play');if(b&&b.getAttribute('aria-label')!=='Pausar radio')b.click();}});
}
