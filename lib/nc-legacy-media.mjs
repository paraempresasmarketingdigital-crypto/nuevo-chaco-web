const origins=['https://diariodigitalnuevochaco.netlify.app','https://nuevochacodiariodigital.netlify.app'];
export const validKey=k=>/^[a-f0-9]{32}\.webp$/.test(k||'');
export function isWebp(bytes){const b=new Uint8Array(bytes);return b.length>=12&&b.length<=5*1024*1024&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP';}
export async function retrieveLegacy(key,fetcher=fetch){
 if(!validKey(key))throw Error('Clave inválida');const failures=[];
 for(const host of origins){try{const r=await fetcher(host+'/.netlify/functions/media?key='+key,{redirect:'error',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('HTTP '+r.status);const length=Number(r.headers.get('content-length')||0);if(length>5*1024*1024)throw Error('Imagen demasiado grande');const b=await r.arrayBuffer();if(!isWebp(b))throw Error('El origen no entregó WebP');return b;}catch(e){failures.push(host+': '+e.message);}}
 throw Error('No se recuperó la fotografía: '+failures.join('; '));
}
export async function legacyResponse(ctx,key){if(!validKey(key))return new Response('Imagen inválida',{status:400});const headers={'Content-Type':'image/webp','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'};try{if(ctx.env.ASSETS){const r=await ctx.env.ASSETS.fetch(new Request(new URL('/images/legacy/'+key,ctx.request.url)));if(r.ok&&r.headers.get('content-type')?.includes('image/webp')){const b=await r.arrayBuffer();if(isWebp(b))return new Response(b,{headers});}}}catch{}try{return new Response(await retrieveLegacy(key),{headers});}catch{return new Response('No se pudo recuperar la fotografía original',{status:502,headers:{'Cache-Control':'no-store'}});}}
