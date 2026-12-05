/**
 * NUEVO CHACO — SERVIDOR EDITORIAL / APPS SCRIPT
 * Google Sheets + automatizaciones RSS + publicación GitHub/Netlify.
 * Ejecutar instalarNuevoChaco() una sola vez después de configurar Script Properties.
 * Zona horaria recomendada del proyecto: America/Argentina/Buenos_Aires.
 */
const NC = {
  sheets: {
    Users:['id','email','name','role','hash','salt','status','createdAt','sessionVer'],
    Articles:['id','slug','title','subtitle','body','image','imageAlt','category','authorId','authorName','status','featured','sourceName','sourceUrl','showSource','origin','importedAt','publishedAt','expiresAt','permanent','createdAt','updatedAt','updatedBy','version','seoDescription','videoUrl','columnistId'],
    Columnists:['id','name','bio','image','createdAt','updatedAt','profession','instagram','facebook','youtube','website','works'],
    Versions:['id','articleId','version','editorId','snapshot','at'],
    Feeds:['id','name','url','enabled','limitPerDay','lastRun','lastError','lastCount'],
    Categories:['id','name','slug','enabled','sort'],
    Banners:['id','placement','title','image','url','enabled','startAt','endAt','cta'],
    Community:['id','title','body','userId','userName','status','createdAt','modBy','image'],
    Comments:['id','articleId','userId','userName','body','status','createdAt','modBy'],
    Classifieds:['id','title','description','category','location','price','phone','image','userId','userName','status','createdAt','expiresAt','featured'],
    Polls:['id','question','options','status','createdAt'],
    Votes:['id','pollId','userId','optionIndex','createdAt'],
    Messages:['id','fromId','toId','body','createdAt','readAt'],
    Blocks:['id','fromId','toId','createdAt'],
    Reports:['id','userId','targetType','targetId','reason','status','createdAt','handledBy'],
    Settings:['key','value'],
    Audit:['id','actorId','action','entityType','entityId','details','at']
  },
  categories:['Actualidad','Policiales','Política','Economía','Sociedad','Locales','Interior','Educación','Salud','Deportes','Cultura','Opinión','Entretenimiento','Tecnología'],
  feeds:[
    ['clarin','Clarín','https://www.clarin.com/rss/lo-ultimo/'],
    ['lanacion','La Nación','https://www.lanacion.com.ar/arc/outboundfeeds/rss/?outputType=xml'],
    ['infobae','Infobae','https://www.infobae.com/arc/outboundfeeds/rss/'],
    ['perfil','Perfil','https://generador-rss.profesorozunamartin.workers.dev/rss/pf.xml'],
    ['pagina12','Página/12','https://www.pagina12.com.ar/arc/outboundfeeds/rss/portada'],
    ['norte','Diario NORTE','https://www.diarionorte.com/rss']
  ],
  staff:['admin1','admin2','journalist'],
  admins:['admin1','admin2']
};
const SP = () => PropertiesService.getScriptProperties();
const prop = key => SP().getProperty(key) || '';
const iso = () => new Date().toISOString();
const uid = () => Utilities.getUuid().replace(/-/g,'');
const fail = message => { throw new Error(message); };
const clip = (v,n=4000) => String(v == null ? '' : v).trim().slice(0,n);
const bool = v => v===true || v==='true' || v===1 || v==='1';
const encoded = obj => JSON.stringify(obj);
const lower = s => String(s||'').trim().toLowerCase();
const slug = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,85);
let _book=null; const _rowCache={};
const ss = () => _book||(_book=SpreadsheetApp.openById(prop('NC_SPREADSHEET_ID')));
const sheet = name => { const sh = ss().getSheetByName(name); if(!sh) fail('No existe la hoja '+name); return sh; };
function rows(name) {
  if(_rowCache[name]&&['Settings','Users','Categories'].includes(name))return _rowCache[name].map(x=>({...x}));
  const sh=sheet(name),v=sh.getDataRange().getValues(),heads=v[0].map(String);
  const data=v.slice(1).map((r,i)=>{const o={__row:i+2};heads.forEach((h,j)=>o[h]=r[j] instanceof Date?r[j].toISOString():r[j]);return o;}).filter(x=>String(x[heads[0]]||'').trim());
  if(['Settings','Users','Categories'].includes(name))_rowCache[name]=data;return data.map(x=>({...x}));
}
function put(name,item,key='id') {
  const sh=sheet(name),heads=NC.sheets[name],match=rows(name).find(x=>String(x[key])===String(item[key]));
  const data=heads.map(h=>item[h]===undefined?'':item[h]);
  if(match)sh.getRange(match.__row,1,1,heads.length).setValues([data]);else sh.appendRow(data);
  delete _rowCache[name];return item;
}
function remove(name,id) {
  const r=rows(name).find(x=>String(x.id)===String(id));if(!r)return false;
  sheet(name).deleteRow(r.__row);delete _rowCache[name];return true;
}
function setting(key,fallback='') {const r=rows('Settings').find(x=>x.key===key);return r ? String(r.value):fallback;}
function setSetting(key,value){put('Settings',{key,value:clip(value,20000)},'key');}
function logAudit(u,action,type,id,details='') {put('Audit',{id:uid(),actorId:u?.id||'SYSTEM',action,entityType:type,entityId:id,details:clip(details,1000),at:iso()});}
function randomSecret(){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,Utilities.getUuid()+iso()+Math.random()));}
function hashPassword(password,salt){
  let x=salt+':'+password+':'+prop('NC_PEPPER');
  for(let i=0;i<2400;i++)x=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x));
  return x;
}
function base64url(s){return Utilities.base64EncodeWebSafe(s,Utilities.Charset.UTF_8).replace(/=+$/,'');}
function sign(raw){return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(raw,prop('NC_TOKEN_SECRET'))).replace(/=+$/,'');}
function issueToken(u){const payload=base64url(encoded({id:u.id,ver:Number(u.sessionVer||1),exp:Date.now()+12*3600000}));return payload+'.'+sign(payload);}
function currentUser(token){
  if(!token||typeof token!=='string')return null;
  try{
    const chunks=token.split('.');if(chunks.length!==2||sign(chunks[0])!==chunks[1])return null;
    const p=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(chunks[0])).getDataAsString());
    if(p.exp<Date.now())return null;
    const u=rows('Users').find(x=>x.id===p.id&&x.status==='active');
    return u&&Number(u.sessionVer||1)===Number(p.ver)?u:null;
  }catch(e){return null;}
}
function safeUser(u){return {id:u.id,name:u.name,email:u.email,role:u.role,status:u.status};}
function requireUser(u){if(!u)fail('Iniciá sesión para continuar.');return u;}
function requireStaff(u){requireUser(u);if(!NC.staff.includes(u.role))fail('Acceso restringido al equipo editorial.');return u;}
function requireAdmin(u){requireUser(u);if(!NC.admins.includes(u.role))fail('Se requiere un administrador.');return u;}
function requireSuper(u){requireUser(u);if(u.role!=='admin1')fail('Solo el superwebmaster puede realizar esta acción.');return u;}
function lockRun(fn){const lock=LockService.getScriptLock();lock.waitLock(18000);try{return fn();}finally{lock.releaseLock();}}
function rate(key,limit,seconds){const cache=CacheService.getScriptCache(),id='rate_'+Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,key)).slice(0,44);const n=Number(cache.get(id)||0)+1;if(n>limit)fail('Demasiados intentos. Probá más tarde.');cache.put(id,String(n),seconds);}
function doGet(e){return output({ok:true,service:'NUEVO CHACO',message:'API disponible; usar POST para acciones.'});}
function output(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);}
function doPost(e){
  try{
    const p=JSON.parse(e?.postData?.contents||'{}');
    if(!p.action)fail('Acción no indicada.');
    const u=currentUser(p.token);
    const result=route(p,u);
    return output({ok:true,data:result});
  }catch(ex){return output({ok:false,error:String(ex.message||ex).slice(0,250)});}
}
function route(p,u){
  const a=p.action;
  if(a==='publicRadio'||a==='publicRadioBlock'||(typeof a==='string'&&a.startsWith('radio')))return ncRadioDispatch(p,u);
  if(a==='ping')return {online:true,at:iso()};
  if(a==='publicIndex')return publicNewsIndex();
  if(a==='columnistsList'){requireStaff(u);return columnistsRows().map(publicColumnist);}
  if(a==='columnistSave'||a==='columnistDelete'){requireStaff(u);const result=lockRun(()=>columnistAction(p,u));return {...result,publication:requestDeploy()};}
  if(a==='publicBanners')return publicBanners();
  if(a==='publicArticle')return publicNewsArticle(p);
  if(a==='exportSnapshot'){
    if(!prop('NC_EXPORT_KEY')||p.exportKey!==prop('NC_EXPORT_KEY'))fail('Exportación no autorizada.');
    return exportSnapshot();
  }
  if(a==='signup')return lockRun(()=>signup(p));
  if(a==='login')return login(p);
  if(a==='me')return safeUser(requireUser(u));
  if(a==='publicCommunity')return rows('Community').filter(x=>x.status==='approved'&&withinCommunityWindow(x.createdAt)).slice(-150).reverse().map(publicPost);
  if(a==='publicComments')return rows('Comments').filter(x=>x.status==='approved'&&x.articleId===clip(p.articleId,100)).slice(-120).map(x=>({id:x.id,userName:x.userName,body:x.body,createdAt:x.createdAt}));
  if(a==='publicClassifieds')return rows('Classifieds').filter(x=>x.status==='approved'&&new Date(x.expiresAt)>new Date()).slice(-200).reverse().map(publicClassified);
  if(a==='publicPolls')return publicPolls(u);
  if(a==='publicDirectory')return rows('Users').filter(x=>x.status==='active').map(x=>({id:x.id,name:x.name,role:x.role})).slice(0,500);
  if(a==='communityCreate')return lockRun(()=>communityCreate(p,requireUser(u)));
  if(a==='communityImageUpload')fail('La comunidad admite únicamente publicaciones de texto.');
  if(a==='classifiedImageUpload')return classifiedImageUpload(p,requireUser(u));
  if(a==='feedPublishSelected'){requireStaff(u);return lockRun(()=>{const result=feedPublishSelected(p,u);if(result.added)requestDeploy();return result;});}
  if(a==='commentCreate')return lockRun(()=>commentCreate(p,requireUser(u)));
  if(a==='classifiedCreate')return lockRun(()=>classifiedCreate(p,requireUser(u)));
  if(a==='pollVote')return lockRun(()=>pollVote(p,requireUser(u)));
  if(a==='inbox')return inbox(requireUser(u));
  if(a==='messageSend')return lockRun(()=>messageSend(p,requireUser(u)));
  if(a==='blockUser')return lockRun(()=>blockUser(p,requireUser(u)));
  if(a==='reportCreate')return lockRun(()=>reportCreate(p,requireUser(u)));
  if(a==='articlesList'){requireStaff(u);return rows('Articles').slice(-1200).reverse().map(({body,...x})=>({...x,bodyPreview:String(body||'').slice(0,180)}));}
  if(a==='articleGet'){requireStaff(u);const x=rows('Articles').find(x=>x.id===p.id);if(!x)fail('Noticia inexistente.');return x;}
  if(a==='dashboard')return dashboard(requireStaff(u));
  if(a==='publicationRetry'){requireStaff(u);return requestDeploy();}
  if(a==='publicationStatus'){requireStaff(u);return publicationStatus();}
  if(a==='feedList'){requireStaff(u);return rows('Feeds').map(x=>({...x}));}
  if(a==='categoriesList'){requireStaff(u);return rows('Categories');}
  if(a==='bannersList'){requireStaff(u);return rows('Banners');}
  if(a==='pollsList'){requireStaff(u);return rows('Polls');}
  if(a==='settingsList'){requireAdmin(u);return rows('Settings');}
  if(a==='usersList'){requireSuper(u);return rows('Users').map(safeUser);}
  if(a==='moderationList'){requireAdmin(u);return {community:rows('Community').filter(x=>withinCommunityWindow(x.createdAt)).slice(-250).reverse(),comments:rows('Comments').slice(-250).reverse(),classifieds:rows('Classifieds').slice(-250).reverse(),reports:rows('Reports').slice(-200).reverse()};}
  if(a==='versionsList'){requireStaff(u);return rows('Versions').filter(x=>x.articleId===p.id).slice(-30).reverse();}
  if(a==='auditList'){requireSuper(u);return rows('Audit').slice(-300).reverse();}
  if(a==='mediaUpload')return mediaUpload(p,requireStaff(u));
  if(a==='feedTest'){requireStaff(u);return feedTest(p);}
  if(a==='feedsImport') {requireStaff(u);return lockRun(()=>{const r=importFeeds();requestDeploy();return r;});}
  // Limpieza manual de archivadas: exclusiva de ADMIN1; nunca automática.
  if(a==='archivedPurgePreview')return archivedPurgePreview(requireSuper(u));
  if(a==='archivedPurgeExecute'){
    requireSuper(u);
    const result=lockRun(()=>archivedPurgeExecute(p,u));
    return {...result,publication:result.deleted?requestDeploy():{queued:false,reason:'No había noticias archivadas'}};
  }
  const editActions=['articleSave','articleDelete','articleDeletePermanent','articleRestore','bannerSave','bannerDelete','categorySave','feedSave','feedDelete','pollSave','pollDelete','settingsSave','userSave','moderate','classifiedSave','articlePublish'];
  if(editActions.includes(a)){
    const result=lockRun(()=>editorAction(p,requireStaff(u)));
    const staticActions=['articleSave','articleDelete','articleDeletePermanent','articleRestore','articlePublish','bannerSave','bannerDelete','categorySave','settingsSave','pollSave','pollDelete'];
    if(staticActions.includes(a)){const publication=requestDeploy();if(a==='articleSave'||a==='articlePublish')return {...result,publication};}
    return result;
  }
  fail('Acción desconocida.');
}
function signup(p){
  rate('signup_'+lower(p.email),5,3600);
  if(p.website)fail('Registro inválido.');
  const email=lower(p.email),name=clip(p.name,100),pass=String(p.password||'');
  if(!/^\S+@\S+\.\S+$/.test(email)||name.length<2||pass.length<10||pass.length>100)fail('Datos inválidos; la contraseña debe tener entre 10 y 100 caracteres.');
  if(rows('Users').some(x=>lower(x.email)===email))fail('Ese correo ya está registrado.');
  const salt=randomSecret(),u={id:uid(),email,name,role:'reader',hash:hashPassword(pass,salt),salt,status:'active',createdAt:iso(),sessionVer:1};
  put('Users',u);logAudit(u,'signup','user',u.id);return {token:issueToken(u),user:safeUser(u)};
}
function login(p){
  const email=lower(p.email),password=String(p.password||'');
  rate('login_'+email,10,900);
  const u=rows('Users').find(x=>lower(x.email)===email&&x.status==='active');
  if(!u||hashPassword(password,String(u.salt))!==u.hash)fail('Correo o contraseña incorrectos.');
  return {token:issueToken(u),user:safeUser(u)};
}
function dashboard(u){const rs=name=>rows(name);return {articles:rs('Articles').length,published:rs('Articles').filter(x=>x.status==='published').length,imported:rs('Articles').filter(x=>x.origin==='rss').length,users:rs('Users').length,pendingCommunity:rs('Community').filter(x=>x.status==='pending'&&withinCommunityWindow(x.createdAt)).length,pendingClassifieds:rs('Classifieds').filter(x=>x.status==='pending').length,feeds:rs('Feeds'),lastDeploy:prop('NC_LAST_DISPATCH'),role:u.role};}
function checkUrl(s){const v=clip(s,1000);return /^https:\/\//i.test(v)?v:'';}
function stripText(s){return clip(String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' '),20000);}
/** Mantiene párrafos cuando el RSS entrega contenido HTML. */
function rssText(s){return clip(String(s||'').replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<\/p\s*>/gi,'\n\n').replace(/<br\s*\/?>/gi,'\n').replace(/<\/h[1-6]\s*>/gi,'\n\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'\"').replace(/&#39;/g,"'").replace(/[ \t]+/g,' ').replace(/\n\s*\n\s*\n+/g,'\n\n').trim(),20000);}
function columnistsRows(){return ss().getSheetByName('Columnists')?rows('Columnists'):[];}
function publicColumnist(x){return {id:String(x.id),name:String(x.name||''),bio:String(x.bio||''),image:checkUrl(x.image),profession:String(x.profession||''),instagram:checkUrl(x.instagram),facebook:checkUrl(x.facebook),youtube:checkUrl(x.youtube),website:checkUrl(x.website),works:String(x.works||'[]')};}
function columnistsDirectory(articles){
  const published=articles.filter(x=>x.columnistId&&visibleArticle(x,Date.now())).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
  const byId=Object.create(null);published.forEach(x=>{(byId[x.columnistId]||(byId[x.columnistId]=[])).push({id:x.id,slug:x.slug,title:x.title,publishedAt:x.publishedAt,updatedAt:x.updatedAt});});
  return columnistsRows().map(x=>({...publicColumnist(x),columns:byId[x.id]||[]})).sort((a,b)=>a.name.localeCompare(b.name,'es'));
}
function columnistAction(p,u){
  if(!ss().getSheetByName('Columnists'))fail('Ejecutá migrarNuevoChaco antes de administrar columnistas.');
  const d=p.item||{},id=clip(d.id||p.id,100),old=id?columnistsRows().find(x=>x.id===id):null;
  if(id&&!old)fail('Columnista inexistente.');
  if(p.action==='columnistDelete'){
    requireAdmin(u);if(!old)fail('Columnista inexistente.');
    if(rows('Articles').some(x=>x.columnistId===id))fail('El perfil tiene columnas vinculadas. Eliminá definitivamente sus publicaciones antes de borrar el perfil.');
    remove('Columnists',id);logAudit(u,'columnist_delete','columnist',id);return {id};
  }
  const name=clip(d.name,100),bio=clip(d.bio,1800),image=checkUrl(d.image);
  if(name.length<3||name.startsWith('=')||!bio||bio.startsWith('=')||!image)fail('Ingresá nombre, biografía y una fotografía HTTPS válidos.');
  let works=[];try{works=JSON.parse(d.works??old?.works??'[]');}catch{fail('Obras inválidas.');}if(!Array.isArray(works)||works.length>50)fail('Hasta 50 obras por perfil.');
  works=works.map(w=>({title:clip(w.title,200),description:clip(w.description,1000),image:checkUrl(w.image),url:checkUrl(w.url)})).filter(w=>w.title);
  const x={id:old?.id||uid(),name,bio,image,createdAt:old?.createdAt||iso(),updatedAt:iso(),profession:clip(d.profession??old?.profession,150),instagram:checkUrl(d.instagram??old?.instagram),facebook:checkUrl(d.facebook??old?.facebook),youtube:checkUrl(d.youtube??old?.youtube),website:checkUrl(d.website??old?.website),works:JSON.stringify(works)};if(x.works.length>45000)fail('Reducí la extensión de las obras.');
  put('Columnists',x);logAudit(u,'columnist_save','columnist',x.id);return {id:x.id};
}
function articleSave(p,u){
  const now=iso(),d=p.item||{},old=d.id?rows('Articles').find(x=>x.id===d.id):null;
  const columnistId=clip(d.columnistId||old?.columnistId,100);
  const columnist=columnistId?columnistsRows().find(x=>x.id===columnistId):null;
  if(columnistId&&!columnist)fail('Seleccioná un columnista registrado.');
  if(!sheet('Articles').getRange(1,1,1,sheet('Articles').getLastColumn()).getValues()[0].includes('columnistId'))fail('Ejecutá migrarNuevoChaco antes de publicar columnas.');
  const title=clip(d.title,220),body=clip(d.body,40000),status=['draft','published','archived'].includes(d.status)?d.status:'draft';
  if(title.length<5)fail('El título debe contener al menos cinco caracteres.');
  const id=old?.id||uid(),ver=Number(old?.version||0)+1;
  const x={
    id,slug:old?.slug||(slug(title)||'nota')+'-'+id.slice(0,8),title,
    subtitle:clip(d.subtitle,700),body,image:checkUrl(d.image),imageAlt:clip(d.imageAlt,150),
    category:columnist?'Opinión':clip(d.category||'Sociedad',90),authorId:old?.authorId||u.id,authorName:columnist?columnist.name:clip(d.authorName||old?.authorName||u.name,100),columnistId,
    status,featured:bool(d.featured),sourceName:clip(d.sourceName||old?.sourceName,180),sourceUrl:checkUrl(d.sourceUrl||old?.sourceUrl),
    showSource:d.showSource===undefined?(old?.showSource===undefined?true:bool(old.showSource)):bool(d.showSource),
    origin:old?.origin||'original',importedAt:old?.importedAt||'',
    publishedAt:status==='published'?(old?.publishedAt||now):(old?.publishedAt||''),
    expiresAt:(columnist||bool(d.permanent))?'':(old?.expiresAt||(old?.origin==='rss'?new Date(Date.parse(old.importedAt||now)+72*3600000).toISOString():'')),permanent:!!columnist||bool(d.permanent),
    createdAt:old?.createdAt||now,updatedAt:now,updatedBy:u.id,version:ver,
    seoDescription:clip(d.seoDescription||d.subtitle||'',300),videoUrl:checkUrl(d.videoUrl)
  };
  if(old)put('Versions',{id:uid(),articleId:id,version:Number(old.version||1),editorId:u.id,snapshot:encoded({...old,__row:undefined}),at:now});
  put('Articles',x);logAudit(u,'article_save','article',id,'version='+ver+' status='+status);return {id,slug:x.slug,version:ver};
}
function articleRestore(p,u){
  const v=rows('Versions').find(x=>x.id===p.versionId);if(!v)fail('Versión inexistente.');
  const old=JSON.parse(v.snapshot),current=rows('Articles').find(x=>x.id===v.articleId);
  if(!current)fail('Noticia inexistente.');
  return articleSave({item:{...old,id:current.id}},u);
}
function editorAction(p,u){
  const a=p.action, d=p.item||{};
  if(a==='articleSave'||a==='articlePublish')return articleSave({...p,item:{...d,status:a==='articlePublish'?'published':d.status}},u);
  if(a==='articleRestore')return articleRestore(p,u);
  if(a==='articleDelete'){
    const x=rows('Articles').find(r=>r.id===p.id);if(!x)fail('Noticia inexistente.');
    x.status='archived';x.updatedAt=iso();x.updatedBy=u.id;put('Articles',x);logAudit(u,'article_archive','article',p.id);return true;
  }
  if(a==='articleDeletePermanent'){
    requireSuper(u);
    const id=clip(p.id,100);
    if(!id)fail('Falta el identificador de la noticia.');
    const article=rows('Articles').find(x=>String(x.id)===id);
    if(!article)fail('La noticia ya no existe.');
    if(article.status!=='archived')fail('Archivá la noticia antes de eliminarla definitivamente.');
    // Borrar registros relacionados sin alterar el RSS ni otras noticias.
    for(const name of ['Versions','Comments']){
      rows(name).filter(x=>String(x.articleId)===id).sort((a,b)=>b.__row-a.__row)
        .forEach(x=>sheet(name).deleteRow(x.__row));
    }
    sheet('Articles').deleteRow(article.__row);
    logAudit(u,'article_delete_permanent','article',id);
    return {deleted:true,id};
  }
  if(['bannerSave','bannerDelete','categorySave','feedSave','feedDelete','pollSave','pollDelete','settingsSave','userSave','moderate','classifiedSave'].includes(a))requireAdmin(u);
  if(a==='bannerSave'){
    const x={id:d.id||uid(),placement:clip(d.placement,60),title:clip(d.title,180),image:checkUrl(d.image),url:checkUrl(d.url),enabled:bool(d.enabled),startAt:clip(d.startAt,40),endAt:clip(d.endAt,40),cta:clip(d.cta,80)};
    if(!['cabecera','lateral','entre-noticias'].includes(x.placement))fail('Ubicación de banner inválida.');
    if(!x.image)fail('El banner necesita una imagen HTTPS válida.');
    put('Banners',x);
    // Solo un banner por espacio: se deshabilitan anteriores, no se borran.
    if(x.enabled)rows('Banners').filter(b=>b.id!==x.id && b.placement===x.placement && bool(b.enabled))
      .forEach(b=>{b.enabled=false;put('Banners',b);});
    logAudit(u,'banner_save','banner',x.id);return x;
  }
  if(a==='bannerDelete')return remove('Banners',p.id);
  if(a==='categorySave'){
    const x={id:d.id||uid(),name:clip(d.name,90),slug:slug(d.name),enabled:bool(d.enabled),sort:Number(d.sort||100)};
    if(!x.name)fail('La categoría necesita un nombre.');put('Categories',x);return x;
  }
  if(a==='feedSave'){
    const x={id:d.id||uid(),name:clip(d.name,90),url:checkUrl(d.url),enabled:bool(d.enabled),limitPerDay:Math.min(20,Math.max(0,Number(d.limitPerDay||2))),lastRun:clip(d.lastRun||'',50),lastError:clip(d.lastError||'',300),lastCount:Number(d.lastCount||0)};
    if(!x.name||!x.url)fail('Ingresá nombre y URL HTTPS del RSS.');put('Feeds',x);return x;
  }
  if(a==='feedDelete')return remove('Feeds',p.id);
  if(a==='pollSave'){
    const opts=(Array.isArray(d.options)?d.options:String(d.options||'').split('\n')).map(x=>clip(x,100)).filter(Boolean);
    if(clip(d.question,250).length<5||opts.length<2||opts.length>10)fail('Ingresá pregunta y entre 2 y 10 opciones.');
    const x={id:d.id||uid(),question:clip(d.question,250),options:encoded(opts),status:['active','closed'].includes(d.status)?d.status:'active',createdAt:d.createdAt||iso()};put('Polls',x);return x;
  }
  if(a==='pollDelete')return remove('Polls',p.id);
  if(a==='settingsSave'){
    const allowed=['siteName','tagline','siteUrl','contactEmail','about','heroTitle','footer','primaryColor','breakingText','seoDescription','youtubeUrl','facebookUrl','instagramUrl'];
    Object.keys(d).filter(k=>allowed.includes(k)).forEach(k=>setSetting(k,d[k]));return true;
  }
  if(a==='userSave'){
    requireSuper(u);
    const old=d.id?rows('Users').find(x=>x.id===d.id):null;
    if(old&&old.id===u.id&&d.role&&d.role!=='admin1')fail('No podés quitarte tu propio rol.');
    const email=lower(d.email),role=['admin1','admin2','journalist','reader'].includes(d.role)?d.role:'journalist';
    if(!/^\S+@\S+\.\S+$/.test(email))fail('Correo inválido.');
    if(rows('Users').some(x=>x.email===email&&x.id!==old?.id))fail('Correo registrado.');
    const password=String(d.password||'');
    if(!old&&password.length<10)fail('El nuevo usuario necesita una contraseña de al menos 10 caracteres.');
    if(password&&password.length<10)fail('La contraseña debe tener 10 caracteres o más.');
    const salt=password?randomSecret():old?.salt;
    const x={id:old?.id||uid(),email,name:clip(d.name,100),role,hash:password?hashPassword(password,salt):old?.hash,salt,status:d.status==='suspended'?'suspended':'active',createdAt:old?.createdAt||iso(),sessionVer:Number(old?.sessionVer||1)+1};
    if(!x.name)fail('Nombre requerido.');put('Users',x);logAudit(u,'user_save','user',x.id,role);return safeUser(x);
  }
  if(a==='moderate'){
    const map={community:'Community',comment:'Comments',classified:'Classifieds',report:'Reports'};
    const type=clip(p.type,30),target=map[type];if(!target)fail('Módulo inválido.');
    const x=rows(target).find(r=>r.id===p.id);if(!x)fail('Elemento inexistente.');
    if(type==='community'&&!withinCommunityWindow(x.createdAt))fail('Esta publicación venció a las 24 horas.');
    if(!['approved','rejected','pending','resolved'].includes(p.status))fail('Estado inválido.');
    x.status=p.status;if('modBy'in x)x.modBy=u.id;if('handledBy'in x)x.handledBy=u.id;put(target,x);
    logAudit(u,'moderate',type,x.id,p.status);return true;
  }
  if(a==='classifiedSave'){
    const x=rows('Classifieds').find(r=>r.id===p.id);if(!x)fail('Clasificado inexistente.');
    if(p.status)x.status=['approved','rejected','pending'].includes(p.status)?p.status:x.status;
    if(p.featured!==undefined)x.featured=bool(p.featured);if(p.expiresAt)x.expiresAt=clip(p.expiresAt,40);
    put('Classifieds',x);return x;
  }
  fail('Acción no autorizada.');
}
function publicPost(x){return {id:x.id,title:x.title,body:x.body,userId:x.userId,userName:x.userName,createdAt:x.createdAt};}
function publicClassified(x){return {id:x.id,title:x.title,description:x.description,category:x.category,location:x.location,price:x.price,phone:x.phone,image:x.image,userName:x.userName,createdAt:x.createdAt,expiresAt:x.expiresAt,featured:x.featured};}
function communityCreate(p,u){
  rate('community_'+u.id,12,3600);
  const x={id:uid(),title:clip(p.title,160),body:clip(p.body,3500),userId:u.id,userName:u.name,status:NC.admins.includes(u.role)?'approved':'pending',createdAt:iso(),modBy:'',image:''};
  if(x.title.length<5||x.body.length<10)fail('Completá el título y el texto.');put('Community',x);return {pending:x.status==='pending',published:x.status==='approved'};
}
function commentCreate(p,u){
  rate('comment_'+u.id,30,3600);
  const article=rows('Articles').find(x=>x.id===p.articleId&&x.status==='published');
  if(!article)fail('La noticia no admite comentarios.');
  const x={id:uid(),articleId:article.id,userId:u.id,userName:u.name,body:clip(p.body,1800),status:'pending',createdAt:iso(),modBy:''};
  if(x.body.length<3)fail('Comentario demasiado corto.');put('Comments',x);return {pending:true};
}
function classifiedCreate(p,u){
  rate('classified_'+u.id,5,86400);
  const photo=checkUrl(p.image);
  const base=setting('siteUrl').replace(/\/+$/,'');
  // Los lectores no pueden adjuntar URLs externas: deben subir la foto desde el formulario.
  if(photo&&!NC.admins.includes(u.role)&&(!base||!photo.startsWith(base+'/images/')))fail('La fotografía debe cargarse desde el formulario del clasificado.');
  const x={id:uid(),title:clip(p.title,150),description:clip(p.description,1800),category:clip(p.category,80),location:clip(p.location,110),price:clip(p.price,70),phone:clip(p.phone,70),image:photo,userId:u.id,userName:u.name,status:NC.admins.includes(u.role)?'approved':'pending',createdAt:iso(),expiresAt:new Date(Date.now()+30*86400000).toISOString(),featured:false};
  if(x.title.length<5||x.description.length<10)fail('Completá título y descripción.');put('Classifieds',x);return {pending:x.status==='pending',published:x.status==='approved'};
}
function publicPolls(u){
  const votes=rows('Votes');return rows('Polls').filter(x=>x.status==='active').slice(-10).reverse().map(x=>{
    const options=JSON.parse(x.options||'[]'),counts=options.map((_,i)=>votes.filter(v=>v.pollId===x.id&&Number(v.optionIndex)===i).length);
    return {id:x.id,question:x.question,options,counts,hasVoted:!!u&&votes.some(v=>v.pollId===x.id&&v.userId===u.id)};
  });
}
function pollVote(p,u){const poll=rows('Polls').find(x=>x.id===p.id&&x.status==='active');if(!poll)fail('Encuesta cerrada.');
  if(rows('Votes').some(x=>x.pollId===poll.id&&x.userId===u.id))fail('Ya votaste en esta encuesta.');
  const opt=Number(p.optionIndex),options=JSON.parse(poll.options||'[]');if(!Number.isInteger(opt)||opt<0||opt>=options.length)fail('Opción inválida.');
  put('Votes',{id:uid(),pollId:poll.id,userId:u.id,optionIndex:opt,createdAt:iso()});return true;
}
function inbox(u){const items=rows('Messages').filter(x=>withinCommunityWindow(x.createdAt)&&(x.toId===u.id||x.fromId===u.id)).slice(-250).reverse(), users=rows('Users');return items.map(x=>({id:x.id,fromId:x.fromId,toId:x.toId,fromName:users.find(y=>y.id===x.fromId)?.name||'Usuario',toName:users.find(y=>y.id===x.toId)?.name||'Usuario',body:x.body,createdAt:x.createdAt}));}
function messageSend(p,u){rate('message_'+u.id,30,3600);const recipient=rows('Users').find(x=>x.id===p.toId&&x.status==='active');if(!recipient||recipient.id===u.id)fail('Destinatario inválido.');
  const blocks=rows('Blocks');if(blocks.some(x=>(x.fromId===u.id&&x.toId===recipient.id)||(x.fromId===recipient.id&&x.toId===u.id)))fail('No está disponible la mensajería entre estas cuentas.');
  const body=clip(p.body,1600);if(body.length<2)fail('Escribí un mensaje.');put('Messages',{id:uid(),fromId:u.id,toId:recipient.id,body,createdAt:iso(),readAt:''});return true;
}
function blockUser(p,u){const other=rows('Users').find(x=>x.id===p.toId);if(!other||other.id===u.id)fail('Usuario inválido.');
  const existing=rows('Blocks').find(x=>x.fromId===u.id&&x.toId===other.id);
  if(bool(p.block)){if(!existing)put('Blocks',{id:uid(),fromId:u.id,toId:other.id,createdAt:iso()});}else if(existing)remove('Blocks',existing.id);return true;
}
function reportCreate(p,u){rate('report_'+u.id,15,86400);const x={id:uid(),userId:u.id,targetType:clip(p.targetType,40),targetId:clip(p.targetId,100),reason:clip(p.reason,600),status:'pending',createdAt:iso(),handledBy:''};
  if(x.reason.length<5)fail('Indicá el motivo de la denuncia.');put('Reports',x);return true;
}
/** Lectura PÚBLICA, sin cuentas ni claves. Sólo contenido editorial publicado.
 * Complemento de continuidad operativa: la portada puede mostrar noticias aunque GitHub Actions falle.
 * A diferencia de exportSnapshot, nunca devuelve borradores ni datos privados de usuarios.
 */
function visibleArticle(x,now){
  return x.status==='published' && x.slug && x.title &&
    (bool(x.permanent)||!x.expiresAt||Date.parse(x.expiresAt)>now);
}
/** Publicidad pública: consulta ligera, independiente de las noticias y sin datos privados. */
function publicBanners(){
  const now=Date.now();
  const active=rows('Banners').filter(x=>bool(x.enabled) &&
    (!x.startAt||Date.parse(x.startAt)<=now) &&
    (!x.endAt||Date.parse(x.endAt)>=now) &&
    ['cabecera','lateral','entre-noticias'].includes(String(x.placement||'')));
  // Último registro activo con imagen válida: evita que los borradores viejos tapen el banner nuevo.
  const placements=['cabecera','lateral','entre-noticias'];
  return placements.map(placement=>active.filter(x=>x.placement===placement && checkUrl(x.image)).slice(-1)[0])
    .filter(Boolean).map(x=>({placement:x.placement,title:x.title||'Publicidad',image:x.image,url:checkUrl(x.url)}));
}

function publicNewsIndex(){
  const now=Date.now();
  const fields=['id','slug','title','subtitle','image','imageAlt','category','authorName','status','featured','sourceName','sourceUrl','showSource','origin','publishedAt','updatedAt','expiresAt','permanent','columnistId','seoDescription'];
  const allArticles=rows('Articles');
  const articles=allArticles.filter(x=>visibleArticle(x,now))
    .sort((a,b)=>(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0))
    .slice(0,200).map((x,i)=>{
      const entry=Object.fromEntries(fields.map(k=>[k,x[k]??'']));
      // Precarga de textos breves para apertura inmediata desde la portada.
      if(i<12 && String(x.body||'').length<=12000)entry.body=x.body||'';
      return entry;
    });
  const settingsKeys=['siteName','tagline','siteUrl','about','heroTitle','breakingText','primaryColor','youtubeUrl','facebookUrl','instagramUrl'];
  const settings=Object.fromEntries(rows('Settings').filter(x=>settingsKeys.includes(x.key)).map(x=>[x.key,x.value]));
  const categories=rows('Categories').filter(x=>bool(x.enabled)).map(x=>({name:x.name,slug:x.slug,sort:x.sort}));
  const banners=publicBanners();
  return {updatedAt:iso(),articles,settings,categories,banners,columnists:columnistsDirectory(allArticles)};
}
function publicNewsArticle(p){
  const s=clip(p.slug,120);if(!s)fail('Falta el identificador de la noticia.');
  const item=rows('Articles').find(x=>x.slug===s&&visibleArticle(x,Date.now()));
  if(!item)fail('La noticia no está disponible.');
  const fields=['id','slug','title','subtitle','body','image','imageAlt','category','authorName','status','featured','sourceName','sourceUrl','showSource','origin','publishedAt','updatedAt','expiresAt','permanent','columnistId','seoDescription','videoUrl'];
  return Object.fromEntries(fields.map(k=>[k,item[k]??'']));
}

function exportSnapshot(){
  const allArticles=rows('Articles');
  const now=Date.now(),articles=allArticles.filter(x=>x.status==='published'&&(!x.expiresAt||bool(x.permanent)||Date.parse(x.expiresAt)>now)).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)).slice(0,3000);
  const banners=rows('Banners').filter(x=>bool(x.enabled)&&(!x.startAt||Date.parse(x.startAt)<=now)&&(!x.endAt||Date.parse(x.endAt)>=now));
  const categories=rows('Categories').filter(x=>bool(x.enabled)).sort((a,b)=>Number(a.sort)-Number(b.sort));
  const settings=Object.fromEntries(rows('Settings').map(x=>[x.key,x.value]));
  const publicFields=['id','slug','title','subtitle','body','image','imageAlt','category','authorName','status','featured','sourceName','sourceUrl','showSource','origin','publishedAt','updatedAt','expiresAt','permanent','columnistId','seoDescription','videoUrl'];
  return {updatedAt:iso(),settings,columnists:columnistsDirectory(allArticles),categories:categories.map(({__row,...c})=>c),banners:banners.map(({__row,...b})=>b),articles:articles.map(x=>Object.fromEntries(publicFields.map(k=>[k,x[k]??''])))};
}
/** Una sola foto por clasificado. La publicación sigue pendiente hasta revisión de ADMIN1/ADMIN2.
 * Solo permite cargar a usuarios registrados y limita la tasa de subida. */
function classifiedImageUpload(p,u){
  requireUser(u);rate('classified_image_'+u.id,4,3600);
  if(String(p.base64||'').length>1350000)fail('La imagen del clasificado debe pesar menos de 1 MB.');
  if(!['image/jpeg','image/png','image/webp'].includes(clip(p.mime,50)))fail('Solo fotografías JPG, PNG o WebP.');
  return mediaUpload(p,u);
}
function mediaUpload(p,u){
  if(!prop('NC_GITHUB_TOKEN')||!prop('NC_GITHUB_OWNER')||!prop('NC_GITHUB_REPO'))fail('Configurá las propiedades de GitHub para subir imágenes.');
  const mime=clip(p.mime,40), ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[mime];
  if(!ext||String(p.base64||'').length>3000000)fail('Solo JPG, PNG, WebP o GIF de hasta ~2 MB.');
  const raw=String(p.base64||'').replace(/^data:image\/[^;]+;base64,/,'');if(!/^[A-Za-z0-9+/=]+$/.test(raw))fail('Imagen inválida.');
  if(!setting('siteUrl'))fail('Primero configurá la dirección https de Netlify en Ajustes del portal.');
  const path='public/images/'+new Date().toISOString().slice(0,10)+'-'+uid().slice(0,12)+'.'+ext;
  const url='https://api.github.com/repos/'+encodeURIComponent(prop('NC_GITHUB_OWNER'))+'/'+encodeURIComponent(prop('NC_GITHUB_REPO'))+'/contents/'+path;
  const res=UrlFetchApp.fetch(url,{method:'put',muteHttpExceptions:true,contentType:'application/json',headers:{Authorization:'Bearer '+prop('NC_GITHUB_TOKEN'),Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},payload:JSON.stringify({message:'media: '+path,content:raw,branch:prop('NC_GITHUB_BRANCH')||'main'})});
  if(res.getResponseCode()<200||res.getResponseCode()>=300)fail('GitHub rechazó la imagen ('+res.getResponseCode()+'): '+res.getContentText().slice(0,160));
  logAudit(u,'media_upload','image',path);return {url:(setting('siteUrl')||'').replace(/\/$/,'')+'/'+path.replace(/^public\//,'')};
}
function requestDeploy(){
  const owner=prop('NC_GITHUB_OWNER'),repo=prop('NC_GITHUB_REPO'),token=prop('NC_GITHUB_TOKEN');
  if(!owner||!repo||!token)return {queued:false,reason:'Faltan propiedades GitHub en Apps Script'};
  const url='https://api.github.com/repos/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo)+'/actions/workflows/sync.yml/dispatches';
  try{
    const r=UrlFetchApp.fetch(url,{method:'post',muteHttpExceptions:true,contentType:'application/json',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},payload:JSON.stringify({ref:prop('NC_GITHUB_BRANCH')||'main'})});
    if(r.getResponseCode()===204){SP().setProperty('NC_LAST_DISPATCH',iso());SP().deleteProperty('NC_LAST_DISPATCH_ERROR');return {queued:true,reason:'Orden aceptada por GitHub (no garantiza que el sitio ya se haya actualizado)'};}
    const message='GitHub HTTP '+r.getResponseCode()+': '+r.getContentText().slice(0,250);SP().setProperty('NC_LAST_DISPATCH_ERROR',message);Logger.log('GitHub dispatch: '+message);return {queued:false,code:r.getResponseCode(),reason:message};
  }catch(e){const message=String(e);SP().setProperty('NC_LAST_DISPATCH_ERROR',message);Logger.log('Error GitHub: '+e);return {queued:false,error:message,reason:message};}
}
/** Diagnóstico de la ejecución real de GitHub Actions, no solo del guardado en Sheets. */
function publicationStatus(){
  const owner=prop('NC_GITHUB_OWNER'),repo=prop('NC_GITHUB_REPO'),token=prop('NC_GITHUB_TOKEN');
  const info={lastDispatch:prop('NC_LAST_DISPATCH'),lastError:prop('NC_LAST_DISPATCH_ERROR')};
  if(!owner||!repo||!token)return {...info,ok:false,error:'Falta configurar GitHub en las propiedades del script.'};
  const url='https://api.github.com/repos/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo)+'/actions/workflows/sync.yml/runs?per_page=3';
  try{
    const r=UrlFetchApp.fetch(url,{method:'get',muteHttpExceptions:true,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
    if(r.getResponseCode()!==200)return {...info,ok:false,error:'No se pudo consultar GitHub Actions: HTTP '+r.getResponseCode()};
    const data=JSON.parse(r.getContentText());
    const runs=(data.workflow_runs||[]).map(x=>({status:x.status,conclusion:x.conclusion,url:x.html_url,createdAt:x.created_at,updatedAt:x.updated_at}));
    return {...info,ok:true,runs};
  }catch(e){return {...info,ok:false,error:String(e).slice(0,250)};}
}
function feedTest(p){
  const f=rows('Feeds').find(x=>x.id===p.id)||{name:p.name||'Prueba',url:p.url};
  if(!f.url||!checkUrl(f.url))fail('RSS HTTPS inválido.');
  const items=parseFeed(f.url);if(!items.length)fail('La fuente no entregó noticias utilizables.');
  return {source:f.name,total:items.length,articles:items.slice(0,30).map(x=>({title:x.title,link:x.link,image:x.image,date:x.date,excerpt:(x.subtitle||x.summary).slice(0,320),category:x.category||'Actualidad'}))};
}
function parseFeed(url){
  const resp=UrlFetchApp.fetch(url,{muteHttpExceptions:true,followRedirects:true,headers:{'User-Agent':'Mozilla/5.0 (compatible; NuevoChacoRSS/1.0; +https://www.google.com/)','Accept':'application/rss+xml,application/xml,text/xml,*/*'}});
  const status=resp.getResponseCode();if(status<200||status>=300)fail('HTTP '+status);
  const content=resp.getContentText();if(!/<(rss|feed|rdf:RDF)\b/i.test(content.slice(0,2000)))fail('La respuesta no parece RSS/Atom.');
  const root=XmlService.parse(content).getRootElement();const rootName=root.getName().toLowerCase();
  let items=[];
  if(rootName==='rss'||rootName==='rdf'){
    const channel=root.getChild('channel')||root;items=channel.getChildren().filter(x=>x.getName()==='item');
  }else if(rootName==='feed')items=root.getChildren().filter(x=>x.getName()==='entry');
  else fail('Formato RSS/Atom no reconocido: '+rootName);
  function value(el,name){const child=el.getChildren().find(x=>x.getName().toLowerCase()===name.toLowerCase());return child?child.getText():'';}
  function attr(el,name){return el.getAttribute(name)?.getValue()||'';}
  return items.map(el=>{
    const title=stripText(value(el,'title'));
    const atom=rootName==='feed';let link='';
    if(atom){const l=el.getChildren().find(x=>x.getName()==='link'&&(attr(x,'rel')==='alternate'||!attr(x,'rel')));link=l?attr(l,'href'):'';}
    else link=value(el,'link');
    if(!checkUrl(link))return null;
    const summary=rssText(value(el,'encoded')||value(el,'description')||value(el,'summary')||value(el,'content')||'');
    const raw=value(el,'description')||value(el,'summary')||'';
    const customFeed=/^https:\/\/generador-rss\.profesorozunamartin\.workers\.dev\/rss\//i.test(url);
    const subtitle=customFeed?rssText(raw):summary;
    let image='';
    el.getChildren().forEach(child=>{
      const nm=child.getName().toLowerCase(),type=attr(child,'type');
      if(!image&&(nm==='thumbnail'||nm==='content'||nm==='enclosure')&&(/^image\//.test(type)||nm==='thumbnail'||/\.(png|webp|jpg|jpeg)(\?|$)/i.test(attr(child,'url'))))image=attr(child,'url');
    });
    if(!image){const m=raw.match(/<img[^>]+src=["']([^"']+)["']/i);if(m)image=m[1];}
    return {title:clip(title,220),link:checkUrl(link),summary:clip(summary,14000),subtitle:clip(subtitle||summary,320),image:checkUrl(image),date:value(el,'pubDate')||value(el,'published')||value(el,'updated')||'',category:classifyRSS(value(el,'category'),title)};
  }).filter(x=>x&&x.title.length>=5).slice(0,60);
}
/** La categoría provista por el RSS tiene prioridad; sin coincidencia, Actualidad (portada). */
function classifyRSS(cat,title){
  const text=lower(cat+' '+title);
  const tags=[['Policiales',/policial|seguridad|crimen|detenido|asesinato|robo|homicidio|investigaci[oó]n criminal/],['Deportes',/deport|f[uú]tbol|liga|tenis|b[aá]squet|racing|boca|river|mundial/],['Política',/pol[ií]tic|gobierno|congreso|diputados|senado|elecciones/],['Economía',/econom|d[oó]lar|finanzas|inflaci[oó]n|mercados/],['Cultura',/cultura|literatura|m[uú]sica|cine|espect[aá]culos/],['Salud',/salud|hospital|medicina/],['Educación',/educaci[oó]n|escuela|universidad/],['Tecnología',/tecnolog|inteligencia artificial|inform[aá]tica/],['Sociedad',/sociedad|comunidad|social/]];
  for(const t of tags)if(t[1].test(text))return t[0];
  return 'Actualidad';
}
/** Permite elegir artículos reales del RSS y publicarlos directamente desde la redacción. */
function feedPublishSelected(p,u){
  requireStaff(u);
  const f=rows('Feeds').find(x=>x.id===p.id);
  if(!f||!bool(f.enabled))fail('Fuente no disponible.');
  const links=(Array.isArray(p.links)?p.links:[]).map(checkUrl).filter(Boolean);
  if(!links.length||links.length>20)fail('Elegí entre una y veinte noticias.');
  const fresh=parseFeed(f.url),allowed=new Map(fresh.map(x=>[x.link,x]));
  const before=rows('Articles'),now=iso(),added=[];let duplicates=0;
  [...new Set(links)].forEach(link=>{
    const item=allowed.get(link);if(!item)fail('Una de las noticias ya no aparece en el RSS. Actualizá la lista.');
    if(before.some(x=>x.sourceUrl===link)||added.some(x=>x.sourceUrl===link)){duplicates++;return;}
    const id=uid(),summary=item.summary||'Consultá la información en la fuente original.';
    const x={id,slug:(slug(item.title)||'noticia')+'-'+id.slice(0,8),title:item.title,
      subtitle:item.subtitle||clip(summary,320),body:summary,image:item.image,imageAlt:'',category:item.category||'Actualidad',
      authorId:u.id,authorName:f.name,status:'published',featured:false,sourceName:f.name,
      sourceUrl:item.link,showSource:true,origin:'rss',importedAt:now,publishedAt:now,
      expiresAt:new Date(Date.now()+72*3600000).toISOString(),permanent:false,
      createdAt:now,updatedAt:now,updatedBy:u.id,version:1,seoDescription:clip(item.subtitle||summary,300),videoUrl:''};
    put('Articles',x);added.push(x);logAudit(u,'rss_selected','article',id,f.name);
  });
  return {added:added.length,duplicates,articles:added.map(x=>({id:x.id,title:x.title,category:x.category}))};
}
function importFeeds(){
  const fs=rows('Feeds').filter(x=>bool(x.enabled)),art=rows('Articles'),day=Utilities.formatDate(new Date(),'America/Argentina/Buenos_Aires','yyyy-MM-dd');
  let added=0,results=[];
  fs.forEach(f=>{
    try{
      const items=parseFeed(f.url);if(!items.length)throw new Error('RSS sin noticias utilizables');let count=art.filter(x=>x.origin==='rss'&&x.sourceName===f.name&&String(x.importedAt||'').slice(0,10)===day).length;
      // La cuota diaria se computa con la fecha local argentina.
      count=art.filter(x=>x.origin==='rss'&&x.sourceName===f.name&&x.importedAt&&Utilities.formatDate(new Date(x.importedAt),'America/Argentina/Buenos_Aires','yyyy-MM-dd')===day).length;
      let c=0;
      for(let i=0;i<items.length&&count<Number(f.limitPerDay||2);i++){
        const item=items[i];if(art.some(x=>x.sourceUrl===item.link))continue;
        const id=uid(),now=iso(),excerpt=item.summary||'Leé la noticia completa en el medio de origen.';
        const x={id,slug:(slug(item.title)||'noticia')+'-'+id.slice(0,8),title:item.title,subtitle:item.subtitle||clip(excerpt,320),body:excerpt,image:item.image,imageAlt:'',category:item.category||'Actualidad',authorId:'RSS',authorName:f.name,status:'published',featured:false,sourceName:f.name,sourceUrl:item.link,showSource:true,origin:'rss',importedAt:now,publishedAt:now,expiresAt:new Date(Date.now()+72*3600000).toISOString(),permanent:false,createdAt:now,updatedAt:now,updatedBy:'RSS',version:1,seoDescription:clip(item.subtitle||excerpt,300),videoUrl:''};
        put('Articles',x);art.push(x);count++;c++;added++;
      }
      f.lastRun=iso();f.lastError='';f.lastCount=c;put('Feeds',f);results.push({name:f.name,ok:true,fetched:items.length,added:c});
    }catch(e){f.lastRun=iso();f.lastError=clip(e.message||e,240);f.lastCount=0;put('Feeds',f);results.push({name:f.name,ok:false,error:f.lastError});}
  });
  return {added,results};
}
/** Retención de comunidad: 24 horas desde creación, también en mensajes privados.
 * Las conversaciones vencidas se ocultan inmediatamente; el disparador horario las elimina de Sheets. */
function withinCommunityWindow(createdAt){
  const at=Date.parse(String(createdAt||''));
  return Number.isFinite(at)&&at>Date.now()-24*3600000&&at<=Date.now()+5*60000;
}
function limpiarComunidad24h(){
  let removed=0;
  ['Community','Messages'].forEach(name=>{
    const expired=rows(name).filter(x=>!withinCommunityWindow(x.createdAt));
    expired.sort((a,b)=>b.__row-a.__row).forEach(x=>{sheet(name).deleteRow(x.__row);removed++;});
  });
  return removed;
}
function expireItems(){limpiarComunidad24h();let changed=0,now=Date.now();rows('Articles').forEach(x=>{if(x.status==='published'&&x.origin==='rss'&&!bool(x.permanent)&&x.expiresAt&&Date.parse(x.expiresAt)<=now){x.status='archived';x.updatedAt=iso();put('Articles',x);changed++;}});
  rows('Classifieds').forEach(x=>{if(x.status==='approved'&&x.expiresAt&&Date.parse(x.expiresAt)<=now){x.status='rejected';put('Classifieds',x);changed++;}});return changed;
}
/** AUTOMATIZACIÓN: cada 3 horas importar; cada hora retirar vencidas. */
function procesarRSSProgramado(){return lockRun(()=>{const result=importFeeds(),expired=expireItems();if(result.added||expired)requestDeploy();Logger.log(JSON.stringify({result,expired}));return result;});}
function retirarVencidas(){return lockRun(()=>{const n=expireItems();if(n)requestDeploy();return n;});}
/** Ejecutar para ver el resultado real de las 6 conexiones desde la cuenta Google. */
function diagnosticarSeisRSS(){const r=[];rows('Feeds').forEach(f=>{try{const items=parseFeed(f.url);r.push({fuente:f.name,ok:true,cantidad:items.length,titular:items[0]?.title||''});}catch(e){r.push({fuente:f.name,ok:false,error:String(e.message||e)});}});Logger.log(JSON.stringify(r,null,2));return r;}
/** No borra registros existentes. Añade columnas nuevas al final de cada hoja.
 * Ejecutar luego de actualizar Código.gs en instalaciones ya operativas. */
function migrarNuevoChaco(){
 const book=ss(),changed=[];
 Object.keys(NC.sheets).forEach(name=>{
   let sh=book.getSheetByName(name);
   if(!sh&&name==='Columnists'){sh=book.insertSheet(name);sh.appendRow(NC.sheets[name]);sh.setFrozenRows(1);changed.push(name);return;}
   if(!sh)return;
   const current=sh.getRange(1,1,1,Math.max(sh.getLastColumn(),1)).getValues()[0].map(String);
   NC.sheets[name].forEach(col=>{if(!current.includes(col)){
     sh.getRange(1,sh.getLastColumn()+1).setValue(col);changed.push(name+'.'+col);
   }});
 });
 Logger.log('Columnas añadidas: '+JSON.stringify(changed));return changed;
}
function instalarNuevoChaco(){
  const email=lower(prop('NC_ADMIN_EMAIL')),pass=prop('NC_ADMIN_PASSWORD');
  if(!/^\S+@\S+\.\S+$/.test(email)||pass.length<12)fail('Antes de instalar, configurá NC_ADMIN_EMAIL y NC_ADMIN_PASSWORD (mínimo 12 caracteres) en Script Properties.');
  const props=SP();
  if(!prop('NC_SPREADSHEET_ID')){const s=SpreadsheetApp.create('NUEVO CHACO - BASE DE DATOS');props.setProperty('NC_SPREADSHEET_ID',s.getId());}
  Object.keys(NC.sheets).forEach(name=>{
    const book=ss(),sh=book.getSheetByName(name)||book.insertSheet(name);
    if(sh.getLastRow()===0){sh.appendRow(NC.sheets[name]);sh.setFrozenRows(1);sh.getRange(1,1,1,NC.sheets[name].length).setBackground('#163463').setFontColor('#ffffff').setFontWeight('bold');}
  });
  migrarNuevoChaco();
  if(!prop('NC_PEPPER'))props.setProperty('NC_PEPPER',randomSecret());
  if(!prop('NC_TOKEN_SECRET'))props.setProperty('NC_TOKEN_SECRET',randomSecret());
  if(!prop('NC_EXPORT_KEY'))props.setProperty('NC_EXPORT_KEY',randomSecret());
  const users=rows('Users');
  if(!users.some(x=>x.role==='admin1')){
    const salt=randomSecret();put('Users',{id:uid(),email,name:'Administrador',role:'admin1',hash:hashPassword(pass,salt),salt,status:'active',createdAt:iso(),sessionVer:1});
  }
  if(!rows('Feeds').length)NC.feeds.forEach(f=>put('Feeds',{id:f[0],name:f[1],url:f[2],enabled:true,limitPerDay:2,lastRun:'',lastError:'Sin comprobar desde esta instalación',lastCount:0}));
  if(!rows('Categories').length)NC.categories.forEach((n,i)=>put('Categories',{id:uid(),name:n,slug:slug(n),enabled:true,sort:i+1}));
  const defaultSettings={siteName:'NUEVO CHACO',tagline:'Tenemos que hablar',siteUrl:'',contactEmail:email,about:'Información, opinión, cultura y comunidad del Chaco.',heroTitle:'La actualidad del Chaco, en primer plano',footer:'NUEVO CHACO — Diario Digital',primaryColor:'#193868',breakingText:'',seoDescription:'NUEVO CHACO: actualidad, cultura, opinión y noticias del Chaco.'};
  Object.keys(defaultSettings).forEach(k=>{if(!rows('Settings').some(x=>x.key===k))setSetting(k,defaultSettings[k]);});
  if(!rows('Articles').length){
    const now=iso(),id=uid();put('Articles',{id,slug:'bienvenidos-a-nuevo-chaco-'+id.slice(0,8),title:'Bienvenidos a NUEVO CHACO',subtitle:'Un espacio para informarnos, conversar y contar las historias de nuestra provincia.',body:'NUEVO CHACO es un proyecto de diario digital dedicado a la actualidad de nuestra provincia.\n\n**Tenemos que hablar.**',image:'',imageAlt:'',category:'Sociedad',authorId:'SYSTEM',authorName:'Redacción NUEVO CHACO',status:'draft',featured:true,sourceName:'',sourceUrl:'',showSource:false,origin:'original',importedAt:'',publishedAt:'',expiresAt:'',permanent:true,createdAt:now,updatedAt:now,updatedBy:'SYSTEM',version:1,seoDescription:'El proyecto editorial de NUEVO CHACO.',videoUrl:''});
  }
  ScriptApp.getProjectTriggers().filter(t=>['procesarRSSProgramado','retirarVencidas'].includes(t.getHandlerFunction())).forEach(t=>ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('procesarRSSProgramado').timeBased().everyHours(3).create();
  ScriptApp.newTrigger('retirarVencidas').timeBased().everyHours(1).create();
  Logger.log('INSTALACIÓN COMPLETADA. Base: '+ss().getUrl()+' / clave para GitHub Secrets (GAS_EXPORT_KEY): '+prop('NC_EXPORT_KEY'));
  return {spreadsheet:ss().getUrl(),feeds:rows('Feeds').length,admin:email};
}

/** Auditoría de lanzamiento: se ejecuta desde Apps Script antes de difundir el dominio. */
function validarLanzamiento(){
  const details=[],feedResults=diagnosticarSeisRSS();
  feedResults.forEach(x=>details.push({componente:'RSS '+x.fuente,ok:!!x.ok&&x.cantidad>=2,detalle:x.ok?(x.cantidad+' noticias legibles'):(x.error||'Sin noticias suficientes')}));
  ['NC_GITHUB_OWNER','NC_GITHUB_REPO','NC_GITHUB_TOKEN','NC_EXPORT_KEY'].forEach(k=>details.push({componente:k,ok:!!prop(k),detalle:prop(k)?'Configurado':'Pendiente'}));
  const url=setting('siteUrl');details.push({componente:'Dirección pública HTTPS',ok:!!checkUrl(url),detalle:url||'Pendiente'});
  if(checkUrl(url)){
    try{const r=UrlFetchApp.fetch(url.replace(/\/$/,'')+'/data/list.json',{muteHttpExceptions:true});const d=JSON.parse(r.getContentText());details.push({componente:'Netlify: índice publicado',ok:r.getResponseCode()===200&&Array.isArray(d.articles),detalle:'HTTP '+r.getResponseCode()});}
    catch(e){details.push({componente:'Netlify: índice publicado',ok:false,detalle:String(e)});}
  }
  const result={APTO_PARA_LANZAR:details.every(x=>x.ok),detalle:details};Logger.log(JSON.stringify(result,null,2));return result;
}
/** Permite disparar la actualización manual de GitHub sin editar una noticia. */
function solicitarPublicacion(){const x=requestDeploy();Logger.log(JSON.stringify(x));return x;}

/**
 * NUEVO CHACO — LIMPIEZA MANUAL DE NOTICIAS ARCHIVADAS.
 * Agregado independiente; no se ejecuta desde los disparadores RSS.
 * Usa índices físicos de Sheets para no confundir filas si existen huecos.
 */
function archivedPurgeEntries(name, field, predicate){
  const sh=sheet(name), lastRow=sh.getLastRow();
  if(lastRow<2)return [];
  const heads=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  const col=heads.indexOf(field)+1;
  if(col<1)fail('Falta la columna '+field+' en '+name+'.');
  const values=sh.getRange(2,col,lastRow-1,1).getValues();
  const out=[];
  for(let i=0;i<values.length;i++)if(predicate(values[i][0]))out.push({row:i+2,value:values[i][0]});
  return out;
}

function archivedPurgeState(){
  const sh=sheet('Articles'), last=sh.getLastRow();
  if(last<2)return {articles:[],signature:'',rss:0,original:0};
  const heads=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  const idCol=heads.indexOf('id'), statusCol=heads.indexOf('status'), originCol=heads.indexOf('origin');
  if([idCol,statusCol,originCol].some(x=>x<0))fail('Faltan columnas de noticias; limpieza cancelada.');
  const data=sh.getRange(2,1,last-1,sh.getLastColumn()).getValues(), archived=[];
  data.forEach((r,i)=>{
    if(String(r[statusCol]).trim()!=='archived')return;
    if(!r[idCol])fail('Hay una noticia archivada sin ID: limpieza cancelada.');
    archived.push({id:String(r[idCol]),row:i+2,origin:String(r[originCol]||'')});
  });
  const unique=new Set(archived.map(x=>x.id));
  if(unique.size!==archived.length)fail('Hay IDs duplicados entre las archivadas: limpieza cancelada.');
  // Firma de la vista previa: cambia si cambia el conjunto de noticias archivadas.
  const signature=Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,archived.map(x=>x.id).sort().join('\n')
  )).replace(/=+$/,'');
  return {articles:archived,signature,rss:archived.filter(x=>x.origin==='rss').length,
    original:archived.filter(x=>x.origin!=='rss').length};
}

function archivedPurgePreview(u){
  requireSuper(u);
  const state=archivedPurgeState();
  return {count:state.articles.length,rss:state.rss,original:state.original,
    signature:state.signature,confirmationRequired:'BORRAR ARCHIVADAS'};
}

function archivedPurgeDeleteRows(name,physicalRows){
  if(!physicalRows.length)return 0;
  const sh=sheet(name),sorted=[...new Set(physicalRows)].sort((a,b)=>b-a);
  let upper=sorted[0],lower=upper;
  for(let i=1;i<=sorted.length;i++){
    const n=sorted[i];
    if(n===lower-1){lower=n;continue;}
    sh.deleteRows(lower,upper-lower+1);
    if(i<sorted.length)upper=lower=n;
  }
  return sorted.length;
}

function archivedPurgeExecute(p,u){
  requireSuper(u);
  if(p.confirmation!=='BORRAR ARCHIVADAS')fail('Confirmación requerida. No se borró ninguna noticia.');
  const state=archivedPurgeState();
  if(!state.articles.length)return {deleted:0,rss:0,original:0,versions:0,comments:0};
  if(String(p.signature||'')!==state.signature||Number(p.expectedCount)!==state.articles.length)
    fail('Cambió la lista de archivadas. Volvé a consultar antes de borrar. No se borró ninguna noticia.');
  const ids=new Set(state.articles.map(x=>x.id));
  // Primero se eliminan versiones y comentarios de las noticias seleccionadas.
  const versions=archivedPurgeDeleteRows('Versions',archivedPurgeEntries('Versions','articleId',id=>ids.has(String(id))).map(x=>x.row));
  const comments=archivedPurgeDeleteRows('Comments',archivedPurgeEntries('Comments','articleId',id=>ids.has(String(id))).map(x=>x.row));
  const deleted=archivedPurgeDeleteRows('Articles',state.articles.map(x=>x.row));
  logAudit(u,'articles_archived_bulk_delete','article','BULK',
    'Total='+deleted+'; rss='+state.rss+'; originales='+state.original+'; versiones='+versions+'; comentarios='+comments);
  return {deleted,rss:state.rss,original:state.original,versions,comments};
}
