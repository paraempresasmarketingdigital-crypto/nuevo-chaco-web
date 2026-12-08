import {fetchRadioBlob} from './audio-cache.js?v=nc8';
// Autoplay best effort; browser policy and explicit listener pause take priority.
export function mountRadio(settings={}){
 const header=document.querySelector('.brandrow');if(!header||document.querySelector('#nc-radio'))return;
 const widget=document.createElement('div');widget.className='nc-header-media';
 widget.insertAdjacentHTML('beforeend',`<div class="nc-radio" id="nc-radio"><div class="nc-radio-top"><b>◉ NUEVO CHACO RADIO</b><span>Programación automática</span></div><div class="nc-radio-controls"><button type="button" class="nc-play" aria-label="Reproducir radio">▶</button><div class="nc-radio-info"><span class="nc-now" role="status">Escuchá nuestra programación</span><progress value="0" max="1" aria-label="Progreso del audio"></progress></div><label class="nc-volume" title="Volumen"><span aria-hidden="true">♪</span><input type="range" min="0" max="1" step="0.05" value="0.25" aria-label="Volumen"></label></div><audio preload="none"></audio></div>`);
 const placeholder=header.querySelector('[data-radio-placeholder]');if(placeholder)placeholder.replaceWith(widget);else header.append(widget);const audio=widget.querySelector('audio'),btn=widget.querySelector('.nc-play'),now=widget.querySelector('.nc-now'),bar=widget.querySelector('progress'),vol=widget.querySelector('input');const readPref=(k)=>{try{return localStorage.getItem(k)}catch{return null}};
 const writePref=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
 const intro=document.createElement('audio');intro.preload='auto';intro.loop=true;intro.src='/audio/nuevo-chaco-apertura.mp3';widget.append(intro);
 let opening=false,first=true,wants=false,openingGain=1;
 let autoArmed=settings.autoplay!==false&&readPref('nc_radio_paused')!=='1';
 const savedVolume=readPref('nc_radio_volume');audio.volume=savedVolume!==null&&Number.isFinite(Number(savedVolume))?Math.max(0,Math.min(1,Number(savedVolume))):.25;vol.value=audio.volume;
 let playlist=null,track=null,lastRandom='',featuredIndex=0,playedSeconds=0,lastTime=0,objectUrl=null,suspended=null,failed=0,loading=false,refreshedAt=0,retryAt=0,gain=1;
 const sorted=()=>playlist.tracks.filter(t=>t.kind==='featured').sort((a,b)=>a.name.localeCompare(b.name,'es',{numeric:true,sensitivity:'base'}));
 const interval=()=>Math.max(1,Number(playlist?.interval)||25)*60;
 const applyVolume=()=>{audio.volume=Math.max(0,Math.min(1,Number(vol.value)*gain));intro.volume=Math.max(0,Math.min(1,Number(vol.value)*openingGain));};
 applyVolume();
 vol.oninput=()=>{applyVolume();writePref('nc_radio_volume',String(vol.value));};
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 async function fade(to){const from=gain;for(let i=1;i<=8;i++){gain=from+(to-from)*i/8;applyVolume();await delay(55);}gain=to;applyVolume();}
 async function load(){const r=await fetch('/api/radio',{signal:AbortSignal.timeout(30000)});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Radio temporalmente no disponible');if(!Array.isArray(d.data?.tracks))throw Error('Catálogo de radio inválido');playlist=d.data;refreshedAt=Date.now();if(!playlist.enabled||!playlist.tracks.length)throw Error('Programación próximamente disponible');}
 async function refresh(){if(Date.now()-refreshedAt>120000){try{await load();}catch{}}}
 function featuredNext(){const list=sorted();return list.length?list[featuredIndex%list.length]:null;}
 function pick(){const featured=featuredNext(),random=playlist.tracks.filter(t=>t.kind==='random');if(featured&&(!random.length||playedSeconds>=interval()&&playedSeconds>=retryAt))return featured;const candidates=random.filter(t=>t.id!==lastRandom);const pool=candidates.length?candidates:random;return pool.length?pool[Math.floor(Math.random()*pool.length)]:featured;}
 async function download(next){if(!next)throw Error('Sin audios disponibles');const blob=await fetchRadioBlob(next,{onProgress:p=>now.textContent='Cargando audio… '+p+'%'});return URL.createObjectURL(blob);}
 function release(url){if(url)URL.revokeObjectURL(url);}
 function activate(next,url,position=0){const old=objectUrl;track=next;objectUrl=url;lastTime=position;audio.src=url;bar.value=0;if(position>0)audio.currentTime=position;if(old&&old!==url&&old!==suspended?.url)release(old);}
 async function start(next){const url=await download(next);activate(next,url);if(next.kind==='featured'){featuredIndex++;playedSeconds=0;retryAt=0;}else lastRandom=next.id;
   if(opening){gain=0;applyVolume();if(wants){await audio.play();for(let i=1;i<=8&&wants;i++){openingGain=1-i/8;gain=i/8;applyVolume();await delay(55);}}intro.pause();opening=false;first=false;openingGain=1;gain=1;applyVolume();if(!wants){audio.pause();now.textContent='Escuchá nuestra programación';}return;}
   if(wants)await audio.play();}

 async function resumeMusic(){const saved=suspended;if(!saved)return false;suspended=null;activate(saved.track,saved.url,saved.time);gain=0;applyVolume();try{if(wants){await audio.play();await fade(1);}}finally{gain=1;applyVolume();}return true;}
 function fail(e){wants=false;intro.pause();audio.pause();opening=false;btn.textContent='▶';btn.setAttribute('aria-label','Reproducir radio');now.textContent=e?.name==='NotAllowedError'?'Presioná reproducir para escuchar NUEVO CHACO RADIO':'Radio temporalmente no disponible';now.title=e?.name==='NotAllowedError'?'':String(e?.message||'');}
 async function run(task){if(loading)return;loading=true;try{await task();}catch(e){fail(e);}finally{loading=false;btn.disabled=false;gain=1;applyVolume();}}
 async function interrupt(){await run(async()=>{
   await refresh();if(!playlist.enabled||!playlist.tracks.length){retryAt=playedSeconds+60;return;}
   const next=featuredNext();if(!next){retryAt=playedSeconds+60;return;}
   // Preserve the already downloaded music and its position. No second download on resume.
   await fade(0);if(!wants)return;const time=audio.currentTime;
   if(!audio.ended&&(!Number.isFinite(audio.duration)||time<audio.duration-.05))suspended={track,url:objectUrl,time};
   audio.pause();gain=1;applyVolume();
   try{await start(next);}catch(e){
     if(e?.name==='NotAllowedError'&&track?.kind==='featured')throw e;
     retryAt=playedSeconds+60;
     if(suspended){await resumeMusic();return;}
     throw e;
   }
 });}
 async function tryPlay(){wants=true;await run(async()=>{if(first&&!track){opening=true;openingGain=1;applyVolume();try{await intro.play();}catch(e){opening=false;intro.pause();if(e?.name==='NotAllowedError')throw e;}if(!wants)intro.pause();}if(!playlist||!playlist.enabled||!playlist.tracks.length||Date.now()-refreshedAt>120000)await load();if(!wants)return;if(track&&audio.getAttribute('src')&&!audio.error&&!audio.ended)await audio.play();else if(suspended)await resumeMusic();else await start(pick());});}
 btn.onclick=()=>{disarmAuto();if(wants&&(loading||!audio.paused||!intro.paused)){wants=false;writePref('nc_radio_paused','1');audio.pause();intro.pause();btn.textContent='▶';btn.setAttribute('aria-label','Reproducir radio');return;}document.dispatchEvent(new Event('nc:radio-start'));wants=true;writePref('nc_radio_paused','0');if(loading){if(opening)void intro.play().catch(()=>{});return;}void tryPlay();};
 intro.onplay=()=>{if(!wants){intro.pause();return;}disarmAuto();btn.textContent='Ⅱ';btn.setAttribute('aria-label','Pausar radio');now.textContent='NUEVO CHACO RADIO · Sintonizando…';};
 audio.onplay=()=>{if(wants)disarmAuto();lastTime=audio.currentTime;now.textContent='Estás escuchando NUEVO CHACO RADIO';btn.textContent='Ⅱ';btn.setAttribute('aria-label','Pausar radio');};
 audio.onpause=()=>{if(opening&&!intro.paused)return;now.textContent='Escuchá nuestra programación';btn.textContent='▶';btn.setAttribute('aria-label','Reproducir radio');};
 audio.onseeked=()=>{lastTime=audio.currentTime;};
 audio.ontimeupdate=()=>{const t=audio.currentTime;if(track?.kind==='random'&&!audio.seeking&&t>lastTime)playedSeconds+=t-lastTime;lastTime=t;if(Number.isFinite(audio.duration)&&audio.duration>0)bar.value=t/audio.duration;if(t>3)failed=0;if(!loading&&!audio.paused&&!audio.ended&&track?.kind==='random'&&playedSeconds>=interval()&&playedSeconds>=retryAt)void interrupt();};
 audio.onended=()=>{void run(async()=>{if(suspended){await resumeMusic();return;}await refresh();if(!playlist.enabled||!playlist.tracks.length)throw Error('Programación no disponible');await start(pick());});};
 audio.onerror=()=>{if(!track||loading)return;void run(async()=>{if(suspended){playedSeconds=Math.max(playedSeconds,interval());retryAt=playedSeconds+60;await resumeMusic();return;}failed++;if(failed>=Math.min(3,playlist?.tracks?.length||1)){track=null;throw Error('No se pudo reproducir el MP3 de Drive.');}await start(pick());});};
 // Audible autoplay fallback: tap, swipe release, click or keyboard.
 // Touch listeners are passive; normal scrolling is never blocked.
 document.addEventListener('nc:tv-start',()=>{disarmAuto();wants=false;audio.pause();intro.pause();opening=false;btn.textContent='▶';btn.setAttribute('aria-label','Reproducir radio');});
 const activationEvents=['touchstart','touchmove','touchend','pointerdown','pointerup','click','keydown'];
 const activationOptions={capture:true,passive:true};
 function disarmAuto(){autoArmed=false;for(const type of activationEvents)document.removeEventListener(type,onActivation,true);}
 function onActivation(e){
   if(!autoArmed||!e.isTrusted||readPref('nc_radio_paused')==='1')return;
   if(e.target===btn||btn.contains(e.target))return;
   if(e.type==='keydown'&&(e.repeat||!['Enter',' '].includes(e.key)))return;
   if(e.type==='click'&&(e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey))return;
   if(e.type==='pointerup'&&(e.pointerType==='mouse'||e.isPrimary===false))return;
   if(e.type==='pointerdown'&&(e.pointerType!=='mouse'||e.button!==0||e.isPrimary===false))return;
   // Some browsers only grant activation at finger release. Try early when
   // permitted, then let touchend retry even if a swipe produced no click.
   if(['touchstart','touchmove'].includes(e.type)&&navigator.userActivation?.isActive!==true)return;
   if(!audio.paused||!intro.paused)return;
   // play() must be invoked synchronously from the native gesture.
   if(loading){if(opening&&wants)void intro.play().catch(()=>{});return;}
   void tryPlay();
 }
 if(autoArmed){
   for(const type of activationEvents)document.addEventListener(type,onActivation,activationOptions);
   let allowed=true;try{if(navigator.getAutoplayPolicy)allowed=navigator.getAutoplayPolicy(audio)==='allowed';}catch{}
   if(allowed)setTimeout(()=>{if(autoArmed&&!document.hidden&&audio.paused&&intro.paused&&!loading&&readPref('nc_radio_paused')!=='1')void tryPlay();},0);
 }
}
