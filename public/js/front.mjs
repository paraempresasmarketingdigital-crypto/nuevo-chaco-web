import {readFrame,frameStyle} from './photo-frame.mjs';
import {esc,short,dateAR} from './markdown.mjs';
import {richPlain} from './richtext.mjs';
export function newsCard(a,link,src,{summary=true}={}){
 return `<a class="news-card" href="${esc(link(a))}">${a.image?`<img loading="lazy" src="${esc(src(a.image))}" alt="">`:''}<div class="news-card-copy"><span class="eyebrow">${esc(a.category||'Actualidad')}</span><h3>${esc(a.title)}</h3>${summary?`<p>${esc(short(richPlain(a.subtitle||a.body),110))}</p>`:''}<small>${esc(dateAR(a.publishedAt))}</small></div></a>`;
}
export function frontSelection(items){
 const lead=items.find(a=>a.featured===true||a.featured==='true')||items[0];
 if(!lead)return {lead:null,latest:[],secondary:[],remaining:[]};
 const rest=items.filter(a=>a.id!==lead.id),latest=rest.slice(0,5),secondary=rest.slice(5,7),remaining=rest.slice(7);
 return {lead,latest,secondary,remaining};
}
export function frontMarkup(items,link,src){
 const {lead:a,latest,secondary}=frontSelection(items);if(!a)return '';
 const image=src(a.image)||'/images/placeholder.svg';
 return `<div class="nc-front-leads"><div class="nc-lead-column"><a class="lead-card" href="${esc(link(a))}"><img loading="eager" fetchpriority="high" style="${frameStyle(readFrame(a.image))}" src="${esc(image)}" alt="${esc(a.imageAlt||'')}"><div class="lead-copy"><span class="eyebrow">${esc(a.category||'Actualidad')}</span><h2>${esc(a.title)}</h2><p>${esc(short(a.subtitle||'',260))}</p></div></a>${secondary.length?`<div class="nc-lead-secondary">${secondary.map(a=>newsCard(a,link,src,{summary:false})).join('')}</div>`:''}</div>${latest.length?`<section class="nc-latest"><h2>Más noticias</h2>${latest.map(a=>`<a class="nc-latest-item" href="${esc(link(a))}"><img loading="lazy" src="${esc(src(a.image)||'/images/placeholder.svg')}" alt=""><div><span class="eyebrow">${esc(a.category||'Actualidad')}</span><h3>${esc(a.title)}</h3><small>${esc(dateAR(a.publishedAt))}</small></div></a>`).join('')}<a class="nc-more-link" href="#news-grid">Ver más noticias →</a></section>`:''}</div>`;
}

// Un único renderizador para el HTML compilado y las actualizaciones en el navegador.
export function navMarkup(categories){
 const featured=['Policiales','Política','Economía','Sociedad','Locales','Deportes','Cultura','Opinión'];
 const cats=categories?.length?categories:featured.map(name=>({name}));
 const ordered=[...cats].sort((a,b)=>{const ai=featured.indexOf(a.name),bi=featured.indexOf(b.name);return (ai<0?100:ai)-(bi<0?100:bi);});
 const primary=ordered.filter(c=>featured.includes(c.name)),extra=ordered.filter(c=>!featured.includes(c.name));
 const link=c=>`<a href="/?seccion=${encodeURIComponent(c.name)}">${esc(c.name)}</a>`;
 return '<a href="/">Portada</a>'+primary.map(link).join('')+(extra.length?`<details class="nav-more"><summary>Más secciones</summary><div class="nav-more-panel">${extra.map(link).join('')}</div></details>`:'')+'<a href="/?seccion=Columnistas">Columnistas</a><a href="/clasificados.html">Clasificados</a>';
}
export function bannerMarkup(b,src,wide=false){if(!b)return wide?`<div class="ad-banner"><strong>Tu marca puede estar aquí</strong><span>PUBLICIDAD · Anunciá en NUEVO CHACO</span><a href="/publicidad.html">Consultar espacios</a></div>`:`<div class="ad-slot"><span>PUBLICIDAD</span><b>Tu marca puede estar aquí</b><small>Anunciá en NUEVO CHACO</small><a href="/publicidad.html">Consultar espacios</a></div>`;
 const url=/^https:\/\//i.test(b.url||'')?b.url:'/publicidad.html';return `<div class="ad-card"><span>PUBLICIDAD</span><a href="${esc(url)}" target="_blank" rel="noopener sponsored noreferrer">${b.image?`<img src="${esc(src(b.image))}" alt="${esc(b.title)}">`:`<strong>${esc(b.title)}</strong>`}</a></div>`;
}
export function frontParts(articles,banners,link,src,section='',term=''){
 const filtered=articles.filter(a=>(!section||String(a.category).toLocaleLowerCase('es-AR')===section.toLocaleLowerCase('es-AR'))&&(!term||[a.title,a.subtitle,a.category,a.authorName].join(' ').toLocaleLowerCase('es-AR').includes(term)));
 const card=a=>newsCard(a,link,src),listed=(section||term?filtered:frontSelection(filtered).remaining).slice(0,60);
 const active=placement=>(banners||[]).filter(x=>x.placement===placement&&/^https:\/\//i.test(x.image||'')).at(-1);
 return {count:filtered.length,lead:section||term?'':frontMarkup(filtered,link,src),grid:listed.length?listed.map(card).join(''):(filtered.length?'':'<div class="empty"><h2>No hay noticias disponibles</h2><p>Podés consultar otras secciones o volver más tarde.</p></div>'),police:articles.filter(a=>String(a.category).toLowerCase()==='policiales').slice(0,4).map(card).join('')||'<p class="muted">Todavía no hay publicaciones en esta sección.</p>',top:active('cabecera')?bannerMarkup(active('cabecera'),src,true):'',inline:bannerMarkup(active('entre-noticias'),src,true),side:bannerMarkup(active('lateral'),src)};
}

export const radioPlaceholder=`<div class="nc-header-media" data-radio-placeholder><div class="nc-radio" ><div class="nc-radio-top"><b>◉ NUEVO CHACO RADIO</b><span>Programación automática</span></div><div class="nc-radio-controls"><button type="button" class="nc-play" disabled aria-label="Reproducir radio">▶</button><div class="nc-radio-info"><span class="nc-now" role="status">Escuchá nuestra programación</span><progress value="0" max="1" aria-label="Progreso del audio"></progress></div><label class="nc-volume" title="Volumen"><span aria-hidden="true">♪</span><input type="range" min="0" max="1" step="0.05" value="0.25" aria-label="Volumen"></label></div></div></div>`;
export const editorialBarMarkup=`<div class="wrap nc-bar-inner"><div class="nc-datetime"><time class="nc-date">Argentina</time><time class="nc-clock">--:--</time><span>Resistencia, Chaco</span></div><div class="nc-weather"><span class="nc-weather-value">Tiempo: consultando…</span><a href="https://www.met.no/en" target="_blank" rel="noopener noreferrer" title="Estimación meteorológica de MET Norway, adaptada al español">MET Norway</a></div></div><section class="nc-ticker nc-ticker-running" aria-label="Últimas noticias"><b>ÚLTIMAS NOTICIAS</b><div class="nc-ticker-window"><div class="nc-ticker-track"><div class="nc-ticker-group"></div><div class="nc-ticker-group nc-ticker-copy" aria-hidden="true"></div></div></div><button type="button" class="nc-ticker-pause" aria-label="Pausar desplazamiento de titulares" aria-pressed="false" title="Pausar cinta">❚❚</button></section>`;
export function headerShell(html,cats,articles){
 const headlines=(articles||[]).slice(0,8).map(a=>({title:a.title,url:'/noticias/'+encodeURIComponent(a.slug)+'/'}));
 const group=(duplicate)=>headlines.map(a=>`<a class="nc-ticker-link" href="${esc(a.url)}"${duplicate?' tabindex="-1"':''}>${esc(a.title)}</a>`).join('');
 const bar=editorialBarMarkup.replace('<div class="nc-ticker-group"></div>',`<div class="nc-ticker-group">${group(false)}</div>`).replace('<div class="nc-ticker-group nc-ticker-copy" aria-hidden="true"></div>',`<div class="nc-ticker-group nc-ticker-copy" aria-hidden="true">${group(true)}</div>`);
 return html.replace(/(<div class="header-links">[\s\S]*?<\/div>)(<\/div><nav)/,(_,links,rest)=>links+radioPlaceholder+rest).replace(/(<div class="wrap" id="nav">)[\s\S]*?(<\/div><\/nav>)/,(_,a,b)=>a+navMarkup(cats)+b).replace('</header>',()=>'<div class="nc-editorial-bar">'+bar+'</div></header>');
}
// Fingerprint only of the rendered slot (not of a secret or authorization token).
export function markupKey(markup){let h=2166136261;for(let i=0;i<markup.length;i++)h=Math.imul(h^markup.charCodeAt(i),16777619);return markup.length+'-'+(h>>>0).toString(16);}
