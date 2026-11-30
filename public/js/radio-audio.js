import {api} from './api.js?v=nc7';
const BLOCK=2*1024*1024, MAX=15*1024*1024;
// First block establishes the true length. Up to three independent reads at a time; concatenate in order.
export async function fetchRadioBlob(track,{admin=false,onProgress=()=>{}}={}){
 const parts=[];let total=null,loaded=0;
 async function read(start){
  const args={id:track.id,fileId:track.fileId,start};let d;
  if(admin)d=await api('radioAdminBlock',args);else{const r=await fetch('/api/radio-block?'+new URLSearchParams(args),{signal:AbortSignal.timeout(35000)});const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'Audio no disponible');d=j.data;}
  const bytes=Uint8Array.from(atob(d.base64),c=>c.charCodeAt(0)),size=Number(d.total);
  if(!Number.isInteger(size)||size<1||size>MAX||!bytes.length||d.siguiente!==start+bytes.length||d.siguiente>size||bytes.length!==Math.min(BLOCK,size-start))throw Error('Fragmento incorrecto');
  if(total===null)total=size;if(size!==total)throw Error('El archivo musical cambió durante la descarga.');
  parts[start/BLOCK]=bytes;loaded+=bytes.length;onProgress(Math.round(100*loaded/total));
 }
 await read(0);
 for(let pos=BLOCK;pos<total;pos+=3*BLOCK){const batch=[];for(let j=0;j<3&&pos+j*BLOCK<total;j++)batch.push(read(pos+j*BLOCK));await Promise.all(batch);}
 if(loaded!==total)throw Error('Archivo musical incompleto');return new Blob(parts,{type:'audio/mpeg'});
}
