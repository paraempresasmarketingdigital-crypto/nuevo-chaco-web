/** NUEVO CHACO RADIO: archivos privados, catálogo en Sheets, bloques autorizados. */
const NC_RADIO_BLOCK=2*1024*1024, NC_RADIO_MAX=15*1024*1024;
function ncRadioFolderByKey(key,name,parent){
 const id=prop(key);if(id)return DriveApp.getFolderById(id);
 const f=parent?parent.createFolder(name):DriveApp.createFolder(name);SP().setProperty(key,f.getId());return f;
}
function ncRadioFolder(){return ncRadioFolderByKey('NC_RADIO_FOLDER_ID','NUEVO CHACO RADIO',ncRadioFolderByKey('NC_RADIO_ROOT_FOLDER_ID','NUEVO CHACO'));}
function ncRadioKindFolder(kind){return ncRadioFolderByKey(kind==='featured'?'NC_RADIO_FEATURED_ID':'NC_RADIO_RANDOM_ID',kind==='featured'?'MP3 destacados':'MP3 aleatorios',ncRadioFolder());}
function crearCarpetasRadioNC(){const root=ncRadioFolderByKey('NC_RADIO_ROOT_FOLDER_ID','NUEVO CHACO');const radio=ncRadioFolder();const featured=ncRadioKindFolder('featured'),random=ncRadioKindFolder('random');return {root:root.getId(),radio:radio.getId(),featured:featured.getId(),random:random.getId()};}
function ncRadioInFolder(file,folder){const ps=file.getParents();while(ps.hasNext())if(ps.next().getId()===folder.getId())return true;return false;}
function ncRadioOwnedFile(row){const file=DriveApp.getFileById(String(row.fileId));if(!ncRadioInFolder(file,ncRadioKindFolder(row.kind)))fail('Audio fuera de la carpeta autorizada.');return file;}
function ncRadioPublic(){
 const enabled=bool(setting('radioEnabled','true'));
 return {enabled,interval:Math.max(1,Math.min(180,Number(setting('radioInterval','25'))||25)),tracks:enabled?rows('Radio').filter(x=>bool(x.enabled)).map(x=>({id:x.id,name:x.name,kind:x.kind,fileId:x.fileId,size:Number(x.size)})):[]};
}
function ncRadioBlock(p,admin){
 const track=rows('Radio').find(x=>String(x.id)===String(p.id)&&String(x.fileId)===String(p.fileId));
 if(!track||(!admin&&(!bool(setting('radioEnabled','true'))||!bool(track.enabled))))fail('Audio no disponible.');
 const file=ncRadioOwnedFile(track),total=file.getSize(),start=Number(p.start);
 if(!/\.mp3$/i.test(file.getName())||total<1||total>NC_RADIO_MAX||!Number.isInteger(start)||start<0||start>=total||start%NC_RADIO_BLOCK!==0)fail('Fragmento inválido.');
 const end=Math.min(start+NC_RADIO_BLOCK,total)-1;
 const response=UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(file.getId())+'?alt=media',{method:'get',headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken(),Range:'bytes='+start+'-'+end},muteHttpExceptions:true});
 const status=response.getResponseCode();if(status!==206&&!(status===200&&start===0&&total<=NC_RADIO_BLOCK))fail('Drive no entregó el fragmento (HTTP '+status+'). Revisá la API de Drive y sus permisos.');
 const bytes=response.getBlob().getBytes();if(bytes.length!==end-start+1)fail('Fragmento incompleto.');
 return {base64:Utilities.base64Encode(bytes),siguiente:end+1,total};
}
function sincronizarRadioNuevoChaco(){ncRadioSchema();return lockRun(ncRadioSync);}
function ncRadioSync(){
 const known=rows('Radio'),byFile=new Map(known.map(x=>[String(x.fileId),x])),seen=new Set();let added=0,updated=0;
 for(const kind of ['featured','random']){const files=ncRadioKindFolder(kind).getFiles();while(files.hasNext()){
  const file=files.next(),id=file.getId(),size=file.getSize(),name=file.getName();
  if(!/\.mp3$/i.test(name)||size<1||size>NC_RADIO_MAX||file.isTrashed())continue;
  seen.add(id);const old=byFile.get(id);
  if(!old){put('Radio',{id:uid(),name,kind,fileId:id,enabled:true,size,createdAt:iso(),updatedAt:iso()});added++;}
  else if(old.name!==name||old.kind!==kind||Number(old.size)!==size){put('Radio',{...old,name,kind,size,updatedAt:iso()});updated++;}
 }}
 for(const old of known)if(!seen.has(String(old.fileId))){remove('Radio',old.id);updated++;}
 return {added,updated};
}
function ncRadioRoute(p,u){
 const a=p.action;
 if(a==='radioAdminBlock')return ncRadioBlock(p,true);
 if(a==='radioSync')return lockRun(ncRadioSync);
 if(a==='radioList')return {tracks:rows('Radio').map(({__row,...x})=>x),enabled:bool(setting('radioEnabled','true')),interval:Number(setting('radioInterval','25'))||25};
 return lockRun(()=>{
  if(a==='radioConfig'){setSetting('radioEnabled',bool(p.enabled));setSetting('radioInterval',Math.max(1,Math.min(180,Number(p.interval)||25)));return ncRadioPublic();}
  const old=rows('Radio').find(x=>x.id===p.id);
  if(a==='radioDelete'){if(!old)fail('Audio inexistente.');ncRadioOwnedFile(old).setTrashed(true);remove('Radio',old.id);return true;}
  if(a==='radioEdit'){if(!old)fail('Audio inexistente.');const file=ncRadioOwnedFile(old);const name=ncRadioName(p.name),kind=p.kind==='featured'?'featured':'random';file.setName(name);if(kind!==old.kind)file.moveTo(ncRadioKindFolder(kind));old.name=name;old.kind=kind;old.enabled=bool(p.enabled);old.updatedAt=iso();put('Radio',old);return true;}
  if(a==='radioAttach'){
   const m=String(p.driveId||'').match(/^[\w-]{15,100}$/);if(!m)fail('ID de Drive inválido.');
   const original=DriveApp.getFileById(m[0]);if(!/\.mp3$/i.test(original.getName())&&!/^audio\/mpeg$/i.test(original.getMimeType()))fail('El archivo debe ser MP3.');
   const name=ncRadioName(p.name||original.getName());if(p.id&&!old)fail('Audio inexistente.');if(original.getSize()<1||original.getSize()>NC_RADIO_MAX)fail('MP3 de hasta 15 MB.');
   const file=original.makeCopy(name,ncRadioKindFolder(p.kind));return ncRadioSaveFile(file,p,old);
  }
  if(a==='radioUploadStart'){
   const bytes=Number(p.bytes);if(!Number.isInteger(bytes)||bytes<1||bytes>15*1024*1024)fail('MP3 de hasta 15 MB.');
   if(p.id&&!old)fail('Audio inexistente.');
   const folder=ncRadioFolder().createFolder('upload-'+uid());
   const meta={owner:u.id,id:old?.id||'',name:ncRadioName(p.name),kind:p.kind==='featured'?'featured':'random',bytes,created:Date.now(),parts:Math.ceil(bytes/750000)};
   folder.createFile('metadata.json',JSON.stringify(meta),'application/json');return {uploadId:folder.getId(),parts:meta.parts};
  }
  if(a==='radioUploadPart'||a==='radioUploadFinish'||a==='radioUploadCancel'){
   const folder=DriveApp.getFolderById(clip(p.uploadId,100));
   const parents=folder.getParents();let valid=false;while(parents.hasNext())if(parents.next().getId()===ncRadioFolder().getId())valid=true;
   if(!valid||!folder.getName().startsWith('upload-'))fail('Carga inválida.');
   const mf=folder.getFilesByName('metadata.json');if(!mf.hasNext())fail('Carga inexistente.');const m=JSON.parse(mf.next().getBlob().getDataAsString());
   if(m.owner!==u.id||Date.now()-m.created>86400000)fail('Carga vencida o no autorizada.');
   if(a==='radioUploadCancel'){folder.setTrashed(true);return true;}
   if(a==='radioUploadPart'){
    const i=Number(p.part);if(!Number.isInteger(i)||i<0||i>=m.parts)fail('Parte inválida.');
    const raw=String(p.base64||'');if(raw.length>1000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))fail('Parte inválida.');
    const bytes=Utilities.base64Decode(raw),expected=Math.min(750000,m.bytes-i*750000);if(bytes.length!==expected)fail('Tamaño incorrecto.');
    const prev=folder.getFilesByName('part-'+i);while(prev.hasNext())prev.next().setTrashed(true);
    folder.createFile(Utilities.newBlob(bytes,'application/octet-stream','part-'+i));return true;
   }
   const encodedParts=[];for(let i=0;i<m.parts;i++){const files=folder.getFilesByName('part-'+i);if(!files.hasNext())fail('Falta una parte del MP3.');encodedParts.push(Utilities.base64Encode(files.next().getBlob().getBytes()));}const all=Utilities.base64Decode(encodedParts.join(''));
   if(all.length!==m.bytes)fail('El archivo está incompleto.');
   const id3=all[0]===73&&all[1]===68&&all[2]===51,frame=(all[0]&255)===255&&(all[1]&224)===224;if(!id3&&!frame)fail('El archivo no parece un MP3 válido.');
   const prior=m.id?rows('Radio').find(x=>x.id===m.id):null;if(m.id&&!prior)fail('Audio inexistente.');
   const file=ncRadioKindFolder(m.kind).createFile(Utilities.newBlob(all,'audio/mpeg',m.name));const result=ncRadioSaveFile(file,m,prior);folder.setTrashed(true);return result;
  }
  fail('Acción de radio desconocida.');
 });
}
function ncRadioName(name){const n=clip(name,140).replace(/\.mp3$/i,'').trim();if(!n)fail('Ingresá un nombre.');return n+'.mp3';}
function ncRadioSaveFile(file,p,old){
 const previous=old?ncRadioOwnedFile(old):null;
 const x={id:old?.id||uid(),name:ncRadioName(p.name||file.getName()),kind:p.kind==='featured'?'featured':'random',fileId:file.getId(),enabled:old?bool(old.enabled):true,size:file.getSize(),createdAt:old?.createdAt||iso(),updatedAt:iso()};put('Radio',x);if(previous)previous.setTrashed(true);return x;
}

function ncRadioSchema(){NC.sheets.Radio=['id','name','kind','fileId','enabled','size','createdAt','updatedAt'];}
function instalarRadioNuevoChaco(){
 ncRadioSchema();
 return lockRun(()=>{
  const book=ss();let sh=book.getSheetByName('Radio');
  if(!sh){sh=book.insertSheet('Radio');sh.appendRow(NC.sheets.Radio);sh.setFrozenRows(1);}
  else if(JSON.stringify(sh.getRange(1,1,1,NC.sheets.Radio.length).getValues()[0])!==JSON.stringify(NC.sheets.Radio))fail('La hoja Radio existente tiene otra estructura. No se modificó.');
  const folders=crearCarpetasRadioNC();
  if(!rows('Settings').some(x=>x.key==='radioEnabled'))setSetting('radioEnabled','true');
  if(!rows('Settings').some(x=>x.key==='radioInterval'))setSetting('radioInterval','25');
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='sincronizarRadioNuevoChaco'))ScriptApp.newTrigger('sincronizarRadioNuevoChaco').timeBased().everyMinutes(15).create();
  const sync=ncRadioSync();Logger.log(JSON.stringify({folders,sync}));return {folders,sync};
 });
}
function ncRadioDispatch(p,u){ncRadioSchema();if(p.action==='publicRadio')return ncRadioPublic();if(p.action==='publicRadioBlock')return ncRadioBlock(p,false);return ncRadioRoute(p,requireAdmin(u));}
function diagnosticarRadioNuevoChaco(){ncRadioSchema();const folders=crearCarpetasRadioNC();const info=ncRadioPublic();let audio='Sin MP3 para verificar';if(info.tracks.length){const t=info.tracks[0];const b=ncRadioBlock({id:t.id,fileId:t.fileId,start:0},false);audio='OK: '+b.siguiente+' bytes de '+b.total;}const result={folders,enabled:info.enabled,interval:info.interval,tracks:info.tracks.length,audio};Logger.log(JSON.stringify(result));return result;}
