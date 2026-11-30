/** Representación editorial estructurada: texto y formato, nunca HTML arbitrario. */
import {markdown,esc} from './markdown.mjs';
export const RICH_PREFIX='NC_RICH_V1:';
const aligns=new Set(['left','center','right','justify']);
const types=new Set(['p','h2','h3','blockquote','li']);
const families=new Map([['montserrat','Montserrat'],['arial','Arial'],['georgia','Georgia'],['roboto','Roboto']]);
const sizes=new Set([14,16,18,20,22,24,28]);
function validateRun(r){
  const text=String(r?.text??'').slice(0,12000);
  let inside=esc(text).replace(/\n/g,'<br>');
  if(r?.bold)inside=`<strong>${inside}</strong>`;
  if(r?.italic)inside=`<em>${inside}</em>`;
  if(r?.underline)inside=`<u>${inside}</u>`;
  const fam=families.get(String(r?.family||'').toLowerCase());
  const sz=Number(r?.size);const styles=[];
  if(fam)styles.push(`font-family:${fam},sans-serif`);
  if(sizes.has(sz))styles.push(`font-size:${sz}px`);
  if(styles.length)inside=`<span style="${styles.join(';')}">${inside}</span>`;
  if(/^https:\/\//i.test(String(r?.href||''))){const url=String(r.href).slice(0,1200);inside=`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${inside}</a>`;}
  return inside;
}
export function richHtml(value,mapImage=x=>x){
  if(!String(value||'').startsWith(RICH_PREFIX))return markdown(value).replace(/(<img\b[^>]*\bsrc=")([^"]+)(")/g,(_,a,u,b)=>a+esc(mapImage(u.replace(/&amp;/g,'&'))||u)+b);
  let doc;try{doc=JSON.parse(value.slice(RICH_PREFIX.length));}catch{return '<p>Contenido no disponible: formato editorial inválido.</p>';}
  if(!Array.isArray(doc?.blocks))return '<p>Contenido no disponible: documento inválido.</p>';
  let out='',list='';
  let inlinePhotoCount=0;
  for(const b of doc.blocks.slice(0,600)){
    // Una foto secundaria opcional, ubicada entre párrafos del cuerpo.
    // La URL se valida y escapa; no aceptamos HTML arbitrario del editor.
    if(b?.type==='image'){
      if(list){out+=`</${list}>`;list='';}
      const image=String(b.src||'');
      if(inlinePhotoCount===0&&image.length<=1800&&/^https:\/\/[^\s<>"']+$/i.test(image)){
        out+=`<figure class="nc-inline-photo" data-nc-inline-image="1" contenteditable="false"><img src="${esc(mapImage(image)||image)}" alt="Fotografía dentro de la noticia" loading="lazy" decoding="async"></figure>`;
        inlinePhotoCount++;
      }
      continue;
    }
    const type=types.has(b?.type)?b.type:'p';
    const next=type==='li'?(b.list==='ol'?'ol':'ul'):'';
    if(next!==list){if(list)out+=`</${list}>`;if(next)out+=`<${next}>`;list=next;}
    const align=aligns.has(b?.align)?b.align:'left';
    const inner=Array.isArray(b?.runs)?b.runs.slice(0,1000).map(validateRun).join(''):'';
    out+=`<${type} style="text-align:${align}">${inner||'<br>'}</${type}>`;
  }
  if(list)out+=`</${list}>`;
  return out;
}
export function richPlain(value){
  if(!String(value||'').startsWith(RICH_PREFIX))return String(value||'').replace(/[#*_[\]>]/g,'').replace(/\s+/g,' ').trim();
  try{const d=JSON.parse(value.slice(RICH_PREFIX.length));return (d.blocks||[]).map(b=>(b.runs||[]).map(r=>String(r.text||'')).join('')).join(' ').replace(/\s+/g,' ').trim();}catch{return '';}
}
