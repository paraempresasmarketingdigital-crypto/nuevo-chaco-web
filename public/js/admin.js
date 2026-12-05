import {readFrame,stripFrame,withFrame,frameStyle,defaultFrame} from './photo-frame.mjs';
import {mediaUrl} from './media-url.mjs';
import {mountRadioAdmin} from './radio-admin.js?v=nc8';
import {api,$,$$,escaped,notify,formObject,user,logout,token,humanDate,statusBadge} from './api.js?v=nc8';
import {richHtml} from './richtext.mjs';
import {richToolbar,mountRichEditor} from './rich-editor.js?v=nc8';
const u=user(),staff=['admin1','admin2','journalist'].includes(u?.role),isAdmin=['admin1','admin2'].includes(u?.role),isSuper=u?.role==='admin1';
if(!staff){$('#admin-login-message').classList.remove('hide');}else{
  $('#admin-login-message').classList.add('hide');$('#admin-app').classList.remove('hide');
  $('#admin-name').textContent=isAdmin?'Hola, administrador':'Hola, periodista';
}
$('#admin-logout').addEventListener('click',()=>{logout();location.href='/cuenta.html';});
const menus=[['dashboard','Resumen'],['articles','Noticias'],['columnists','Crear columnista'],['columns','Crear columna'],['feeds','Fuentes RSS'],['banners','Publicidad'],['categories','Secciones'],['moderation','Comunidad y moderación'],['classifieds','Clasificados'],['polls','Encuestas'],['radio','Radio'],['settings','Ajustes'],['users','Periodistas y cuentas'],['audit','Auditoría']].filter(([k])=>staff&&(isAdmin||['dashboard','articles','columnists','columns','feeds'].includes(k))&&(isSuper||!['users','audit'].includes(k)));
let active='dashboard',editing=null,cache={},disposeEditor=()=>{};
const params=new URLSearchParams(location.hash.split('?')[1]||'');
const initialPage=location.hash.slice(1).split('?')[0];
function status(s,error=false){notify('#admin-status',s,error);}
function bindMenu(){
  $('#admin-menu').innerHTML=menus.map(([k,t])=>`<button data-page="${k}" class="${k===active?'active':''}">${escaped(t)}</button>`).join('');
  $('#admin-menu').onclick=e=>{const b=e.target.closest('[data-page]');if(b)show(b.dataset.page);};
}
function heading(title){$('#admin-title').textContent=title;}
function html(s){$('#admin-content').innerHTML=s;}
function formInit(selector,fn){$(selector)?.addEventListener('submit',async e=>{e.preventDefault();const btn=e.target.querySelector('[type="submit"]');if(btn)btn.disabled=true;try{await fn(e.target);status('Cambios guardados.');}catch(e){status(e.message,true);}finally{if(btn)btn.disabled=false;}});}
function td(s){return `<td>${escaped(s??'')}</td>`;}
function field(label,name,value='',type='text',extra=''){return `<label>${label}<input class="input" type="${type}" name="${name}" value="${escaped(value??'')}" ${extra}></label>`;}
function textarea(label,name,value='',rows=6){return `<label>${label}<textarea name="${name}" rows="${rows}">${escaped(value)}</textarea></label>`;}
function check(label,name,value=false){return `<label><input type="checkbox" name="${name}" ${value===true||value==='true'?'checked':''}> ${label}</label>`;}
function select(label,name,opts,value){return `<label>${label}<select name="${name}">${opts.map(o=>{const v=Array.isArray(o)?o[0]:o,t=Array.isArray(o)?o[1]:o;return `<option value="${escaped(v)}" ${String(v)===String(value)?'selected':''}>${escaped(t)}</option>`;}).join('')}</select></label>`;}
function buttons(text='Guardar'){return `<div class="wide action-row"><button type="submit" class="btn">${escaped(text)}</button><button type="button" class="btn outline" id="cancel-edit">Cancelar</button></div>`;}
function cancel(fn){$('#cancel-edit')?.addEventListener('click',fn);}
async function show(k){disposeEditor();active=k;editing=null;$('#admin-content').onclick=null;bindMenu();heading(menus.find(x=>x[0]===k)?.[1]||'Panel');html('<p class="muted">Cargando…</p>');status('');try{
  if(k==='dashboard')await dashboard();if(k==='articles')await articles();if(k==='feeds')await feeds();if(k==='columnists')await columnistPanel();if(k==='columns')await columnsPanel();
  if(k==='banners')await banners();if(k==='categories')await categories();if(k==='moderation')await moderation();
  if(k==='classifieds')await classifieds();if(k==='polls')await polls();if(k==='settings')await settings();
  if(k==='radio'){const panel=document.createElement('div');$('#admin-content').replaceChildren(panel);await mountRadioAdmin(panel);}if(k==='users')await users();if(k==='audit')await audit();
}catch(e){html(`<div class="panel"><h2>No se pudo cargar el módulo</h2><p>${escaped(e.message)}</p></div>`);status(e.message,true);}}
async function dashboard(){const d=await api('dashboard');html(`<div class="metric-grid">${[['Noticias',d.articles],['Publicadas',d.published],['Importadas RSS',d.imported],['Usuarios',d.users],['Comunidad pendiente',d.pendingCommunity],['Clasificados pendientes',d.pendingClassifieds]].map(([name,val])=>`<div class="metric"><strong>${escaped(val)}</strong><span>${escaped(name)}</span></div>`).join('')}</div><div class="admin-panel" style="margin-top:20px"><h2>Estado de las fuentes RSS</h2><div class="scroll-x"><table class="data-table"><thead><tr><th>Fuente</th><th>Último intento</th><th>Resultado</th></tr></thead><tbody>${d.feeds.map(f=>`<tr>${td(f.name)}${td(humanDate(f.lastRun))}<td>${f.lastError?`<span class="badge rejected">${escaped(f.lastError)}</span>`:`${escaped(f.lastCount)} importadas`}</td></tr>`).join('')}</tbody></table></div><p class="muted">Última orden a GitHub: ${escaped(humanDate(d.lastDeploy)||'Sin publicar')}</p><div class="action-row"><button id="verify-sync" class="btn outline">Verificar publicación en GitHub</button><button id="resend-sync" class="btn">Reenviar actualización</button></div><div id="sync-result" role="status"></div></div>`);
  $('#verify-sync').onclick=async()=>{const el=$('#sync-result');el.textContent='Consultando GitHub Actions…';try{const x=await api('publicationStatus');if(!x.ok){el.textContent=x.error||'Sin información de GitHub';return;}const latest=x.runs?.[0];el.innerHTML=latest?`<p><strong>Última ejecución:</strong> ${escaped(latest.status)} · ${escaped(latest.conclusion||'Pendiente')} · <a href="${escaped(latest.url)}" target="_blank" rel="noopener">Abrir ejecución en GitHub</a></p>`:'<p>Todavía no hay ejecuciones registradas en GitHub.</p>';}catch(e){el.textContent=e.message;}};
  $('#resend-sync').onclick=async()=>{const el=$('#sync-result');el.textContent='Enviando actualización…';try{const r=await api('publicationRetry');el.textContent=r.queued?'GitHub aceptó la solicitud. Falta que termine la ejecución y Cloudflare Pages publique.':('GitHub rechazó la solicitud: '+(r.reason||r.error||r.code));}catch(e){el.textContent=e.message;}};
}
async function articles(initialFilter='',initialSelection=[]){const [list, cats]=await Promise.all([api('articlesList'),api('categoriesList')]);cache.articles=list;cache.categories=cats;
  html(`<div class="admin-toolbar"><button class="btn" id="new-article">+ Crear noticia</button><button class="btn outline" id="new-columnist">+ Crear columnista</button><button class="btn outline" id="new-column">+ Crear columna</button>${isSuper?'<button type="button" class="btn red" id="purge-archived">Eliminar todas las archivadas</button>':''}<input id="search-article" class="input" style="max-width:350px" placeholder="Filtrar por título / fuente / categoría"></div><div id="news-editor"></div><div class="admin-panel"><h2>Archivo editorial</h2>${isSuper?'<div class="action-row" style="margin-bottom:12px"><button type="button" class="btn outline" id="bulk-archive" disabled>Archivar seleccionadas</button><button type="button" class="btn red" id="bulk-delete" disabled>Eliminar seleccionadas</button><span class="muted" id="bulk-count" aria-live="polite">0 seleccionadas</span></div><p class="muted">Archivar retira las noticias de portada. Eliminar seleccionadas las archiva y borra definitivamente en una sola operación.</p>':''}<div class="scroll-x"><table class="data-table"><thead><tr>${isSuper?'<th><input type="checkbox" id="bulk-all" aria-label="Seleccionar todas las noticias visibles" title="Seleccionar todas las visibles"></th>':''}<th>Titular</th><th>Origen</th><th>Sección</th><th>Estado</th><th>Actualizada</th><th>Acciones</th></tr></thead><tbody id="article-rows"></tbody></table></div></div>`);
  const selected=new Set(initialSelection.map(String));
  const table=()=>{$('#article-rows').innerHTML=list.filter(x=>!$('#search-article').value||[x.title,x.sourceName,x.category].join(' ').toLowerCase().includes($('#search-article').value.toLowerCase())).slice(0,500).map(x=>`<tr>${isSuper?`<td><input type="checkbox" data-bulk-id="${escaped(x.id)}" aria-label="Seleccionar ${escaped(x.title)}" ${selected.has(String(x.id))?'checked':''}></td>`:''}<td><b>${escaped(x.title)}</b><br><small>${escaped(x.authorName)}</small></td><td>${escaped(x.origin==='rss'?x.sourceName:'Original')}</td>${td(x.category)}<td>${statusBadge(x.status)}</td>${td(humanDate(x.updatedAt))}<td><button class="btn small outline" data-edit="${x.id}">Editar</button>${isSuper&&x.status==='archived'?` <button type="button" class="btn small outline" data-permadelete="${escaped(x.id)}">Eliminar definitivamente</button>`:''}</td></tr>`).join('');};
  const boxes=()=>$$('#article-rows [data-bulk-id]');
  const chosen=()=>list.filter(x=>selected.has(String(x.id)));
  let busy=false;
  function updateBulk(){
    if(!isSuper)return;
    const visible=boxes();
    const visibleIds=new Set(visible.map(b=>b.dataset.bulkId));
    for(const id of selected)if(!visibleIds.has(id))selected.delete(id);
    const n=chosen().length,archived=chosen().filter(x=>x.status==='archived').length;
    $('#bulk-count').textContent=n+(n===1?' seleccionada':' seleccionadas');
    $('#bulk-all').checked=visible.length>0&&visible.every(b=>b.checked);
    $('#bulk-all').indeterminate=visible.some(b=>b.checked)&&!$('#bulk-all').checked;
    $('#bulk-all').disabled=busy||!visible.length;
    $('#bulk-archive').disabled=busy||!n||archived===n;
    $('#bulk-delete').disabled=busy||!n;
  }
  $('#search-article').value=initialFilter;
  $('#search-article').oninput=()=>{selected.clear();table();updateBulk();};
  table();updateBulk();$('#new-article').onclick=()=>newsEditor(null,cats);$('#new-columnist').onclick=()=>show('columnists');$('#new-column').onclick=()=>show('columns');
  if(isSuper){
    $('#article-rows').onchange=e=>{const b=e.target.closest('[data-bulk-id]');if(!b||busy)return;if(b.checked)selected.add(b.dataset.bulkId);else selected.delete(b.dataset.bulkId);updateBulk();};
    $('#bulk-all').onchange=e=>{if(busy)return;boxes().forEach(b=>{b.checked=e.target.checked;if(b.checked)selected.add(b.dataset.bulkId);else selected.delete(b.dataset.bulkId);});updateBulk();};
    async function runBulk(permanent){
      if(busy)return;
      const items=chosen().filter(x=>permanent||x.status!=='archived');
      if(!items.length)return;
      if(!confirm(permanent?'¿Eliminar DEFINITIVAMENTE '+items.length+' noticias seleccionadas? También se borrarán sus versiones y comentarios. No se puede deshacer.':'¿Archivar '+items.length+' noticias seleccionadas? Se retirarán de la edición pública.'))return;
      busy=true;
      const panel=$('#article-rows'),filter=$('#search-article').value;
      const controls=$$('#admin-content button, #admin-content input').map(el=>({el,disabled:el.disabled}));
      controls.forEach(({el})=>el.disabled=true);updateBulk();
      const done=[],errors=[];
      try{
        for(const item of items){
          if(panel.isConnected)status('Procesando '+(done.length+errors.length+1)+' de '+items.length+' noticias…');
          try{
            if(item.status!=='archived')await api('articleDelete',{id:item.id});
            if(permanent)await api('articleDeletePermanent',{id:item.id});
            done.push(String(item.id));
          }
          catch(e){errors.push({id:String(item.id),message:e.message});}
        }
        if(panel.isConnected&&active==='articles'){
          const keep=errors.map(x=>x.id);
          await articles(filter,keep);
          if(active==='articles')status((permanent?'Eliminadas: ':'Archivadas: ')+done.length+' de '+items.length+'. '+(errors.length?'No procesadas: '+errors.length+'. '+errors[0].message:'Se solicitó actualizar la edición pública.'),!!errors.length);
        }
      }catch(e){if(active==='articles')status('Procesadas: '+done.length+'. No se pudo recargar el listado: '+e.message,true);}
      finally{busy=false;controls.forEach(({el,disabled})=>{if(el.isConnected)el.disabled=disabled;});if(panel.isConnected)updateBulk();}
    }
    $('#bulk-archive').onclick=()=>runBulk(false);
    $('#bulk-delete').onclick=()=>runBulk(true);
  }
  // Limpieza manual: solo ADMIN1. Se valida el conjunto de archivadas en el servidor.
  $('#purge-archived')?.addEventListener('click',async()=>{
    if(!isSuper)return;
    const button=$('#purge-archived');button.disabled=true;
    try{
      const preview=await api('archivedPurgePreview');
      if(!preview.count){status('No hay noticias archivadas para eliminar.');return;}
      const warning=`Se eliminarán DEFINITIVAMENTE ${preview.count} noticias archivadas (${preview.rss} importadas por RSS y ${preview.original} originales), junto con sus versiones y comentarios.\n\nLas noticias publicadas y los borradores no se eliminarán. Esta operación no se puede deshacer.\n\n¿Querés continuar?`;
      if(!confirm(warning))return;
      const typed=prompt('Para confirmar el borrado masivo, escribí exactamente BORRAR ARCHIVADAS:','');
      if(typed===null)return;
      if(typed.trim()!=='BORRAR ARCHIVADAS'){status('Confirmación incorrecta. No se eliminó ninguna noticia.',true);return;}
      const result=await api('archivedPurgeExecute',{signature:preview.signature,expectedCount:preview.count,confirmation:'BORRAR ARCHIVADAS'});
      await articles();
      status(`Se eliminaron ${result.deleted} noticias archivadas (${result.rss} RSS y ${result.original} originales). Las noticias publicadas y los borradores siguen intactos.`+(result.publication?.queued?' Se solicitó actualizar la versión pública.':' Revisá el estado de publicación en GitHub.'));
    }catch(error){status('No se completó la limpieza: '+error.message,true);}
    finally{if(button.isConnected)button.disabled=false;}
  });
  const category=params.get('category');if(category){newsEditor({category,status:'draft',permanent:true,showSource:true,authorName:u.name},cats);params.delete('category');}
  const editId=params.get('edit');if(editId){try{await openEditorialArticle(await api('articleGet',{id:editId}),cats);}catch(e){status(e.message,true);}params.delete('edit');}
  $('#article-rows').onclick=async e=>{
    const del=e.target.closest('[data-permadelete]');
    if(del){
      if(!isSuper)return;
      const article=list.find(x=>x.id===del.dataset.permadelete);
      if(!article)return status('No se encontró la noticia.',true);
      if(!confirm('¿Eliminar DEFINITIVAMENTE la noticia «'+article.title+'»?\n\nNo se puede recuperar después.'))return;
      del.disabled=true;
      try{
        await api('articleDeletePermanent',{id:article.id});
        status('Noticia eliminada de la base. La portada puede demorar unos instantes en actualizarse.');
        await articles();
      }catch(error){del.disabled=false;status(error.message,true);}
      return;
    }
    const btn=e.target.closest('[data-edit]');if(!btn)return;
    try{const x=await api('articleGet',{id:btn.dataset.edit});await openEditorialArticle(x,cats);}catch(error){status(error.message,true);}
  };
}
async function openEditorialArticle(x,cats){return newsEditor(x,cats,x.columnistId?await api('columnistsList'):null);}
async function columnistPanel(){
 const profiles=await api('columnistsList').catch(e=>{throw Error('Para activar columnistas, actualizá Apps Script y ejecutá migrarNuevoChaco. '+e.message);});
 html('<div class="admin-panel"><h2>Columnistas del diario</h2><button class="btn" id="profile-new">+ Crear columnista</button><div id="profile-editor"></div><div id="profile-list"></div></div>');
 const list=$('#profile-list');
 list.innerHTML=profiles.map(x=>'<div class="thread"><b>'+escaped(x.name)+'</b><p>'+escaped(x.bio)+'</p><button class="btn outline small" data-profile="'+escaped(x.id)+'">Editar</button>'+(isAdmin?' <button class="btn red small" data-profile-delete="'+escaped(x.id)+'">Eliminar</button>':'')+'</div>').join('')||'<p class="muted">Todavía no hay columnistas registrados.</p>';
 function edit(x={}){
  $('#profile-editor').innerHTML='<form id="profile-form" class="form-grid"><h3 class="wide">'+(x.id?'Editar columnista':'Nuevo columnista')+'</h3>'+field('Nombre y apellido','name',x.name,'text','required maxlength="100"')+'<div class="wide">'+textarea('Breve biografía','bio',x.bio,5)+'</div><div class="wide">'+field('Fotografía (URL HTTPS o archivo)','image',x.image,'url','required')+'<input id="profile-file" type="file" accept="image/jpeg,image/png,image/webp"><button id="profile-upload" type="button" class="btn outline small">Subir foto</button><img id="profile-preview" alt="Vista previa" style="width:130px;height:160px;object-fit:cover;margin-top:12px"></div>'+field('Profesión o actividad','profession',x.profession)+field('Instagram','instagram',x.instagram,'url')+field('Facebook','facebook',x.facebook,'url')+field('YouTube','youtube',x.youtube,'url')+field('Sitio web','website',x.website,'url')+'<div class="wide"><h3>Obras y proyectos</h3><div id="works-list"></div><button type="button" class="btn outline" id="work-add">+ Agregar obra o proyecto</button></div>'+buttons('Guardar columnista')+'</form>';
  const form=$('#profile-form'),file=$('#profile-file'),img=$('#profile-preview'),upload=$('#profile-upload');let busy=false;
  const worksList=$('#works-list');let works=[];try{works=JSON.parse(x.works||'[]');}catch{}if(!Array.isArray(works))works=[];
  function addWork(w={}){const el=document.createElement('div');el.className='admin-panel';el.innerHTML=field('Título','workTitle',w.title)+textarea('Descripción','workDescription',w.description,3)+field('Portada (URL HTTPS)','workImage',w.image,'url')+field('Enlace de consulta o compra','workUrl',w.url,'url')+'<button type="button" class="btn outline small">Quitar obra</button>';el.querySelector('button').onclick=()=>el.remove();worksList.append(el);}
  works.forEach(addWork);$('#work-add').onclick=()=>addWork();
  const preview=()=>{const src=mediaUrl(form.elements.image.value);img.hidden=!src;if(src)img.src=src;else img.removeAttribute('src');};
  form.elements.bio.required=true;form.elements.bio.maxLength=1800;form.elements.image.oninput=preview;preview();
  upload.onclick=async()=>{if(!file.files?.[0])return status('Elegí una fotografía.',true);busy=true;upload.disabled=true;try{const r=await uploadArticlePhoto(file.files[0]);form.elements.image.value=r.url;file.value='';preview();status('Foto cargada. Guardá el perfil.');}catch(e){status(e.message,true);}finally{busy=false;upload.disabled=false;}};
  formInit('#profile-form',async f=>{if(busy||file.files?.length)throw Error('Terminá de subir la fotografía antes de guardar.');await api('columnistSave',{item:{...formObject(f),id:x.id,works:JSON.stringify([...worksList.children].map(el=>({title:el.querySelector('[name=workTitle]').value,description:el.querySelector('[name=workDescription]').value,image:el.querySelector('[name=workImage]').value,url:el.querySelector('[name=workUrl]').value})).filter(w=>w.title.trim()))}});await columnistPanel();});
  cancel(()=>{$('#profile-editor').replaceChildren();});
 }
 $('#profile-new').onclick=()=>edit();
 list.onclick=async e=>{const btn=e.target.closest('[data-profile]'),del=e.target.closest('[data-profile-delete]');if(btn)edit(profiles.find(x=>x.id===btn.dataset.profile));if(del&&confirm('¿Eliminar este perfil? No se borrarán sus publicaciones.')){del.disabled=true;try{await api('columnistDelete',{id:del.dataset.profileDelete});await columnistPanel();status('Perfil eliminado.');}catch(err){status(err.message,true);del.disabled=false;}}};
 if(!profiles.length)edit();
}
async function columnsPanel(){
 const [profiles,cats,list]=await Promise.all([api('columnistsList').catch(e=>{throw Error('Actualizá Apps Script y ejecutá migrarNuevoChaco. '+e.message);}),api('categoriesList'),api('articlesList')]);
 if(!profiles.length){html('<div class="admin-panel"><p>Registrá primero un columnista.</p><button id="go-profile" class="btn">Crear columnista</button></div>');$('#go-profile').onclick=()=>show('columnists');return;}
 html('<div class="admin-toolbar"><button id="column-new" class="btn">+ Crear columna</button></div><div id="news-editor"></div><div class="admin-panel"><h2>Archivo de columnas</h2><div id="column-list"></div></div>');
 $('#column-list').innerHTML=list.filter(x=>x.columnistId).map(x=>'<div class="thread"><b>'+escaped(x.title)+'</b><p>'+escaped(x.authorName)+' · '+statusBadge(x.status)+'</p><button class="btn outline small" data-column="'+escaped(x.id)+'">Editar</button>'+(isSuper&&x.status==='archived'?' <button class="btn red small" data-column-delete="'+escaped(x.id)+'">Eliminar definitivamente</button>':'')+'</div>').join('')||'<p class="muted">Todavía no hay columnas.</p>';
 $('#column-list').onclick=async e=>{const btn=e.target.closest('[data-column]'),del=e.target.closest('[data-column-delete]');try{if(btn)newsEditor(await api('articleGet',{id:btn.dataset.column}),cats,profiles);if(del&&confirm('¿Eliminar definitivamente esta columna?')){await api('articleDeletePermanent',{id:del.dataset.columnDelete});await columnsPanel();status('Columna eliminada.');}}catch(err){status(err.message,true);}};
 $('#column-new').onclick=()=>newsEditor(null,cats,profiles);newsEditor(null,cats,profiles);
}
function newsEditor(x,cats,profiles=null){
  const columnMode=Array.isArray(profiles);
  disposeEditor();
  editing=x?.id?x:null;
  const d=x||{title:'',subtitle:'',body:'',image:'',imageAlt:'',category:'Actualidad',status:'draft',featured:false,permanent:true,showSource:true,sourceName:'',sourceUrl:'',videoUrl:'',authorName:u.name};
  const categories=[...new Set(['Actualidad',...cats.map(a=>a.name),'Policiales','Política','Economía','Sociedad','Cultura','Deportes'])];
  $('#news-editor').innerHTML=`<div class="admin-panel"><div class="admin-toolbar"><h2>${editing?'Editar noticia':'Nueva noticia'} · Redacción rápida</h2><span class="muted">El editor queda abierto mientras trabajás.</span></div><form id="news-form">
  <div class="editor-quick-actions"><button type="button" id="save-draft" class="btn outline">Guardar borrador</button><button type="button" id="publish-now" class="btn">Publicar</button><button type="button" id="publish-next" class="btn red">Publicar y crear otra +</button><button type="button" id="toggle-preview" class="btn outline">Vista previa</button><button type="button" id="editor-exit" class="btn outline">Cerrar editor</button></div>
  <div class="editor-layout"><div class="form-grid">
  <div class="wide">${field('Titular de la noticia','title',d.title,'text','required maxlength="220" placeholder="Escribí el título"')}</div>
  <div class="wide">${textarea('Bajada / resumen','subtitle',d.subtitle,2)}</div>
  ${columnMode?'<input type="hidden" name="category" value="Opinión">'+select('Columnista','columnistId',[['','Seleccioná un columnista'],...profiles.map(p=>[p.id,p.name])],d.columnistId||''):select('Sección','category',categories,d.category||'Actualidad')+field('Autor visible','authorName',d.authorName||u.name)}
  <div class="wide"><label>Fotografía principal (seleccioná un archivo o pegá una URL)</label><input name="image" class="input" type="url" value="${escaped(stripFrame(d.image))}" placeholder="https://..."><div class="action-row"><input id="article-image-file" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Elegir fotografía"><button type="button" class="btn small outline" id="upload-image">Subir foto</button></div><details class="nc-photo-frame" id="photo-frame" open><summary>Vista previa de portada · ajustar encuadre</summary><div class="nc-photo-frame-preview"><img id="frame-preview" alt="Vista previa del encuadre de portada" hidden><span id="frame-category" class="eyebrow">Actualidad</span></div><strong id="frame-title">Título de la noticia</strong><p class="rte-hint">Este marco tiene la misma proporción que la fotografía destacada de portada. El archivo original se conserva.</p><div class="nc-photo-frame-controls"><label>Modo <select id="frame-mode"><option value="cover">Llenar el marco</option><option value="contain">Mostrar foto completa</option></select></label><label>Horizontal <input id="frame-x" type="range" min="0" max="100" value="50" aria-label="Posición horizontal"></label><label>Vertical <input id="frame-y" type="range" min="0" max="100" value="50" aria-label="Posición vertical"></label><button type="button" class="btn small outline" id="frame-reset">Centrar</button></div></details></div>
  <div class="wide"><label for="article-body">Contenido de la noticia</label><div class="rte-shell"><div id="rte-tools">${richToolbar()}</div><div id="article-body" class="rte-edit" role="textbox" aria-label="Contenido de la noticia" aria-multiline="true" contenteditable="true" spellcheck="true" data-placeholder="Escribí la noticia aquí. Podés aplicar negrita, cursiva, tamaños y alineación sin escribir código."></div></div><p class="rte-hint">Escribí normalmente. Seleccioná texto y aplicá el formato desde la barra superior.</p><div class="action-row"><label for="inline-photo-file">Segunda fotografía (opcional, dentro del texto)</label><input id="inline-photo-file" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Elegir segunda fotografía"><button type="button" class="btn small outline" id="inline-photo-upload">Insertar fotografía en el texto</button><button type="button" class="btn small outline" id="inline-photo-remove" hidden>Quitar segunda fotografía</button></div><p class="rte-hint">Para elegir la ubicación, dejá el cursor al final del párrafo donde debe aparecer la imagen. Se usa la misma subida que para la foto principal.</p></div>
  <details class="wide"><summary>Más opciones editoriales</summary><div class="form-grid" style="margin-top:15px">${field('Texto alternativo de la fotografía','imageAlt',d.imageAlt)}${field('Video YouTube','videoUrl',d.videoUrl,'url')}${field('Descripción para buscadores','seoDescription',d.seoDescription||'')}${field('Nombre de la fuente','sourceName',d.sourceName)}${field('URL de la fuente','sourceUrl',d.sourceUrl,'url')}<div class="wide">${check('Mostrar «Fuente» debajo de la foto','showSource',d.showSource)}${check('Destacar en portada','featured',d.featured)}${check('Mantener permanentemente (sin vencimiento RSS)','permanent',d.permanent)}</div></div></details>
  </div><div class="editor-live" id="editor-live" hidden><span class="eyebrow" id="prev-cat"></span><h2 id="prev-title"></h2><p class="subtitle" id="prev-subtitle"></p><img id="prev-image" hidden alt="Vista previa"><div id="prev-source" class="source"></div><div class="article-body" id="preview-body"></div></div></div></form>
  <p class="status" id="editor-status"></p><div id="article-history-list"></div>${editing?`<div class="action-row"><button id="article-history" class="btn outline small">Historial</button><button id="article-archive" class="btn outline small">Archivar noticia</button></div>`:''}</div>`;
  $('#news-editor').scrollIntoView({behavior:'smooth',block:'start'});
  const form=$('#news-form');
  let rte, mainLocal='', mainPending=false, uploading=0, closed=false, frame=readFrame(d.image);
  const localPhotos=new Map(),ownedUrls=new Set();
  const localUrl=file=>{const url=URL.createObjectURL(file);ownedUrls.add(url);return url;};
  const displayPhoto=url=>localPhotos.get(stripFrame(url))||mediaUrl(url)||stripFrame(url);
  disposeEditor=()=>{closed=true;for(const url of ownedUrls)URL.revokeObjectURL(url);ownedUrls.clear();localPhotos.clear();};
  const frameMode=$('#frame-mode'),frameX=$('#frame-x'),frameY=$('#frame-y');
  function setFrameControls(){frameMode.value=frame.mode;frameX.value=frame.x;frameY.value=frame.y;}
  function showFrame(src,v){const img=$('#frame-preview');if(src){if(img.getAttribute('src')!==src)img.src=src;}else img.removeAttribute('src');img.hidden=!src;img.style.cssText=frameStyle(frame);$('#frame-category').textContent=v.category||'Actualidad';$('#frame-title').textContent=v.title||'Título de la noticia';}
  setFrameControls();
  for(const el of [frameMode,frameX,frameY])el.addEventListener('input',()=>{frame={mode:frameMode.value,x:Number(frameX.value),y:Number(frameY.value)};preview();});
  $('#frame-reset').onclick=()=>{frame=defaultFrame();setFrameControls();preview();};
  function preview(){const v=formObject(form);$('#prev-title').textContent=v.title||'Título de la noticia';$('#prev-subtitle').textContent=v.subtitle||'';$('#prev-cat').textContent=v.category||'Actualidad';$('#preview-body').innerHTML=richHtml(rte?rte.value():d.body||'',displayPhoto);const src=mainLocal||displayPhoto(v.image);showFrame(src,v);const img=$('#prev-image');if(src){if(img.getAttribute('src')!==src)img.src=src;}else img.removeAttribute('src');img.hidden=!src;$('#prev-source').textContent=v.sourceName?'Fuente: '+v.sourceName:'';}
  rte=mountRichEditor($('#article-body'),$('#rte-tools'),d.body||'',preview,displayPhoto);
  function photoControls(){$('#inline-photo-remove').hidden=!rte.hasImage();}
  photoControls();
  $('#inline-photo-upload').onclick=async()=>{
    const btn=$('#inline-photo-upload');
    try{
      const file=$('#inline-photo-file').files?.[0];
      if(!file)throw Error('Elegí la segunda fotografía.');
      btn.disabled=true;uploading++;$('#editor-status').textContent='Subiendo segunda fotografía…';
      const result=await uploadArticlePhoto(file);
      if(closed)return;localPhotos.set(result.url,localUrl(file));const action=rte.insertImage(result.url,displayPhoto(result.url));
      photoControls();preview();
      $('#editor-status').textContent=action==='replaced'?'Segunda fotografía reemplazada. Guardá la noticia para conservar el cambio.':'Segunda fotografía insertada. Guardá la noticia para conservar el cambio.';
      $('#inline-photo-file').value='';
    }catch(e){if(!closed){$('#editor-status').textContent=e.message;status(e.message,true);}}
    finally{if(btn.disabled)uploading--;btn.disabled=false;}
  };
  $('#inline-photo-remove').onclick=()=>{
    if(rte.removeImage()){photoControls();preview();$('#editor-status').textContent='Fotografía interior quitada. Guardá la noticia para conservar el cambio.';}
  };
  $('#toggle-preview').onclick=()=>{const pane=$('#editor-live');pane.hidden=!pane.hidden;pane.closest('.editor-layout').classList.toggle('with-preview',!pane.hidden);$('#toggle-preview').textContent=pane.hidden?'Vista previa':'Ocultar vista previa';};
  form.addEventListener('input',preview);form.addEventListener('change',preview);preview();
  const fileInput=$('#article-image-file'),uploadButton=$('#upload-image');
  fileInput.addEventListener('change',()=>{const file=fileInput.files?.[0];mainPending=!!file;mainLocal=file?localUrl(file):'';if(file){frame=defaultFrame();setFrameControls();}$('#editor-status').textContent=file?'Vista previa local. Presioná Subir foto para guardarla.':'';preview();});
  form.elements.image.addEventListener('input',()=>{mainPending=false;mainLocal='';fileInput.value='';frame=readFrame(form.elements.image.value);setFrameControls();preview();});
  uploadButton.onclick=async()=>{
    const f=fileInput.files?.[0];if(!f){status('Elegí la fotografía.',true);return;}
    uploading++;uploadButton.disabled=fileInput.disabled=form.elements.image.disabled=true;
    try{if(!mainLocal)mainLocal=localUrl(f);preview();$('#editor-status').textContent='Subiendo imagen…';const r=await uploadArticlePhoto(f);if(closed)return;localPhotos.set(r.url,mainLocal);form.elements.image.value=r.url;mainPending=false;fileInput.value='';$('#editor-status').textContent='Fotografía guardada en el servidor. La vista pública estará disponible tras el despliegue.';preview();}
    catch(e){if(!closed){$('#editor-status').textContent=e.message;status(e.message,true);}}
    finally{uploading--;uploadButton.disabled=fileInput.disabled=form.elements.image.disabled=false;}
  };
  let saving=false;
  async function save(mode,next){
    if(saving)return;
    if(uploading||mainPending){const message=uploading?'Esperá a que termine la subida de la fotografía.':'Presioná Subir foto antes de guardar la noticia.';$('#editor-status').textContent=message;status(message,true);return;}
    if(!form.reportValidity())return;
    if(mode==='published'&&rte.empty()){const msg='Antes de publicar, escribí el contenido de la noticia.';$('#editor-status').textContent=msg;status(msg,true);return;}
    const d=formObject(form);if(columnMode&&!d.columnistId){status('Seleccioná un columnista.',true);return;}d.image=withFrame(d.image,frame);d.body=rte.value();
    if(d.body.length>39000){status('La noticia supera la capacidad del editor. Dividí el contenido en dos publicaciones.',true);return;}
    for(const k of ['showSource','featured','permanent'])d[k]=!!form.elements[k]?.checked;
    d.status=mode;saving=true;$$('.editor-quick-actions button').forEach(b=>b.disabled=true);
    $('#editor-status').textContent='Guardando la noticia…';
    try{
      const result=await api('articleSave',{item:{...d,id:editing?.id}});
      const pub=result.publication||{queued:false,reason:'Sin información sobre sincronización'};
      const pending=mode==='published'&&pub.queued;
      const message=mode==='draft'?'Borrador guardado.':mode==='published'?'Noticia guardada. El portal en vivo puede tardar cerca de un minuto en mostrarla; comprobá la publicación antes de darla por visible. '+(pub.queued?'GitHub recibió la orden de generar la página permanente.':'GitHub todavía no confirmó la generación de la página permanente.'): 'Guardado.';
      if(next&&mode==='published'){newsEditor(null,cats,profiles);$('#editor-status').textContent=message;}
      else{
        const saved=await api('articleGet',{id:result.id});editing=saved;
        $('#editor-status').innerHTML=`${escaped(message)} ${mode==='published'?'<button type="button" class="btn small outline" id="check-public-article">Comprobar en el portal</button>':''}`;
        $('#check-public-article')?.addEventListener('click',()=>checkPublicArticle(saved));
        if(mode==='published')status(message);
      }
      if(next&&mode==='published')status(message);
    }catch(e){status(e.message,true);$('#editor-status').textContent=e.message;}
    finally{saving=false;$$('.editor-quick-actions button').forEach(b=>b.disabled=false);}
  }
  async function checkPublicArticle(a){
    const place=$('#editor-status');place.textContent='Comprobando la versión pública…';
    try{
      const r=await fetch('/api/news?revisar='+Date.now(),{cache:'no-store'});
      if(!r.ok)throw Error('La portada devolvió HTTP '+r.status);
      const d=await r.json();if(!d.ok)throw Error(d.error||'No se puede leer la portada');const found=(d.data?.articles||[]).find(x=>x.id===a.id&&x.status==='published');
      if(!found){place.innerHTML=`La noticia está guardada, pero todavía no aparece en el portal. <button class="btn small outline" id="check-public-article">Volver a comprobar</button>`;}
      else{place.innerHTML=`<strong>Confirmado: la noticia figura en el portal público.</strong> <a class="btn small" href="/noticia.html?slug=${encodeURIComponent(a.slug)}" target="_blank" rel="noopener">Abrir noticia</a>`;return;}
      $('#check-public-article').onclick=()=>checkPublicArticle(a);
    }catch(e){place.textContent='No fue posible comprobar la publicación: '+e.message;}
  }
  $('#save-draft').onclick=()=>save('draft',false);$('#publish-now').onclick=()=>save('published',false);$('#publish-next').onclick=()=>save('published',true);
  $('#editor-exit').onclick=()=>show(columnMode?'columns':'articles');
  $('#article-archive')?.addEventListener('click',async()=>{if(!confirm('¿Archivar la noticia?'))return;try{await api('articleDelete',{id:editing.id});await show('articles');}catch(e){status(e.message,true);}});
  $('#article-history')?.addEventListener('click',async()=>{try{const versions=await api('versionsList',{id:editing.id});$('#article-history-list').innerHTML=versions.map(v=>`<p>Versión ${escaped(v.version)} · ${escaped(humanDate(v.at))} <button class="btn outline small restore" data-ver="${v.id}">Restaurar</button></p>`).join('')||'<p>Sin versiones anteriores.</p>';$('#article-history-list').onclick=async e=>{const b=e.target.closest('.restore');if(!b)return;if(!confirm('¿Restaurar versión?'))return;try{await api('articleRestore',{versionId:b.dataset.ver});status('Versión restaurada.');await show('articles');}catch(e){status(e.message,true);}};}catch(e){status(e.message,true);}});
}
async function uploadArticlePhoto(file){
  const img=await encodeImage(file);
  const data=await api('mediaUpload',img);
  if(!data?.url)throw Error('No se pudo cargar la fotografía.');
  return data;
}

async function encodeImage(file){if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Formato no admitido');
  const bmp=await createImageBitmap(file),scale=Math.min(1,1400/bmp.width,1400/bmp.height),canvas=document.createElement('canvas');canvas.width=Math.round(bmp.width*scale);canvas.height=Math.round(bmp.height*scale);
  canvas.getContext('2d').drawImage(bmp,0,0,canvas.width,canvas.height);
  let blob;for(const quality of [.78,.64,.50]){blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));if(blob&&blob.size<950000)break;}if(!blob||blob.size>=950000)throw Error('La imagen es demasiado grande. Probá con un archivo más pequeño.');
  const str=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob);});return {mime:'image/webp',base64:str.split(',')[1]};
}
async function feeds(){const list=await api('feedList');cache.feeds=list;
 html(`<div class="admin-panel"><div class="admin-toolbar"><h2>Actualidad · Fuentes RSS</h2><button class="btn" id="import-now">Importación automática ahora</button><button class="btn outline" id="add-feed">Agregar fuente</button></div><p>Seleccioná un medio, revisá sus noticias y <strong>publicá las que elijas</strong>. Si no se identifica la sección, se publican en Actualidad y aparecen en portada. Las noticias RSS caducan a las 72 horas.</p><div class="rss-source-grid">${list.map(f=>`<div class="rss-source"><div><strong>${escaped(f.name)}</strong><small>${escaped(f.enabled?'Habilitada':'Deshabilitada')} · ${escaped(f.lastError||'Sin errores registrados')}</small></div><div><button class="btn small" data-feed="${escaped(f.id)}">Ver noticias</button><button class="btn outline small" data-edit-feed="${escaped(f.id)}">Configurar</button></div></div>`).join('')}</div><div id="rss-test-results" aria-live="polite"></div></div><div id="rss-form"></div>`);
 $('#import-now').onclick=async()=>{try{status('Consultando fuentes…');const r=await api('feedsImport');status('Importación automática: '+r.added+' noticias nuevas. Revisá el resultado de cada fuente.');$('#rss-test-results').innerHTML=`<div class="admin-panel"><pre style="white-space:pre-wrap">${escaped(JSON.stringify(r.results,null,2))}</pre></div>`;}catch(e){status(e.message,true);}};
 $('#add-feed').onclick=()=>feedForm({enabled:true,limitPerDay:2});
 $$('.rss-source [data-edit-feed]').forEach(b=>b.onclick=()=>feedForm(list.find(f=>f.id===b.dataset.editFeed)));
 $$('.rss-source [data-feed]').forEach(b=>b.onclick=async()=>{const f=list.find(a=>a.id===b.dataset.feed),out=$('#rss-test-results');out.innerHTML='<p>Descargando titulares de '+escaped(f.name)+'…</p>';try{
  const r=await api('feedTest',{id:f.id});out.innerHTML=`<div class="admin-panel"><div class="admin-toolbar"><h2>${escaped(f.name)} · ${r.total} noticias disponibles</h2><a href="${escaped(f.url)}" target="_blank" rel="noopener noreferrer" class="btn outline small">Abrir RSS</a></div><div class="rss-actions"><label><input type="checkbox" id="rss-all"> Seleccionar todas</label><button id="rss-publish" class="btn">Publicar seleccionadas en NUEVO CHACO</button><span id="rss-count" class="muted"></span></div><div class="rss-results-list">${r.articles.map((a,i)=>`<label class="rss-item"><input type="checkbox" data-rss-item="${i}"><img loading="lazy" src="${escaped(a.image||'/images/placeholder.svg')}" alt=""><span><b>${escaped(a.title)}</b><p>${escaped(a.excerpt)}</p><small>${escaped(a.category||'Actualidad')} · <a href="${escaped(a.link)}" target="_blank" rel="noopener noreferrer">Ver fuente</a></small></span></label>`).join('')}</div></div>`;
  const boxes=()=>$$('[data-rss-item]');$('#rss-all').onchange=e=>{boxes().forEach(x=>x.checked=e.target.checked);$('#rss-count').textContent=boxes().filter(x=>x.checked).length+' seleccionadas';};boxes().forEach(x=>x.onchange=()=>$('#rss-count').textContent=boxes().filter(x=>x.checked).length+' seleccionadas');
  $('#rss-publish').onclick=async()=>{const selected=boxes().filter(c=>c.checked).map(c=>r.articles[Number(c.dataset.rssItem)].link);if(!selected.length){status('Elegí al menos una noticia.',true);return;}if(selected.length>20){status('Seleccioná hasta veinte por operación.',true);return;}try{status('Publicando noticias seleccionadas…');const save=await api('feedPublishSelected',{id:f.id,links:selected});status('Publicadas '+save.added+' noticias. Ya están en el archivo editorial; '+save.duplicates+' estaban importadas.');$('#rss-count').textContent=`Publicadas: ${save.added} · duplicadas: ${save.duplicates}`;boxes().forEach(x=>x.checked=false);}catch(e){status(e.message,true);}};
  out.scrollIntoView({behavior:'smooth',block:'start'});status('Fuente consultada: '+f.name);
 }catch(e){out.innerHTML=`<p class="status" style="color:#b12f3e">${escaped(e.message)}</p>`;status(f.name+': '+e.message,true);}});
}
function feedForm(f){$('#rss-form').innerHTML=`<form id="feed-form" class="admin-panel form-grid"><h2 class="wide">${f.id?'Editar':'Nueva'} fuente</h2>${field('Nombre','name',f.name,'text','required')}${field('Dirección RSS https','url',f.url,'url','required')}${field('Noticias por día','limitPerDay',f.limitPerDay||2,'number','min="0" max="20"')}${check('Habilitada','enabled',f.enabled)}${buttons()}</form>`;
  formInit('#feed-form',async form=>{const d=formObject(form);d.enabled=form.elements.enabled.checked;await api('feedSave',{item:{...f,...d}});await feeds();});cancel(()=>$('#rss-form').innerHTML='');}
async function banners(){const items=await api('bannersList');html(`<div class="admin-panel"><div class="admin-toolbar"><h2>Publicidad y espacios</h2><button class="btn" id="new-banner">+ Nuevo banner</button></div><p class="muted">Cuando no hay un banner activo, aparece automáticamente el anuncio «Tu marca puede estar aquí».</p><div id="banner-form"></div>${items.map(x=>`<div class="thread"><b>${escaped(x.title||'Sin título')}</b> · ${escaped(x.placement)} · ${x.enabled?'Activo':'Inactivo'}<div class="action-row"><button data-edit="${x.id}" class="btn small outline">Editar</button><button data-delete="${x.id}" class="btn small outline">Eliminar</button></div></div>`).join('')}</div>`);$('#new-banner').onclick=()=>bannerForm({enabled:true},items);const placement=params.get('placement');if(placement){const existing=items.find(b=>b.placement===placement&&b.enabled)||items.find(b=>b.placement===placement);bannerForm(existing||{enabled:true,placement},items);params.delete('placement');}$('#admin-content').onclick=async e=>{const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-delete]');if(edit)bannerForm(items.find(x=>x.id===edit.dataset.edit),items);if(del&&confirm('¿Eliminar banner?')){try{await api('bannerDelete',{id:del.dataset.delete});await banners();}catch(e){status(e.message,true);}}};}
function bannerForm(x){
  $('#banner-form').innerHTML=`<form id="banner-edit" class="banner-simple-form">
    <h2>${x.id?'Cambiar':'Colocar'} banner</h2><p>Elegí la imagen y presioná <strong>Guardar y publicar</strong>. No hace falta completar otros datos.</p>
    <div>Espacio del periódico${select('','placement',[['cabecera','Cabecera'],['lateral','Lateral'],['entre-noticias','Entre noticias']],x.placement||'cabecera')}</div>
    <label class="banner-file-pick">Imagen del banner <input id="banner-image-file" type="file" accept="image/jpeg,image/png,image/webp" ${x.image?'':'required'}></label>
    ${x.image?`<div class="banner-current"><img src="${escaped(x.image)}" alt="Banner actual"><p>Si no elegís otra imagen, se conserva la actual.</p></div>`:''}
    <details><summary>Opcional: enlace del anunciante</summary>${field('Dirección web (https://)','url',x.url,'url')}</details>
    <div class="action-row"><button type="submit" class="btn">Guardar y publicar banner</button><button type="button" id="banner-cancel" class="btn outline">Cancelar</button></div>
    <p class="status" id="banner-progress" aria-live="polite"></p>
  </form>`;
  $('#banner-cancel').onclick=()=>$('#banner-form').innerHTML='';
  $('#banner-edit').onsubmit=async e=>{
    e.preventDefault();const form=e.currentTarget,button=form.querySelector('[type="submit"]');
    button.disabled=true;const progress=$('#banner-progress');
    try{
      const chosen=$('#banner-image-file').files?.[0];let image=x.image||'';
      if(chosen){progress.textContent='Subiendo imagen…';const result=await uploadArticlePhoto(chosen);image=result.url;}
      if(!image)throw Error('Seleccioná una imagen para el banner.');
      progress.textContent='Guardando el banner…';
      const d={...x,title:x.title||'Publicidad',placement:form.elements.placement.value,image,url:form.elements.url?.value||'',enabled:true};
      await api('bannerSave',{item:d});await banners();status('Banner guardado. Se solicitó la actualización de la portada.');
    }catch(err){progress.textContent='No se pudo subir o guardar el banner: '+err.message;status(err.message,true);}
    finally{button.disabled=false;}
  };
}

async function categories(){const items=await api('categoriesList');html(`<div class="admin-panel"><h2>Secciones del periódico</h2><div id="category-editor"></div><button id="new-category" class="btn">+ Nueva sección</button>${items.map(x=>`<div class="thread"><b>${escaped(x.name)}</b> · ${x.enabled?'Visible':'Oculta'} · Orden: ${escaped(x.sort)} <button class="btn outline small edit-cat" data-id="${x.id}">Editar</button></div>`).join('')}</div>`);$('#new-category').onclick=()=>catForm({enabled:true,sort:items.length+1});$$('.edit-cat').forEach(b=>b.onclick=()=>catForm(items.find(x=>x.id===b.dataset.id)));}
function catForm(x){$('#category-editor').innerHTML=`<form class="form-grid" id="cat-form">${field('Nombre','name',x.name,'text','required')}${field('Orden','sort',x.sort,'number')}${check('Visible','enabled',x.enabled)}${buttons()}</form>`;formInit('#cat-form',async f=>{const d=formObject(f);d.enabled=f.elements.enabled.checked;await api('categorySave',{item:{...x,...d}});await categories();});cancel(()=>$('#category-editor').innerHTML='');}
async function moderation(){const r=await api('moderationList');const sections=[['community','Conversaciones',r.community],['comment','Comentarios',r.comments],['classified','Clasificados',r.classifieds],['report','Denuncias',r.reports]];html(sections.map(([type,title,items])=>`<div class="admin-panel"><h2>${title}</h2>${items.slice(0,100).map(x=>`<div class="thread"><div><span class="badge ${escaped(x.status)}">${escaped(x.status)}</span> <b>${escaped(x.title||x.userName||x.targetType||'Comentario')}</b> <small>${escaped(humanDate(x.createdAt))}</small></div><p>${escaped(x.body||x.description||x.reason||'')}</p>${x.image?`<img src="${escaped(x.image)}" alt="Fotografía para moderar" style="max-height:190px;max-width:100%;object-fit:contain">`:``}<div class="action-row">${['approved','rejected','pending',...(type==='report'?['resolved']:[])].map(s=>`<button class="btn small outline mod-action" data-type="${type}" data-id="${x.id}" data-state="${s}">${s}</button>`).join('')}</div></div>`).join('')||'<p>No hay elementos.</p>'}</div>`).join(''));$$('.mod-action').forEach(b=>b.onclick=async()=>{try{await api('moderate',{type:b.dataset.type,id:b.dataset.id,status:b.dataset.state});await moderation();status('Moderación aplicada.');}catch(e){status(e.message,true);}});}
async function classifieds(){
 const items=(await api('moderationList')).classifieds;
 html(`<div class="admin-panel"><h2>Publicar clasificado</h2><p>El administrador publica directamente. Los avisos de lectores requieren revisión.</p>
 <form id="staff-classified" class="form-grid">
 ${field('Título','title','','text','required')}
 ${select('Categoría','category',['Inmuebles','Vehículos','Empleos','Servicios','Compra y venta','Emprendimientos','Otros'],'Servicios')}
 ${field('Localidad','location','','text','required')}${field('Precio o condición','price','')}
 ${field('Teléfono','phone','','text','required')}<div class="wide">${textarea('Descripción','description','',3)}</div>
 <div class="wide">${field('Imagen HTTPS','image','','url')}<input id="classified-photo" type="file" accept="image/jpeg,image/png,image/webp"><button class="btn outline small" type="button" id="classified-photo-upload">Subir fotografía</button></div>
 <div class="wide"><button class="btn" type="submit">Publicar clasificado ahora</button></div></form></div>
 <div id="classified-admin-list" class="admin-panel"><h2>Clasificados publicados y pendientes</h2></div>`);
 const list=items.map(x=>`<div class="thread"><b>${escaped(x.title)}</b> ${statusBadge(x.status)}<p>${escaped(x.description)}</p><small>${escaped(x.location)} · ${escaped(x.phone)}</small><div class="action-row"><button data-id="${x.id}" data-status="approved" class="btn small outline class-state">Aprobar</button><button data-id="${x.id}" data-status="rejected" class="btn small outline class-state">Rechazar</button><button data-id="${x.id}" data-feature="${!x.featured}" class="btn small outline class-feature">${x.featured?'Quitar destacado':'Destacar'}</button></div></div>`).join('');
 $('#classified-admin-list').insertAdjacentHTML('beforeend',list||'<p>No hay avisos.</p>');
 $('#classified-photo-upload').onclick=async()=>{try{const f=$('#classified-photo').files?.[0];if(!f)throw Error('Elegí una fotografía.');const r=await api('mediaUpload',await encodeImage(f));$('#staff-classified [name=image]').value=r.url;status('Fotografía cargada.');}catch(e){status(e.message,true);}};
 $('#staff-classified').onsubmit=async e=>{e.preventDefault();try{await api('classifiedCreate',formObject(e.currentTarget));await classifieds();status('Clasificado publicado sin revisión.');}catch(err){status(err.message,true);}};
 $$('.class-state').forEach(b=>b.onclick=async()=>{try{await api('classifiedSave',{id:b.dataset.id,status:b.dataset.status});await classifieds();}catch(e){status(e.message,true);}});
 $$('.class-feature').forEach(b=>b.onclick=async()=>{try{await api('classifiedSave',{id:b.dataset.id,featured:b.dataset.feature==='true'});await classifieds();}catch(e){status(e.message,true);}});
}
async function polls(){const items=await api('pollsList');html(`<div class="admin-panel"><h2>Encuestas de la comunidad</h2><button class="btn" id="new-poll">+ Crear encuesta</button><div id="poll-editor"></div>${items.map(x=>`<div class="thread"><b>${escaped(x.question)}</b> ${statusBadge(x.status)}<div class="action-row"><button data-edit="${x.id}" class="btn outline small poll-edit">Editar</button><button data-del="${x.id}" class="btn outline small poll-del">Eliminar</button></div></div>`).join('')}</div>`);$('#new-poll').onclick=()=>pollForm({status:'active'});$$('.poll-edit').forEach(b=>b.onclick=()=>pollForm(items.find(x=>x.id===b.dataset.edit)));$$('.poll-del').forEach(b=>b.onclick=async()=>{if(confirm('¿Eliminar encuesta?')){try{await api('pollDelete',{id:b.dataset.del});await polls();}catch(e){status(e.message,true);}}});}
function pollForm(x){const opts=Array.isArray(x.options)?x.options:(()=>{try{return JSON.parse(x.options||'[]');}catch{return [];}})();$('#poll-editor').innerHTML=`<form id="poll-form" class="form-grid">${field('Pregunta','question',x.question,'text','required')} ${select('Estado','status',['active','closed'],x.status)}<div class="wide">${textarea('Opciones: una por línea','options',opts.join('\n'),5)}</div>${buttons()}</form>`;formInit('#poll-form',async f=>{const d=formObject(f);d.options=d.options.split('\n');await api('pollSave',{item:{...x,...d}});await polls();});cancel(()=>$('#poll-editor').innerHTML='');}
async function settings(){const rows=await api('settingsList'),d=Object.fromEntries(rows.map(x=>[x.key,x.value]));const labels=[['siteName','Nombre del periódico'],['tagline','Lema'],['heroTitle','Titular general portada'],['primaryColor','Color primario hexadecimal (ej. #18365f)'],['siteUrl','Dirección del portal Cloudflare Pages o dominio https://'],['contactEmail','Correo de contacto'],['about','Presentación editorial'],['seoDescription','Descripción buscadores'],['breakingText','Cinta de último momento (dejar vacía para ocultar)'],['facebookUrl','Facebook (URL pública)'],['instagramUrl','Instagram (URL pública)'],['youtubeUrl','YouTube (URL pública)']];html(`<form id="settings-form" class="admin-panel form-grid"><h2 class="wide">Configuración del portal</h2>${labels.map(([k,l])=>field(l,k,d[k])).join('')}${buttons('Guardar ajustes')}</form>`);formInit('#settings-form',async f=>{await api('settingsSave',{item:formObject(f)});status('Ajustes guardados y sincronización solicitada.');});cancel(()=>show('dashboard'));}
async function users(){const items=await api('usersList');html(`<div class="admin-panel"><h2>Matriculación de periodistas y administradores</h2><button class="btn" id="new-user">+ Matricular usuario</button><div id="user-editor"></div><div class="scroll-x"><table class="data-table"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Acción</th></tr></thead><tbody>${items.map(x=>`<tr>${td(x.name)}${td(x.email)}${td(x.role)}${td(x.status)}<td><button class="btn small outline edit-user" data-id="${x.id}">Editar</button></td></tr>`).join('')}</tbody></table></div></div>`);$('#new-user').onclick=()=>userForm({role:'journalist',status:'active'});$$('.edit-user').forEach(b=>b.onclick=()=>userForm(items.find(x=>x.id===b.dataset.id)));}
function userForm(x){$('#user-editor').innerHTML=`<form class="form-grid" id="user-form">${field('Nombre','name',x.name,'text','required')}${field('Correo','email',x.email,'email','required')}${select('Rol','role',[['admin1','Superwebmaster'],['admin2','Webmaster'],['journalist','Periodista'],['reader','Lector']],x.role)}${select('Estado','status',['active','suspended'],x.status)}${field(x.id?'Nueva contraseña (vacío = conservar)':'Contraseña inicial (mínimo 10 caracteres)','password','','password',x.id?'':'required minlength="10"')}${buttons('Guardar usuario')}</form>`;formInit('#user-form',async f=>{await api('userSave',{item:{...x,...formObject(f)}});await users();});cancel(()=>$('#user-editor').innerHTML='');}
async function audit(){const list=await api('auditList');html(`<div class="admin-panel"><h2>Registro de acciones</h2><div class="scroll-x"><table class="data-table"><thead><tr><th>Fecha</th><th>Usuario ID</th><th>Acción</th><th>Tipo</th><th>ID</th></tr></thead><tbody>${list.map(x=>`<tr>${td(humanDate(x.at))}${td(x.actorId)}${td(x.action)}${td(x.entityType)}${td(x.entityId)}</tr>`).join('')}</tbody></table></div></div>`);}
if(staff){bindMenu();await show(menus.some(x=>x[0]===initialPage)?initialPage:'dashboard');}
