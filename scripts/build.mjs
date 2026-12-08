import fs from 'node:fs';
import path from 'node:path';
import {esc,short,safeUrl,dateAR} from '../public/js/markdown.mjs';
import {frontSelection,frontMarkup,newsCard,frontParts,headerShell,markupKey} from '../public/js/front.mjs';
import {mediaUrl} from '../public/js/media-url.mjs';
import {richHtml,richPlain} from '../public/js/richtext.mjs';
const root=path.resolve(import.meta.dirname,'..');
const out=path.join(root,'public');
const input=path.join(out,'data/site.json');
const raw=JSON.parse(fs.readFileSync(input,'utf8'));
const S=raw.settings||{};
const all=Array.isArray(raw.articles)?raw.articles:[];
const valid=all.filter(a=>a.status==='published'&&a.id&&/^[a-z0-9-]{1,120}$/.test(a.slug||'')&&a.title&&(!a.expiresAt||[true,'true'].includes(a.permanent)||Date.parse(a.expiresAt)>Date.now()));
const pagesBase=()=>{try{const u=new URL(process.env.CF_PAGES_URL);if(u.hostname.endsWith('.pages.dev'))return 'https://'+u.hostname.split('.').slice(-3).join('.');}catch{}return 'https://nuevo-chaco-web.pages.dev';};
const base=(process.env.SITE_URL||(process.env.CF_PAGES?pagesBase():S.siteUrl)||'https://nuevo-chaco-web.pages.dev').replace(/\/$/,'');
const articleUrl=a=>`/noticias/${encodeURIComponent(a.slug)}/`;
const src=u=>mediaUrl(u,'https://nuevo-chaco-web.pages.dev',{relative:true})||'/images/placeholder.svg';
const org={"@context":"https://schema.org","@type":"NewsMediaOrganization","name":S.siteName||'NUEVO CHACO',"url":base||undefined};
function meta(s){return esc(s||'');}
function articleHtml(a){
  const title=`${a.title} | NUEVO CHACO`,description=short(richPlain(a.seoDescription||a.subtitle||a.body),190),canonical=base+articleUrl(a);
  const body=richHtml(a.body||'',src),source=a.sourceName&&a.sourceUrl&&a.showSource!==false&&a.showSource!=='false'?`<div class="source"><a href="${meta(safeUrl(a.sourceUrl))}" target="_blank" rel="noopener noreferrer nofollow">Fuente: ${meta(a.sourceName)}</a></div>`:'';
  const hero=a.image?`<figure class="article-hero"><img src="${meta(src(a.image))}" alt="${meta(a.imageAlt||a.title)}"><figcaption>${source}</figcaption></figure>`:(source||'');
  let video='';
  if(a.videoUrl){try{const v=new URL(a.videoUrl);let id='';if(v.hostname==='youtu.be')id=v.pathname.slice(1);else if(['www.youtube.com','youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(v.hostname))id=v.searchParams.get('v')||(v.pathname.match(/\/embed\/([^/]+)/)||[])[1]||'';
    if(/^[\w-]{11}$/.test(id))video=`<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${meta(id)}" title="Video relacionado" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
  }catch{}}
  const schema={"@context":"https://schema.org","@type":"NewsArticle",headline:a.title,description,mainEntityOfPage:canonical,datePublished:a.publishedAt,dateModified:a.updatedAt,author:{"@type":"Person",name:a.authorName||'Redacción NUEVO CHACO'},publisher:org,image:a.image?src(a.image):undefined};
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${meta(title)}</title><meta name="description" content="${meta(description)}"><link rel="canonical" href="${meta(canonical)}"><meta property="og:type" content="article"><meta property="og:title" content="${meta(a.title)}"><meta property="og:description" content="${meta(description)}">${a.image?`<meta property="og:image" content="${meta(src(a.image))}">`:''}<link rel="stylesheet" href="/css/style.css?v=nc-left-brand19"><script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script></head><body class="nc-editorial-v12"><header class="site-header nc-masthead"><div class="top-rule"></div><div class="wrap brandrow"><a href="/" class="brand" aria-label="NUEVO CHACO"><img class="brand-seal" src="/images/nch-original.png" alt="Logo original nch"><span class="brand-text"><span class="brand-title">NUEVO <strong>CHACO</strong></span><small>Tenemos que hablar</small></span></a><div class="header-links"><a href="/comunidad.html">Comunidad</a><a href="/clasificados.html">Clasificados</a><a href="/cuenta.html">Mi cuenta</a><a href="/admin/">Redacción</a></div></div><nav class="nav"><div class="wrap" id="nav"><a href="/">Portada</a><a href="/?seccion=Policiales">Policiales</a><a href="/?seccion=Política">Política</a><a href="/?seccion=Economía">Economía</a><a href="/?seccion=Sociedad">Sociedad</a><a href="/?seccion=Locales">Locales</a><a href="/?seccion=Deportes">Deportes</a><a href="/?seccion=Cultura">Cultura</a><a href="/?seccion=Opinión">Opinión</a><a href="/?seccion=Columnistas">Columnistas</a><a href="/clasificados.html">Clasificados</a></div></nav></header><main class="wrap article-layout"><article><a class="back" href="/">← Volver a la portada</a><div class="eyebrow">${meta(a.category||'ACTUALIDAD')}</div><h1 class="article-title">${meta(a.title)}</h1>${a.subtitle?`<p class="article-subtitle">${meta(a.subtitle)}</p>`:''}<div class="byline">${meta(a.authorName||'Redacción NUEVO CHACO')} · ${meta(dateAR(a.publishedAt))}</div>${hero}<div class="article-body">${body}</div>${video}<section class="comments"><h2>Conversación</h2><p class="muted">Los comentarios se publican después de su moderación.</p><div id="comments-list"></div><form id="comment-form" class="stack"><textarea required maxlength="1800" placeholder="Escribí tu comentario..."></textarea><button class="btn" type="submit">Enviar comentario</button></form><p id="comment-status" aria-live="polite"></p></section></article><aside class="right-sidebar"><div id="ad-article" class="ad-slot"><span>PUBLICIDAD</span><b>Tu marca puede estar aquí</b><small>Anunciá en NUEVO CHACO</small><a href="/publicidad.html">Consultar espacios</a></div><div class="aside-head">Más información</div><div id="more-news"></div></aside></main><footer><div class="wrap foot-content"><b>NUEVO CHACO</b><span>Tenemos que hablar · Información y comunidad del Chaco</span></div></footer><script>window.NC_ARTICLE_ID=${JSON.stringify(a.id).replace(/</g,'\\u003c')};window.NC_ARTICLE_CATEGORY=${JSON.stringify(a.category||'').replace(/</g,'\\u003c')};</script><script type="module" src="/js/common.js?v=nc-tv17"></script></body></html>`;
}
function ensureDir(p){fs.mkdirSync(p,{recursive:true});}
function writeArticles(){
  const folder=path.join(out,'noticias');ensureDir(folder);
  // Se reconstruyen únicamente los HTML generados; ningún dato privado se publica.
  for(const name of fs.readdirSync(folder)){const dest=path.join(folder,name);if(fs.statSync(dest).isDirectory())fs.rmSync(dest,{recursive:true,force:true});}
  for(const a of valid){const dir=path.join(folder,a.slug);ensureDir(dir);fs.writeFileSync(path.join(dir,'index.html'),headerShell(articleHtml(a),raw.categories,valid));}
}
function buildIndex(){
  const tpl=fs.readFileSync(path.join(root,'scripts/index.template.html'),'utf8');
  const parts=frontParts(valid,raw.banners,articleUrl,src);
  const head=valid[0];let page=tpl.replace('<!-- LEAD_STATIC -->',parts.lead).replace('<!-- NEWS_STATIC -->',parts.grid).replace('<!-- POLICE_STATIC -->',parts.police).replace('<!-- TOP_STATIC -->',parts.top).replace('<!-- INLINE_STATIC -->',parts.inline).replace('<!-- SIDE_STATIC -->',parts.side).replace('<!-- COUNT_STATIC -->',parts.count?parts.count+' publicaciones':'').replace('<!-- TITLE_STATIC -->',meta(S.heroTitle||'La actualidad del Chaco, en primer plano')).replace('<!-- ABOUT_STATIC -->',meta(S.about||'Información para entender lo que pasa. Tenemos que hablar.')).replace('<!-- SEO_JSON -->',`<script type="application/ld+json">${JSON.stringify(org).replace(/</g,'\\u003c')}</script>`);
  if(head){page=page.replace('<meta property="og:image" content="/images/placeholder.svg">',`<meta property="og:image" content="${meta(src(head.image))}">`);}
  if(S.breakingText)page=page.replace('id="breaking" hidden','id="breaking"').replace('<span id="breaking-text"></span>',`<span id="breaking-text">${meta(S.breakingText)}</span>`);
  for(const [id,key] of [["lead-container","lead"],["news-grid","grid"],["policiales-grid","police"],["ad-top","top"],["ad-inline","inline"],["ad-side","side"]])page=page.replace(`id="${id}"`,`id="${id}" data-nc-markup="${markupKey(parts[key])}"`);
  page=headerShell(page,raw.categories,valid);
  fs.writeFileSync(path.join(out,'index.html'),page);
}
function sitemap(){const urls=[`${base}/`,`${base}/comunidad.html`,`${base}/clasificados.html`,...valid.map(a=>base+articleUrl(a))];fs.writeFileSync(path.join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url=>`<url><loc>${esc(url)}</loc></url>`).join('')}</urlset>`);}
const clean=valid.map(({__row,body,...rest})=>rest);
fs.writeFileSync(path.join(out,'data/list.json'),JSON.stringify({...raw,articles:clean}));
writeArticles();buildIndex();sitemap();
console.log(`NUEVO CHACO compilado: ${valid.length} noticias; ${raw.banners?.length||0} banners.`);
