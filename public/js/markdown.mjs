// Markdown editorial restringido; ningún HTML arbitrario atraviesa esta función.
export const esc = s => String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export const safeUrl = u => /^https:\/\//i.test(String(u||'').trim()) ? String(u).trim() : '';
function inline(src){
  let text=esc(src);
  text=text.replace(/!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)/g,(_,alt,url)=>`<img loading="lazy" src="${esc(safeUrl(url))}" alt="${alt}">`);
  text=text.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g,(_,label,url)=>`<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer nofollow">${label}</a>`);
  text=text.replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
  return text;
}
export function markdown(s){
  const parts=String(s||'').replace(/\r/g,'').trim().split(/\n\s*\n/),out=[];
  for(const block of parts){
    const lines=block.split('\n');
    if(lines.every(l=>/^\s*[-*] /.test(l))){out.push('<ul>'+lines.map(l=>'<li>'+inline(l.replace(/^\s*[-*] /,''))+'</li>').join('')+'</ul>');continue;}
    if(lines.every(l=>/^\s*\d+\. /.test(l))){out.push('<ol>'+lines.map(l=>'<li>'+inline(l.replace(/^\s*\d+\. /,''))+'</li>').join('')+'</ol>');continue;}
    if(/^### /.test(block)){out.push('<h3>'+inline(block.slice(4))+'</h3>');continue;}
    if(/^## /.test(block)){out.push('<h2>'+inline(block.slice(3))+'</h2>');continue;}
    if(/^> /.test(block)){out.push('<blockquote>'+inline(block.replace(/^> /gm,''))+'</blockquote>');continue;}
    if(block.trim())out.push('<p>'+lines.map(inline).join('<br>')+'</p>');
  }
  return out.join('\n');
}
export function short(s,max=165){return String(s||'').replace(/[#*_\[\]>]/g,'').replace(/\s+/g,' ').slice(0,max);}
export function dateAR(s){try{return new Date(s).toLocaleDateString('es-AR',{day:'numeric',month:'long',year:'numeric',timeZone:'America/Argentina/Buenos_Aires'});}catch{return '';}}
