from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import json,base64,re,posixpath
root=Path('public'); snap=json.loads((root/'data/list.json').read_text()); raw=json.loads((root/'data/site.json').read_text()); mp3=base64.b64encode((root/'audio/nuevo-chaco-apertura.mp3').read_bytes()).decode(); fake='https://offline.example'
def uri(data,mime):return 'data:'+mime+';base64,'+base64.b64encode(data).decode()
def html_file(file):
 html=BeautifulSoup(file.read_text(),'html.parser')
 for s in html.select('script[src],link[rel=stylesheet],link[rel=icon]'):s.decompose()
 for im in html.select('img'):
  src=im.get('src','');p=root/urlsplit(src).path.lstrip('/')
  if not p.is_file():p=root/'images/placeholder.svg'
  im['src']=uri(p.read_bytes(),{'png':'image/png','svg':'image/svg+xml','webp':'image/webp'}.get(p.suffix[1:],'image/svg+xml'))
 return str(html)
files={'/':html_file(root/'index.html')}
for a in raw['articles']:
 f=root/'noticias'/a['slug']/'index.html'
 if f.exists():files['/noticias/'+a['slug']+'/']=html_file(f)
for f in ['cuenta','admin','comunidad','clasificados','noticia','contacto','publicidad']:
 files['/'+f+'.html']=html_file(root/(f+'.html'));files['/'+f]=files['/'+f+'.html']
files['/admin/']=files['/admin']
# Use actual ESM graph, translating relative module resolution for an about:blank fixture.
cache={}
def module(name):
 if name in cache:return cache[name]
 s=(root/name).read_text()
 def imp(m):
  ref=m[2].split('?')[0];p=ref.lstrip('/') if ref.startswith('/') else posixpath.normpath(posixpath.join(posixpath.dirname(name),ref));return m[1]+module(p)+m[3]
 s=re.sub(r"(from\s+['\"])([^'\"]+)(['\"])",imp,s)
 s=re.sub(r'\blocation\.(origin|href|pathname|search|reload)',r'window.testLocation.\1',s)
 if name.endswith('/navigation.js'):s=s.replace("import('./'+modules[type]+'.js?v=nc8')","import(window.testModules[modules[type]])");s=s.replace("import('./site.js?v=nc8')","import(window.testModules.site)")
 if name.endswith('/radio.js'):s=s.replace("intro.src='/audio/nuevo-chaco-apertura.mp3'","intro.src=window.testMp3")
 if name.endswith('/media-url.mjs'):s=s.replace('globalThis.window.testLocation','window.testLocation')
 cache[name]=uri(s.encode(),'application/javascript');return cache[name]
mods={k:module('js/continuous/'+k+'.js') for k in ['site','live-article','article','community','classifieds','contact','account']}
main=module('js/common.js'); admin=module('js/admin.js'); css=(root/'css/style.css').read_text().split('\n',1)[1].replace("url('/images/radio-microfono.svg')",f"url('{uri((root/'images/radio-microfono.svg').read_bytes(),'image/svg+xml')}')")
fixture='''(d)=>{const [snap,raw,files,mods,mp3]=d;window.testLocation=new URL('https://offline.example/');window.testModules=mods;window.testMp3='data:audio/mpeg;base64,'+mp3;const local=new Map(),session=new Map();for(const [key,store] of [['localStorage',local],['sessionStorage',session]])Object.defineProperty(window,key,{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},configurable:true});let state={};Object.defineProperty(window,'history',{value:{get state(){return state},replaceState(s,_,u){state=s},pushState(s,_,u){state=s;window.testLocation=new URL(u,window.testLocation.origin)},scrollRestoration:'manual'},configurable:true});window.fetch=async (u,opt)=>{const url=new URL(String(u),window.testLocation.origin),p=url.pathname;if(p==='/data/list.json')return Response.json(snap);if(p==='/api/news')return Response.json({ok:true,data:raw});if(p==='/api/banners')return Response.json({ok:true,data:[]});if(p==='/api/weather')return Response.json({ok:true,temperature:34,humidity:44,condition:'Parcialmente nublado',validAt:'2026-11-30T17:00:00Z'});if(p==='/api/radio')return Response.json({ok:true,data:{enabled:true,interval:25,tracks:[{id:'track123456',fileId:'drive123456',kind:'random',name:'Prueba',size:atob(mp3).length}]}});if(p==='/api/radio-block'){let bytes=atob(mp3),start=Number(url.searchParams.get('start')),part=bytes.slice(start,start+2097152);return Response.json({ok:true,data:{base64:btoa(part),total:bytes.length,siguiente:start+part.length}})}if(p==='/api/v1')return Response.json({ok:true,data:[]});if(files[p])return new Response(files[p],{headers:{'content-type':'text/html'}});return new Response('',{status:404})}}'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=user-gesture-required'])
 for w,h in [(1365,980),(1024,800),(390,844)]:
  page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='reduce' if w==1365 else 'no-preference');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  html=BeautifulSoup(files['/'],'html.parser');base=html.new_tag('base',href=fake+'/');html.head.insert(0,base);st=html.new_tag('style');st.string=css;html.head.append(st);page.set_content(str(html),wait_until='domcontentloaded');page.evaluate(fixture,[snap,raw,files,mods,mp3]);page.evaluate('(url)=>import(url).then(()=>true)',main);page.wait_for_selector('.nc-ticker-group a[href^="/noticias/"]');page.wait_for_timeout(800)
  boxes=page.evaluate('''()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return {width:innerWidth,scroll:document.documentElement.scrollWidth,headerBottom:r('.site-header').bottom,leadTop:r('.lead-card').top,copyTop:r('.lead-copy').top,imageBottom:r('.lead-card img').bottom,tickerRight:r('.nc-ticker-pause').right,overflow:getComputedStyle(document.querySelector('.nc-ticker-window')).overflowX,anim:document.querySelector('.nc-ticker-track').getAnimations().length}}''');print(w,boxes,flush=True);assert boxes['scroll']<=w+1 and boxes['headerBottom']<=boxes['leadTop'] and boxes['copyTop']>=boxes['imageBottom']-1 and boxes['tickerRight']<=w and boxes['overflow'] in ['clip','hidden'] and boxes['anim']
  before=page.locator('.nc-ticker-track').evaluate('(e)=>getComputedStyle(e).transform');page.wait_for_timeout(400);assert before!=page.locator('.nc-ticker-track').evaluate('(e)=>getComputedStyle(e).transform');page.locator('.nc-ticker-pause').click();page.wait_for_timeout(150);before=page.locator('.nc-ticker-track').evaluate('(e)=>getComputedStyle(e).transform');page.wait_for_timeout(250);assert before==page.locator('.nc-ticker-track').evaluate('(e)=>getComputedStyle(e).transform');page.locator('.nc-ticker-pause').click();page.wait_for_timeout(300)
  # Offline image placeholders only, real layout and module graph.
  page.screenshot(path=f'/tmp/nc8-full-{w}.png');page.evaluate('window.savedRadio=document.querySelector("#nc-radio audio");window.savedTicker=document.querySelector(".nc-ticker-track")');
  if page.locator('#nc-radio audio').evaluate('(a)=>a.paused'):page.locator('.nc-play').click()
  page.wait_for_function('()=>{const a=document.querySelector("#nc-radio audio");return a.src.startsWith("blob:")&&!a.paused}',timeout=10000)
  page.locator('.lead-card').click();page.wait_for_selector('.article-title');assert page.evaluate('window.savedRadio===document.querySelector("#nc-radio audio")&&window.savedTicker===document.querySelector(".nc-ticker-track")&&!window.savedRadio.paused');page.locator('.back').click();page.wait_for_selector('.lead-card');assert page.evaluate('window.savedRadio===document.querySelector("#nc-radio audio")&&!window.savedRadio.paused');assert not errors,errors;print('navigation+audio+pause OK',w,flush=True);page.close()
 b.close()
