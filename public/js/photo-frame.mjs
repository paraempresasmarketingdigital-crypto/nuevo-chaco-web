// Editorial framing is stored as an optional URL fragment. No change to the sheet or original image.
const marker=/(?:#|&)nc-frame=(cover|contain),(\d{1,3}),(\d{1,3})$/;
const clamp=n=>Math.min(100,Math.max(0,Math.round(Number(n)||0)));
export const defaultFrame=()=>({mode:'cover',x:50,y:50});
export function readFrame(value){const m=String(value||'').includes('#')?String(value||'').match(marker):null;return m?{mode:m[1],x:clamp(m[2]),y:clamp(m[3])}:defaultFrame();}
export function stripFrame(value){const url=String(value||'');return url.includes('#')?url.replace(marker,''):url;}
export function withFrame(value,frame){const url=stripFrame(value);if(!url)return url;const mode=frame.mode==='contain'?'contain':'cover',x=clamp(frame.x),y=clamp(frame.y);return mode==='cover'&&x===50&&y===50?url:url+(url.includes('#')?'&':'#')+`nc-frame=${mode},${x},${y}`;}
export function frameStyle(frame){return `object-fit:${frame.mode==='contain'?'contain':'cover'};object-position:${clamp(frame.x)}% ${clamp(frame.y)}%`}
