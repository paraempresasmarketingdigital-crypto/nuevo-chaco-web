import {richHtml,RICH_PREFIX} from './richtext.mjs';
const fonts=new Set(['Montserrat','Arial','Georgia','Roboto']);
const alignSet=new Set(['left','center','right','justify']);
const blockTags=new Set(['P','DIV','H2','H3','BLOCKQUOTE','LI']);
const candidates=['14','16','18','20','22','24','28'];
const mapSize={1:14,2:16,3:18,4:20,5:24,6:28,7:28};
function fsize(el){const sz=el.getAttribute('size');const v=parseFloat(el.style?.fontSize||'');if(v&&candidates.includes(String(Math.round(v))))return Math.round(v);if(sz&&mapSize[sz])return mapSize[sz];return null;}
function walkInline(n,state,out){
  if(n.nodeType===Node.TEXT_NODE){if(n.nodeValue){const prev=out[out.length-1];const attrs={...state},text=n.nodeValue;if(prev&&Object.keys(attrs).every(k=>prev[k]===attrs[k])&&Object.keys(prev).every(k=>k==='text'||attrs[k]===prev[k]))prev.text+=text;else out.push({...attrs,text});}return;}
  if(n.nodeType!==Node.ELEMENT_NODE)return;
  if(n.tagName==='BR'){out.push({...state,text:'\n'});return;}
  const s={...state},tag=n.tagName,weight=n.style?.fontWeight;
  if(tag==='B'||tag==='STRONG'||(weight&&(weight==='bold'||Number(weight)>=600)))s.bold=true;
  if(tag==='I'||tag==='EM'||n.style?.fontStyle==='italic')s.italic=true;
  if(tag==='U'||(n.style?.textDecoration||'').includes('underline'))s.underline=true;
  if(tag==='A'&&/^https:\/\//i.test(n.getAttribute('href')||''))s.href=n.getAttribute('href').slice(0,1200);
  const family=(n.getAttribute('face')||n.style?.fontFamily||'').replace(/['"]/g,'').split(',')[0].trim();if(fonts.has(family))s.family=family;
  const size=fsize(n);if(size)s.size=size;
  n.childNodes.forEach(child=>walkInline(child,s,out));
}
function serialize(root){
  const blocks=[];
  function add(node,t='p',list=''){
    const runs=[];node.childNodes.forEach(child=>walkInline(child,{},runs));
    const style=node.style?.textAlign||node.getAttribute?.('align')||'';
    const c=node.nodeType===Node.ELEMENT_NODE?window.getComputedStyle(node).textAlign:'left';
    const align=alignSet.has(style)?style:(alignSet.has(c)?c:'left');
    if(!runs.some(r=>r.text.trim())&&!blocks.length)return;
    blocks.push({type:t,list,align,runs});
  }
  function visit(n){
    if(n.nodeType===Node.TEXT_NODE){if(n.nodeValue.trim())add({childNodes:[n],style:{},getAttribute:()=>null},'p');return;}
    if(n.nodeType!==Node.ELEMENT_NODE)return;
    // Mantener la foto secundaria como bloque separado; no convertirla en texto.
    if(n.tagName==='FIGURE'&&n.getAttribute('data-nc-inline-image')==='1'){
      const img=n.querySelector('img');const src=img?.dataset.ncOriginalSrc||img?.getAttribute('src')||'';
      if(!blocks.some(b=>b.type==='image')&&src.length<=1800&&/^https:\/\/[^\s<>"']+$/i.test(src))blocks.push({type:'image',src});
      return;
    }
    if(n.tagName==='UL'||n.tagName==='OL'){[...n.children].forEach(child=>{if(child.tagName==='LI')add(child,'li',n.tagName.toLowerCase());else visit(child);});return;}
    if(blockTags.has(n.tagName)){if(n.tagName==='DIV'&&[...n.children].some(c=>blockTags.has(c.tagName)||c.tagName==='UL'||c.tagName==='OL')){n.childNodes.forEach(visit);return;}
      add(n,n.tagName==='H2'?'h2':n.tagName==='H3'?'h3':n.tagName==='BLOCKQUOTE'?'blockquote':'p');return;}
    n.childNodes.forEach(visit);
  }
  root.childNodes.forEach(visit);
  return RICH_PREFIX+JSON.stringify({blocks});
}
export const richToolbar=()=>`<div class="rte-toolbar" role="toolbar" aria-label="Formato del texto">
  <label>Estilo<select data-rte-select="block" aria-label="Estilo de párrafo"><option value="p">Párrafo</option><option value="h2">Subtítulo</option><option value="h3">Subtítulo pequeño</option><option value="blockquote">Cita</option></select></label>
  <label>Letra<select data-rte-select="font" aria-label="Tipo de letra"><option>Montserrat</option><option>Arial</option><option>Georgia</option><option>Roboto</option></select></label>
  <label>Tamaño<select data-rte-select="size" aria-label="Tamaño de letra"><option value="2">16</option><option value="3" selected>18</option><option value="4">20</option><option value="5">24</option><option value="6">28</option></select></label>
  <span class="rte-sep" aria-hidden="true"></span>
  <button type="button" data-rte="bold" title="Negrita (Ctrl+B)" aria-label="Negrita"><b>B</b></button>
  <button type="button" data-rte="italic" title="Cursiva (Ctrl+I)" aria-label="Cursiva"><i>I</i></button>
  <button type="button" data-rte="underline" title="Subrayado (Ctrl+U)" aria-label="Subrayado"><u>U</u></button>
  <span class="rte-sep"></span>
  <button type="button" data-rte="justifyLeft" title="Alinear a la izquierda" aria-label="Izquierda">☷</button>
  <button type="button" data-rte="justifyCenter" title="Centrar" aria-label="Centrar">≡</button>
  <button type="button" data-rte="justifyRight" title="Alinear a la derecha" aria-label="Derecha">☰</button>
  <button type="button" data-rte="justifyFull" title="Justificar" aria-label="Justificar">▤</button>
  <span class="rte-sep"></span>
  <button type="button" data-rte="insertUnorderedList" title="Viñetas" aria-label="Viñetas">• ≡</button>
  <button type="button" data-rte="insertOrderedList" title="Numeración" aria-label="Numeración">1. ≡</button>
  <button type="button" data-rte="removeFormat" title="Quitar formato" aria-label="Quitar formato">Tx</button>
  <button type="button" data-rte="undo" title="Deshacer" aria-label="Deshacer">↶</button>
  <button type="button" data-rte="redo" title="Rehacer" aria-label="Rehacer">↷</button>
  </div>`;
export function mountRichEditor(editor,tools,initial,onChange=()=>{},mapImage=x=>x){
  function load(value){editor.innerHTML=richHtml(value||'')||'<p><br></p>';for(const img of editor.querySelectorAll('figure[data-nc-inline-image="1"] img')){const original=img.getAttribute('src');img.dataset.ncOriginalSrc=original;img.src=mapImage(original)||original;}}
  load(initial);
  let saved=null;
  const keep=()=>{const s=window.getSelection();if(s&&s.rangeCount&&editor.contains(s.anchorNode))saved=s.getRangeAt(0).cloneRange();};
  const restore=()=>{editor.focus();if(saved){const s=window.getSelection();s.removeAllRanges();try{s.addRange(saved);}catch{}}};
  editor.addEventListener('keyup',keep);editor.addEventListener('mouseup',keep);
  editor.addEventListener('input',()=>{keep();onChange();});
  // Evita pegar HTML de sitios externos; el periodista siempre trabaja con texto visible.
  editor.addEventListener('paste',e=>{const txt=e.clipboardData?.getData('text/plain');if(txt!=null){e.preventDefault();document.execCommand('insertText',false,txt);onChange();}});
  tools.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault();});
  tools.addEventListener('click',e=>{const b=e.target.closest('[data-rte]');if(!b)return;restore();document.execCommand(b.dataset.rte,false,null);keep();onChange();});
  tools.addEventListener('change',e=>{const sel=e.target.closest('[data-rte-select]');if(!sel)return;restore();const k=sel.dataset.rteSelect;const val=sel.value;if(k==='block')document.execCommand('formatBlock',false,val==='p'?'p':val);if(k==='font')document.execCommand('fontName',false,val);if(k==='size')document.execCommand('fontSize',false,val);keep();onChange();});
  function insertImage(src,display=src){
    if(!/^https:\/\/[^\s<>"']+$/i.test(String(src||''))||String(src).length>1800)throw Error('La fotografía necesita una dirección HTTPS válida.');
    // Si la noticia ya tiene una fotografía interior, se sustituye sin moverla.
    const current=editor.querySelector('figure[data-nc-inline-image="1"]');
    if(current){const img=current.querySelector('img');img.dataset.ncOriginalSrc=src;img.src=display;onChange();return 'replaced';}
    const fig=document.createElement('figure');fig.className='nc-inline-photo';fig.dataset.ncInlineImage='1';fig.contentEditable='false';
    const img=document.createElement('img');img.dataset.ncOriginalSrc=src;img.src=display;img.alt='Fotografía dentro de la noticia';img.loading='lazy';img.decoding='async';fig.appendChild(img);
    // La imagen queda después del párrafo donde el periodista dejó el cursor.
    let node=saved?.startContainer;
    if(node?.nodeType===Node.TEXT_NODE)node=node.parentElement;
    while(node&&node!==editor&&node.parentElement!==editor)node=node.parentElement;
    if(node&&node!==editor&&node.parentElement===editor)node.after(fig);
    else editor.appendChild(fig);
    if(!fig.nextElementSibling){const p=document.createElement('p');p.appendChild(document.createElement('br'));fig.after(p);}
    saved=null;onChange();return 'inserted';
  }
  function removeImage(){const fig=editor.querySelector('figure[data-nc-inline-image="1"]');if(!fig)return false;fig.remove();saved=null;onChange();return true;}
  return {value:()=>serialize(editor),empty:()=>!editor.textContent.trim(),reset:(value)=>{load(value);saved=null;onChange();},insertImage,removeImage,hasImage:()=>!!editor.querySelector('figure[data-nc-inline-image="1"]')};
}
