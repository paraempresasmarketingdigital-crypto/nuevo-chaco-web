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
 return `<div class="nc-front-leads"><div class="nc-lead-column"><a class="lead-card" href="${esc(link(a))}"><img loading="eager" fetchpriority="high" src="${esc(image)}" alt="${esc(a.imageAlt||'')}"><div class="lead-copy"><span class="eyebrow">${esc(a.category||'Actualidad')}</span><h2>${esc(a.title)}</h2><p>${esc(short(a.subtitle||'',260))}</p></div></a>${secondary.length?`<div class="nc-lead-secondary">${secondary.map(a=>newsCard(a,link,src,{summary:false})).join('')}</div>`:''}</div>${latest.length?`<section class="nc-latest"><h2>Más noticias</h2>${latest.map(a=>`<a class="nc-latest-item" href="${esc(link(a))}"><img loading="lazy" src="${esc(src(a.image)||'/images/placeholder.svg')}" alt=""><div><span class="eyebrow">${esc(a.category||'Actualidad')}</span><h3>${esc(a.title)}</h3><small>${esc(dateAR(a.publishedAt))}</small></div></a>`).join('')}<a class="nc-more-link" href="#news-grid">Ver más noticias →</a></section>`:''}</div>`;
}
