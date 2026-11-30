import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
const code=fs.readFileSync(new URL('../APPS_SCRIPT/Code.gs',import.meta.url),'utf8')+'\n'+fs.readFileSync(new URL('../APPS_SCRIPT/RadioNuevoChaco.gs',import.meta.url),'utf8');
function fakeEnv(){
 let k=0;const data={};const props={NC_SPREADSHEET_ID:'s',NC_PEPPER:'secret',NC_TOKEN_SECRET:'token',NC_EXPORT_KEY:'export'};
 const headers={Messages:['id','fromId','toId','body','createdAt','readAt'],Settings:['key','value'],Categories:['id','name','slug','enabled','sort'],Banners:['id','placement','title','image','url','enabled','startAt','endAt','cta'],Versions:['id','articleId'],Comments:['id','articleId'],Radio:['id','name','kind','fileId','enabled','size','createdAt','updatedAt'],Articles:['id','slug','title','subtitle','body','image','imageAlt','category','authorId','authorName','status','featured','sourceName','sourceUrl','showSource','origin','importedAt','publishedAt','expiresAt','permanent','createdAt','updatedAt','updatedBy','version','seoDescription','videoUrl'],Feeds:['id','name','url','enabled','limitPerDay','lastRun','lastError','lastCount'],Classifieds:['id','title','description','category','location','price','phone','image','userId','userName','status','createdAt','expiresAt','featured'],Community:['id','title','body','userId','userName','status','createdAt','modBy','image'],Audit:['id','actorId','action','entityType','entityId','details','at']};
 for(const [s,h]of Object.entries(headers))data[s]=[h];
 function sheet(name){const rows=data[name];if(!rows)throw Error('sheet '+name);return {getDataRange(){return {getValues(){return rows;}}},appendRow(arr){rows.push([...arr]);},getRange(r,c,_rs,n){return {setValues(values){rows[r-1]=values[0].slice(0,n);}}},deleteRow(r){rows.splice(r-1,1);}};}
 const ctx={LockService:{getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})},console,Logger:{log:()=>{}},Math,Date,JSON,SpreadsheetApp:{openById(){return{getSheetByName:sheet};}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||'',setProperty:(k,v)=>props[k]=v})},Utilities:{getUuid:()=>`00000000-0000-0000-0000-${String(++k).padStart(12,'0')}`,formatDate:d=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)},UrlFetchApp:{fetch:()=>{throw Error('network not mocked')}}};
 vm.createContext(ctx);vm.runInContext(code+'\n;globalThis.testing={importFeeds,expireItems,parseFeed,rows,put,route,classifyRSS,feedPublishSelected,classifiedCreate,communityCreate};',ctx);
 return {ctx,data,props};
}
test('RSS: cuota de 2 noticias/día, sin duplicados y con vencimiento de 72 h',()=>{
 const e=fakeEnv();e.data.Feeds.push(['medio','Medio Ejemplo','https://example.com/rss',true,2,'','',0]);
 e.ctx.mockItems=[{title:'Primera noticia que ya existe',link:'https://example.com/1',summary:'Texto inicial',image:'',date:''},{title:'Segunda noticia publicada hoy',link:'https://example.com/2',summary:'Texto dos',image:'',date:''},{title:'Tercera noticia no debe entrar',link:'https://example.com/3',summary:'Texto tres',image:'',date:''}];
 vm.runInContext('parseFeed = () => mockItems',e.ctx);
 const first=e.ctx.testing.importFeeds();assert.equal(first.added,2);
 const articles=e.ctx.testing.rows('Articles');assert.equal(articles.length,2);
 assert.ok(articles.every(x=>x.origin==='rss'&&x.status==='published'));
 const hours=(Date.parse(articles[0].expiresAt)-Date.parse(articles[0].importedAt))/3600000;
 assert.ok(Math.abs(hours-72)<0.001);
 const second=e.ctx.testing.importFeeds();assert.equal(second.added,0);assert.equal(e.ctx.testing.rows('Articles').length,2);
 const item=e.ctx.testing.rows('Articles')[0];item.expiresAt='2020-01-01T00:00:00.000Z';e.ctx.testing.put('Articles',item);
 assert.equal(e.ctx.testing.expireItems(),1);
 assert.equal(e.ctx.testing.rows('Articles').find(x=>x.id===item.id).status,'archived');
});
test('RSS incompleto: estado de error y aislamiento de otras fuentes',()=>{
 const e=fakeEnv();e.data.Feeds.push(['fail','Falla','https://example.com/a',true,2,'','',0]);e.data.Feeds.push(['ok','Operativa','https://example.com/b',true,2,'','',0]);
 e.ctx.mockItems=[{title:'Titular permitido de ejemplo',link:'https://example.com/story',summary:'Resumen',image:'',date:''}];
 vm.runInContext("parseFeed = url => {if(url.includes('/a'))throw new Error('HTTP 403');return mockItems;}",e.ctx);
 const x=e.ctx.testing.importFeeds();assert.equal(x.added,1);assert.equal(x.results[0].ok,false);assert.equal(x.results[1].ok,true);
});
test('Permisos: periodista no puede alterar usuarios ni anuncios',()=>{
 const e=fakeEnv(),journalist={id:'j',role:'journalist',name:'Prueba'};
 assert.throws(()=>e.ctx.testing.route({action:'userSave',item:{}},journalist),/administrador/);
 assert.throws(()=>e.ctx.testing.route({action:'bannerSave',item:{}},journalist),/administrador/);
});

test('RSS: selección editorial manual publica y clasifica, con vencimiento y bloqueo de duplicados',()=>{
 const e=fakeEnv(),editor={id:'editor',role:'journalist',name:'Periodista'};
 e.data.Feeds.push(['medio','Medio Ejemplo','https://example.com/rss',true,2,'','',0]);
 e.ctx.mockItems=[{title:'Noticia local de ejemplo',link:'https://example.com/1',summary:'Descripción',image:'https://example.com/foto.jpg',date:'',category:'Actualidad'},{title:'Investigación policial de ejemplo',link:'https://example.com/2',summary:'Resumen policial',image:'',date:'',category:'Policiales'}];
 vm.runInContext('parseFeed = () => mockItems',e.ctx);
 const r=e.ctx.testing.feedPublishSelected({id:'medio',links:['https://example.com/1','https://example.com/2']},editor);
 assert.equal(r.added,2);assert.equal(e.ctx.testing.rows('Articles')[0].category,'Actualidad');
 assert.equal(e.ctx.testing.rows('Articles')[1].category,'Policiales');
 assert.equal(e.ctx.testing.rows('Articles')[0].status,'published');
 assert.equal(e.ctx.testing.feedPublishSelected({id:'medio',links:['https://example.com/1']},editor).duplicates,1);
});
test('Clasificados: personal editorial publica directo, lector va a moderación',()=>{
 const e=fakeEnv();vm.runInContext('rate = () => {}',e.ctx);
 const p={title:'Servicio de ejemplo',description:'Descripción suficiente para publicar',category:'Servicios',phone:'000',location:'Resistencia'};
 const a=e.ctx.testing.classifiedCreate(p,{id:'admin',role:'admin1',name:'Administrador'});
 assert.equal(a.published,true);assert.equal(e.ctx.testing.rows('Classifieds')[0].status,'approved');
 const b=e.ctx.testing.classifiedCreate(p,{id:'lector',role:'reader',name:'Lector'});
 assert.equal(b.pending,true);assert.equal(e.ctx.testing.rows('Classifieds')[1].status,'pending');
});
test('Comunidad: solo texto y revisión según rol',()=>{
 const e=fakeEnv();vm.runInContext('rate = () => {}',e.ctx);
 const p={title:'Historia compartida',body:'Contenido suficiente de la comunidad',image:'https://example.com/foto.webp'};
 assert.equal(e.ctx.testing.communityCreate(p,{id:'lector',role:'reader',name:'Lector'}).pending,true);
 assert.equal(e.ctx.testing.rows('Community')[0].image,'');assert.throws(()=>e.ctx.testing.route({action:'communityImageUpload'},{id:'lector',role:'reader'}),/texto/);
 assert.equal(e.ctx.testing.communityCreate(p,{id:'editor',role:'admin2',name:'Administrador'}).published,true);
});
test('Categorías: noticias no identificadas se dirigen a Actualidad',()=>{
 const e=fakeEnv();assert.equal(e.ctx.testing.classifyRSS('','Noticia genérica sin etiquetas'),'Actualidad');
 assert.equal(e.ctx.testing.classifyRSS('Policiales','Operativo en el norte'),'Policiales');
});

test('Lectura pública: borradores y archivadas excluidos, permanentes conservadas, sin datos privados',()=>{
 const e=fakeEnv();const t=e.ctx.testing;const base={title:'Noticia',body:'Texto',authorId:'privado',publishedAt:new Date().toISOString(),status:'published'};
 t.put('Articles',{...base,id:'publica',slug:'publica'});t.put('Articles',{...base,id:'borrador',slug:'borrador',status:'draft'});t.put('Articles',{...base,id:'archivada',slug:'archivada',status:'archived'});t.put('Articles',{...base,id:'caduca',slug:'caduca',expiresAt:'2020-01-01'});t.put('Articles',{...base,id:'permanente',slug:'permanente',expiresAt:'2020-01-01',permanent:true});
 t.put('Settings',{key:'facebookUrl',value:'https://www.facebook.com/nuevochaco'},'key');t.put('Settings',{key:'privateToken',value:'secret'},'key');
 const index=t.route({action:'publicIndex'},null);assert.deepEqual(Array.from(index.articles,x=>x.id).sort(),['permanente','publica']);assert.equal(index.settings.privateToken,undefined);assert.equal(index.articles[0].authorId,undefined);assert.equal(t.route({action:'publicArticle',slug:'publica'},null).body,'Texto');assert.throws(()=>t.route({action:'publicArticle',slug:'borrador'},null),/no está disponible/);
});
test('Lectura pública de banners: solo activos, última imagen por ubicación',()=>{const e=fakeEnv(),t=e.ctx.testing;t.put('Banners',{id:'1',placement:'cabecera',enabled:true,image:'https://example.com/a.jpg'});t.put('Banners',{id:'2',placement:'cabecera',enabled:true,image:'https://example.com/b.jpg'});t.put('Banners',{id:'3',placement:'lateral',enabled:false,image:'https://example.com/c.jpg'});const x=t.route({action:'publicBanners'},null);assert.equal(x.length,1);assert.equal(x[0].image,'https://example.com/b.jpg');});
test('Permisos de publicación y borrado permanente; no se elimina una noticia publicada',()=>{const e=fakeEnv(),t=e.ctx.testing;assert.throws(()=>t.route({action:'publicationRetry'},null));assert.throws(()=>t.route({action:'articleDeletePermanent',id:'a'},{id:'j',role:'journalist'}),/superwebmaster/);t.put('Articles',{id:'a',slug:'a',title:'Prueba',status:'published'});assert.throws(()=>t.route({action:'articleDeletePermanent',id:'a'},{id:'a',role:'admin1'}),/Archivá/);t.put('Articles',{id:'a',slug:'a',title:'Prueba',status:'archived'});assert.equal(t.route({action:'articleDeletePermanent',id:'a'},{id:'a',role:'admin1'}).deleted,true);assert.equal(t.rows('Articles').length,0);});
test('Ruta radio: catálogo integrado y protección de administración',()=>{const e=fakeEnv(),t=e.ctx.testing;assert.equal(t.route({action:'publicRadio'},null).interval,25);assert.throws(()=>t.route({action:'radioSync'},{id:'j',role:'journalist'}),/administrador/);});
test('Filas dispersas: editar no sobrescribe la fila vacía anterior',()=>{const e=fakeEnv(),t=e.ctx.testing;e.data.Articles.push([],['a','slug','Titulo']);const item=t.rows('Articles')[0];assert.equal(item.__row,3);item.title='Editado';t.put('Articles',item);assert.equal(e.data.Articles[2][2],'Editado');assert.equal(e.data.Articles[1].length,0);});

test('Comunidad: se ocultan publicaciones vencidas y se conservan las recientes',()=>{const e=fakeEnv(),t=e.ctx.testing;t.put('Community',{id:'a',status:'approved',createdAt:new Date().toISOString()});t.put('Community',{id:'b',status:'approved',createdAt:'2020-01-01T00:00:00Z'});assert.deepEqual(Array.from(t.route({action:'publicCommunity'},null),x=>x.id),['a']);});
test('Configuración pública: enlaces sociales y permanencia de noticia',()=>{const e=fakeEnv(),t=e.ctx.testing;t.route({action:'settingsSave',item:{facebookUrl:'https://example.com/social'}},{id:'a',role:'admin1'});t.put('Articles',{id:'a',slug:'a',title:'Permanente',status:'published',permanent:true,expiresAt:'2020-01-01'});const r=t.route({action:'publicIndex'},null);assert.equal(r.settings.facebookUrl,'https://example.com/social');assert.equal(r.articles[0].permanent,true);});
