import {channels,defaultChannel} from './tv-channels.mjs?v=3';
let syncMounted=()=>{};
export function syncHeaderTV(){syncMounted()}
 // Fit only inside unused space; never alter the article or related news columns.
export function articleTVSlot(article,sidebar,main,viewport){
 const left=Math.max(12,Math.ceil(article.right)+12),right=Math.min(viewport.width-12,Math.floor(sidebar.left)-12);
 const width=Math.min(250,right-left),cardHeight=Math.ceil(Math.max(245,viewport.cardHeight||0));
 if(width<218||viewport.height<cardHeight+24||main.bottom<12)return null;
 const top=Math.max(12,Math.min(Math.ceil(main.top),viewport.height-cardHeight-12));
 return {left:left+Math.floor((right-left-width)/2),top,width};
}
export function stepChannel(index,delta,count){return count>0?((index+delta)%count+count)%count:0}

// CineMATE Music is a continuous channel, not a YouTube video ID.
export function mountCineMateMusic(node,initial,onStatus=()=>{}){
 const origin='https://cinemateca.pages.dev';
 let desired={...initial},reported={...initial},loaded=false,dead=false,paused=false,blocked=false;
 const send=(action,extra={})=>{if(!dead&&loaded)node.contentWindow?.postMessage({type:'central-command',action,...extra},origin)};
 const sync=()=>send('audio',desired);
 const listener=e=>{if(dead||e.origin!==origin||e.source!==node.contentWindow||e.data?.type!=='central-status')return;
  if(typeof e.data.audioBlocked==='boolean')blocked=e.data.audioBlocked;
  if(typeof e.data.muted==='boolean')reported.muted=e.data.muted;
  if(Number.isFinite(e.data.volume))reported.volume=e.data.volume;
  onStatus(e.data);
 };
 window.addEventListener('message',listener);
 node.addEventListener('load',()=>{if(dead)return;loaded=true;sync();if(paused)send('pause')},{once:true});
 node.src=origin+'/central.html?embed=1&host=portal&music=1&mute='+(initial.muted?'1':'0')+'&parent='+encodeURIComponent(location.origin)+'&v=20261212-audio2';
 return {audioBlocked:()=>blocked,isMuted:()=>reported.muted,getVolume:()=>reported.volume,setVolume:v=>{desired.volume=v;sync()},mute:()=>{desired.muted=true;sync()},unMute:()=>{desired.muted=false;sync()},playVideo:()=>{paused=false;send('play')},pauseVideo:()=>{paused=true;send('pause')},destroy:()=>{dead=true;window.removeEventListener('message',listener);node.remove()}};
}

let ytPromise;
export function youtubeAPI(){
 if(window.YT?.Player)return Promise.resolve(window.YT);
 if(ytPromise)return ytPromise;
 ytPromise=new Promise(resolve=>{
  const prior=window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady=()=>{try{if(typeof prior==='function')prior()}finally{resolve(window.YT?.Player?window.YT:null)}};
  const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;script.onerror=()=>resolve(null);document.head.append(script);
  setTimeout(()=>resolve(window.YT?.Player?window.YT:null),10000);
 });
 return ytPromise;
}
export function readTVAudio(player,previous={muted:true,volume:100}){
 let muted=previous.muted,volume=previous.volume;
 try{const m=player?.isMuted();if(typeof m==='boolean')muted=m}catch{}
 try{const v=player?.getVolume();if(Number.isFinite(v))volume=Math.max(0,Math.min(100,v))}catch{}
 return {muted,volume};
}
// Ignore stale player reports while an audio command or channel switch is pending.
export function reconcileTVAudio(wanted,reported,pending){
 if(pending)return {state:wanted,pending:reported.muted!==wanted.muted||Math.abs(reported.volume-wanted.volume)>1};
 return {state:reported,pending:false};
}
export function applyTVAudio(player,state){try{player.setVolume(state.volume)}catch{}try{if(state.muted)player.mute();else player.unMute()}catch{}}
export function mobileReading(width,height=Infinity,touch=false){return width<=850||(touch&&Math.min(width,height)<=850)}
function mobileDevice(){const touch=Boolean(navigator.maxTouchPoints>0||window.matchMedia?.('(pointer: coarse)').matches);return mobileReading(window.innerWidth,window.innerHeight,touch)||(touch&&Math.min(window.screen.width,window.screen.height)<=850)}
export function isArticleLink(url,origin){return url.origin===origin&&(/^\/noticias\/[^/]+\/?$/.test(url.pathname)||/^\/noticia(?:\.html)?$/.test(url.pathname))}

// An expanded TV is one reversible, same-URL history step.
export function tvExpansionHistory(key,show,hide,host=window){
 const field='ncTVExpanded',history=host.history;
 let closing=false;
 const owns=()=>history.state?.[field]===key;
 function open(){
  if(closing)return;
  if(!owns())history.pushState({...history.state,[field]:key},'',host.location.href);
  show();
 }
 function close(){
  hide();
  if(owns()&&!closing){closing=true;history.back()}
 }
 function onPop(e){
  closing=false;
  if(e.state?.[field]===key)show();else hide();
 }
 host.addEventListener('popstate',onPop);
 // A reload must not restore a stale expanded marker automatically.
 if(owns()){const state={...history.state};delete state[field];history.replaceState(state,'',host.location.href)}
 return {open,close};
}
export function mountHeaderTV(){
 const media=document.querySelector('.nc-header-media'),radio=document.getElementById('nc-radio');
 if(!media||!radio||media.querySelector('.cn-header-tv'))return;
 const isTV=!!document.getElementById('cn-tv'),audioPanel=document.createElement('section');
 audioPanel.className='cn-header-radio cn-header-audio';audioPanel.setAttribute('aria-label','Radio de NUEVO CHACO');
 const heading=document.createElement('div');heading.className='cn-header-radio-label';heading.textContent='RADIO EN LÍNEA';
 audioPanel.append(heading,radio);media.after(audioPanel);
 media.parentElement.classList.add('cn-av-header');
 const panel=document.createElement('section');panel.className='cn-header-tv';panel.setAttribute('aria-label','Televisión en vivo');
 panel.innerHTML='<div class="cn-header-tv-label"><strong>NUEVO CHACO TV</strong></div>';
 media.prepend(panel);
 if(isTV)return;
 panel.classList.toggle('cn-touch-tv',mobileDevice());
 const screen=document.createElement('div');screen.className='cn-header-tv-screen';panel.append(screen);
 const controls=document.createElement('div');controls.className='cn-header-tv-controls';panel.append(controls);
 const select=document.createElement('select');select.setAttribute('aria-label','Cambiar canal');
 for(const [i,ch] of channels.entries()){const o=document.createElement('option');o.value=String(i);o.textContent=ch[0];select.append(o)}
 select.value=String(channels.indexOf(defaultChannel));
 const icons={
  power:'<path d="M12 2v10M6.1 5.8a9 9 0 1 0 11.8 0"/>',
  previous:'<path d="m15 18-6-6 6-6"/>',
  next:'<path d="m9 18 6-6-6-6"/>',
  sound:'<path d="M11 5 6 9H3v6h3l5 4V5ZM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  muted:'<path d="M11 5 6 9H3v6h3l5 4V5Zm5 4 5 6m0-6-5 6"/>',
  expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  shrink:'<path d="M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5"/>',
  play:'<path d="m8 5 12 7-12 7z"/>',
  pause:'<path d="M9 5v14m6-14v14"/>'
 };
 function remoteButton(kind,label){
  const b=document.createElement('button');b.type='button';b.className='cn-remote-key cn-remote-'+kind;b.title=label;b.setAttribute('aria-label',label);
  b.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[kind]+'</svg>';return b;
 }
 controls.classList.add('cn-tv-remote');controls.setAttribute('role','group');controls.setAttribute('aria-label','Control remoto de televisión');
 const button=remoteButton('power','Encender televisión'),previous=remoteButton('previous','Canal anterior'),next=remoteButton('next','Canal siguiente');
 controls.append(button,previous,select,next);
 const expand=remoteButton('expand','Pantalla completa');
 const header=panel.querySelector('.cn-header-tv-label');
 const playback=remoteButton('play','Reproducir televisión');playback.classList.add('cn-mobile-play');
 const expandText=document.createElement('span');expandText.className='cn-expand-text';expandText.textContent='Ampliar';expand.append(expandText);
 header.append(playback,expand);
 // Mobile article mode: keep the original player mounted, but let reading lead.
 const miniToggle=document.createElement('button');
 miniToggle.type='button';miniToggle.className='oc-mobile-tv-toggle';miniToggle.hidden=true;
 miniToggle.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="m8 2 4 4 4-4"/></svg><span>TV en vivo</span>';
 miniToggle.setAttribute('aria-label','Mostrar televisión en vivo');miniToggle.setAttribute('aria-expanded','false');
 panel.id='oc-header-tv-player';miniToggle.setAttribute('aria-controls',panel.id);
 document.body.append(miniToggle);
 const minimize=document.createElement('button');minimize.type='button';minimize.className='oc-mobile-tv-minimize';minimize.hidden=true;minimize.textContent='−';minimize.title='Minimizar televisión';minimize.setAttribute('aria-label','Minimizar televisión');
 header.append(minimize);
 let miniOpen=false,miniMode=false;
 function syncMiniMode(mobile,reset=false){
  const mode=reading&&mobile;
  if(mode&&(!miniMode||reset)){miniOpen=false;if(active&&!muted)setSound(true)}
  if(!mode)miniOpen=false;
  miniMode=mode;
  document.body.classList.toggle('cn-mobile-reading',mode);
  document.body.classList.toggle('oc-mobile-tv-open',mode&&miniOpen);
  miniToggle.hidden=!mode||miniOpen||expanded();
  miniToggle.setAttribute('aria-expanded',String(mode&&miniOpen));
  minimize.hidden=!mode||!miniOpen||expanded();
 }
 miniToggle.onclick=()=>{if(!miniMode)return;miniOpen=true;syncMiniMode(true);if(!active)play(false,true);minimize.focus({preventScroll:true});schedule()};
 minimize.onclick=()=>{miniOpen=false;if(active&&!muted)setSound(true);syncMiniMode(mobileDevice());miniToggle.focus({preventScroll:true});schedule()};
 function expanded(){return document.fullscreenElement===panel||panel.classList.contains('cn-tv-expanded')}
 function updateExpand(){const open=expanded(),label=open?'Salir de pantalla completa':'Pantalla completa';expand.title=label;expand.setAttribute('aria-label',label);expand.setAttribute('aria-pressed',String(open));expand.querySelector('svg').innerHTML=icons[open?'shrink':'expand'];expandText.textContent=open?'Salir':'Ampliar';}
 function showExpanded(){panel.classList.add('cn-tv-expanded');updateExpand();if(miniMode)syncMiniMode(true)}
 function hideExpanded(){if(!panel.classList.contains('cn-tv-expanded'))return;panel.classList.remove('cn-tv-expanded');updateExpand();if(miniMode)syncMiniMode(true);schedule()}
 const expandedHistory=tvExpansionHistory('header',showExpanded,hideExpanded);
 function closeExpanded(){if(document.fullscreenElement===panel){try{void document.exitFullscreen().catch(()=>{})}catch{}}expandedHistory.close();updateExpand();schedule()}
 expand.onclick=async()=>{
  if(expanded()){closeExpanded();return}
  // Mobile uses a viewport-sized overlay, not native fullscreen: rotation
  // must not dismiss it or strand the document in a locked scroll state.
  if(!mobileDevice()){try{if(typeof panel.requestFullscreen==='function'){await panel.requestFullscreen();updateExpand();return}}catch{}}
  if(mobileDevice())expandedHistory.open();else showExpanded();
 };
 document.addEventListener('fullscreenchange',()=>{updateExpand();schedule()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.classList.contains('cn-tv-expanded'))closeExpanded()});
 function updatePower(){const label=active?'Apagar televisión':'Encender televisión';button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-pressed',String(active));}
 let active=false,reading=!!document.querySelector('main.article-layout'),currentMain=null,raf=0,muted=true,volume=100,player=null,ready=false,frame=null,audioChoice=false,playing=false,audioPending=true;
 function updatePlayback(value){playing=value;const label=value?'Pausar televisión':'Reproducir televisión';playback.title=label;playback.setAttribute('aria-label',label);playback.setAttribute('aria-pressed',String(value));playback.querySelector('svg').innerHTML=icons[value?'pause':'play'];}
 playback.onclick=()=>{if(!active){play();return}if(!audioChoice){audioChoice=true;setSound(false);updatePlayback(true);return}if(ready&&player){try{if(playing){player.pauseVideo();updatePlayback(false)}else{applyAudio();player.playVideo();settleAudio();updatePlayback(true)}return}catch{}}play(false,muted,true)};
 const quietLabel=document.createElement('div');quietLabel.className='cn-tv-reading-label';panel.append(quietLabel);
 const sound=remoteButton('muted','Activar sonido'),soundText=document.createElement('span');sound.classList.add('cn-remote-sound');button.after(sound);quietLabel.append(soundText);
 function syncTouchChrome(mobile){
  panel.classList.toggle('cn-touch-tv',mobile);
  media.parentElement.classList.toggle('cn-touch-header',mobile);
  const socials=media.querySelector('.nc-header-social')||audioPanel.querySelector('.nc-header-social');
  // Keep this site's social links in their original live settings container.
 }
 function updateSound(){const label=muted?'Activar sonido':'Silenciar televisión';sound.title=label;sound.setAttribute('aria-label',label);sound.setAttribute('aria-pressed',String(!muted));sound.disabled=!active;sound.querySelector('svg').innerHTML=icons[muted?'muted':'sound'];soundText.textContent=active?(muted?'Activar sonido':'Silenciar televisión'):'Televisión apagada';}
 function captureAudio(){
  if(!ready||!player)return;
  const wanted={muted,volume},reported=readTVAudio(player,wanted),result=reconcileTVAudio(wanted,reported,audioPending);
  audioPending=result.pending;if(!audioPending&&result.state.muted!==muted)audioChoice=true;
  muted=result.state.muted;volume=result.state.volume;updateSound();
 }
 function applyAudio(){if(ready&&player)applyTVAudio(player,{muted,volume})}
 function settleAudio(node=frame){
  // The iframe reports its previous mute state briefly after a command or load.
  // Reapply the intended state on playback, not the stale value.
  if(!node||!audioPending)return;
  for(const delay of [180,650,1400])setTimeout(()=>{if(!active||frame!==node||!ready||!audioPending)return;captureAudio();if(audioPending)applyAudio()},delay);
 }
 function clearPlayer(){ready=false;const old=player;player=null;frame=null;try{old?.destroy()}catch{}}
 function setSound(value){muted=value;audioPending=true;updateSound();if(!active)return;if(ready&&player){try{applyAudio();if(!muted)player.playVideo();settleAudio();return}catch{}}play(false,muted,true)}
 sound.onclick=()=>{captureAudio();audioChoice=true;if(player?.audioBlocked?.()&&!muted){setSound(false);return}setSound(!muted)};
 // Unlock audio on the first ordinary trusted interaction, not just an article.
 // Keep explicit mute/off/radio choices intact and retry blocked audio on a later gesture.
 function unlockAudio(e){
  if(reading&&mobileDevice())return;
  if(!active||e.isTrusted===false||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  if(e.target.closest?.('.cn-header-tv,.cn-header-audio,#nc-radio,.nc-promo-play'))return;
  captureAudio();
  if(!audioChoice||(!muted&&audioPending)){audioChoice=true;setSound(false)}
 }
 document.addEventListener('click',unlockAudio,true);
 function play(automatic=false,desiredMute,forceRecreate=false){
  const ch=channels[Number(select.value)];if(!ch)return;
  document.dispatchEvent(new Event('nc:tv-start'));
  if(desiredMute===undefined&&!automatic){captureAudio();if(!audioChoice&&!(reading&&mobileDevice())){audioChoice=true;muted=false}}
  if(desiredMute!==undefined)muted=desiredMute;
  audioPending=true;
  if(ch[3]==='cm-music'){
   clearPlayer();
   const node=document.createElement('iframe');frame=node;node.title=ch[0]+' · Televisión en vivo';node.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';node.allowFullscreen=!mobileDevice();node.referrerPolicy='strict-origin-when-cross-origin';
   player=mountCineMateMusic(node,{muted,volume},state=>{if(frame!==node||!active)return;if(state.paused||state.ready===false)updatePlayback(false);else if(state.ready===true)updatePlayback(true);if(state.audioBlocked)audioPending=true;if(typeof state.muted==='boolean')captureAudio()});
   ready=true;screen.replaceChildren(node);active=true;updatePower();updateSound();updatePlayback(true);return;
  }
  if(!forceRecreate&&ready&&player&&frame&&typeof player.loadVideoById==='function'){try{applyAudio();player.loadVideoById(ch[3]);applyAudio();settleAudio();frame.title=ch[0]+' · Televisión en vivo';updatePower();updateSound();return}catch{}}
  clearPlayer();
  const node=document.createElement('iframe');frame=node;node.title=ch[0]+' · Televisión en vivo';const touch=mobileDevice();node.src='https://www.youtube-nocookie.com/embed/'+ch[3]+'?autoplay=1&playsinline=1&fs=0&enablejsapi=1&origin='+encodeURIComponent(location.origin)+(touch?'&controls=0&disablekb=1':'')+(muted?'&mute=1':'&mute=0');node.allow=touch?"autoplay; encrypted-media; fullscreen 'none'":"autoplay; encrypted-media; picture-in-picture; fullscreen";node.allowFullscreen=!touch;node.referrerPolicy='strict-origin-when-cross-origin';screen.replaceChildren(node);active=true;updatePower();updateSound();updatePlayback(true);
  void youtubeAPI().then(YT=>{if(!YT||!active||frame!==node)return;try{player=new YT.Player(node,{events:{onReady:e=>{if(frame!==node)return;player=e.target;ready=true;applyAudio();settleAudio()},onStateChange:e=>{if(frame!==node||!ready)return;if(e.data===1){if(audioPending){applyAudio();settleAudio()}else captureAudio();updatePlayback(true)}else if(e.data===2||e.data===0||e.data===-1)updatePlayback(false)},onAutoplayBlocked:()=>{if(frame===node){audioPending=true;updatePlayback(false);soundText.textContent='Tocá reproducir'}}}})}catch{}});
 }
 function stop(){captureAudio();active=false;clearPlayer();updatePlayback(false);if(expanded())closeExpanded();const label=document.createElement('span');label.textContent='Televisión en pausa';screen.replaceChildren(label);updatePower();updateSound()}
 button.onclick=()=>active?stop():play();select.onchange=()=>play();
 const step=delta=>{select.value=String(stepChannel(Number(select.value),delta,channels.length));play()};
 previous.onclick=()=>step(-1);next.onclick=()=>step(1);
 document.addEventListener('nc:radio-start',stop);
 function layout(){
  raf=0;const mobile=mobileDevice();syncTouchChrome(mobile);syncMiniMode(mobile);
  if(!reading||!currentMain||expanded())return;
  if(mobile){panel.classList.remove('cn-tv-gap-visible');document.body.style.removeProperty('--cn-mobile-tv-height');return}
  document.body.style.removeProperty('--cn-mobile-tv-height');
  const article=currentMain.querySelector('article'),sidebar=currentMain.querySelector('.right-sidebar');
  const slot=article&&sidebar?articleTVSlot(article.getBoundingClientRect(),sidebar.getBoundingClientRect(),currentMain.getBoundingClientRect(),{width:document.documentElement.clientWidth,height:window.innerHeight,cardHeight:panel.classList.contains('cn-tv-gap-visible')?panel.offsetHeight:0}):null;
  panel.classList.toggle('cn-tv-gap-visible',!!slot);
  if(slot){panel.style.setProperty('--tv-gap-left',slot.left+'px');panel.style.setProperty('--tv-gap-top',slot.top+'px');panel.style.setProperty('--tv-gap-width',slot.width+'px')}
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(layout)}
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
 function sync(){
  const next=document.querySelector('main.article-layout'),wasReading=reading,articleChanged=next!==currentMain;
  reading=!!next;document.body.classList.toggle('cn-reading',reading);
  if(next!==currentMain&&expanded())closeExpanded();syncTouchChrome(mobileDevice());
  if(next!==currentMain){observer?.disconnect();currentMain=next;if(next){observer?.observe(next);const a=next.querySelector('article'),s=next.querySelector('.right-sidebar');if(a)observer?.observe(a);if(s)observer?.observe(s)}}
  // Silence once on entering reading mode; preserve the reader's subsequent
  // sound choice and the same iframe across article-to-article navigation.
  // Never override a user's sound choice when opening a story or rotating.
  if(!wasReading&&reading&&active&&!mobileDevice()&&!audioChoice){captureAudio();if(!audioChoice)setSound(true)}
  syncMiniMode(mobileDevice(),articleChanged);
  if(reading){layout();schedule()}else{panel.classList.remove('cn-tv-gap-visible');document.body.classList.remove('cn-mobile-reading');document.body.style.removeProperty('--cn-mobile-tv-height')}
 }
 const panelObserver=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(reading&&mobileDevice()&&!expanded())schedule()}):null;
 panelObserver?.observe(panel);
 syncMounted=sync;window.addEventListener('resize',schedule,{passive:true});window.addEventListener('orientationchange',()=>{if(mobileDevice()&&document.fullscreenElement===panel)closeExpanded();schedule()},{passive:true});window.visualViewport?.addEventListener('resize',schedule,{passive:true});window.addEventListener('scroll',schedule,{passive:true});
 sync();play(true);
}
