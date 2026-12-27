import{createRequire}from'module';import http from'http';import fs from'fs';import path from'path';
const{chromium}=createRequire('/opt/node22/lib/node_modules/')('playwright');
const root=path.resolve('game'),TH='/tmp/npm/x_three-0.180.0.tgz/package/',MT={'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url==='/'?'index.html':q.url.split('?')[0]);fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':MT[path.extname(f)]||'x'});r.end(b)})}).listen(0);
const which=process.argv[2]||'flat';
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const pg=await br.newPage({viewport:which==='phone'?{width:390,height:780}:{width:1280,height:760}});
pg.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall|swiftshader/i.test(m.text())&&console.log(m.type(),m.text().slice(0,300)));pg.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,500)));
await pg.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**',r=>r.fulfill({path:TH+r.request().url().split('three@0.180.0/')[1],contentType:'text/javascript'}));
await pg.route('https://fonts.googleapis.com/**',r=>r.continue());
if(['xr','hand','ar'].includes(which)){await pg.addInitScript({path:'/tmp/npm/x_iwer-2.10.0.tgz/package/build/iwer.min.js'});await pg.addInitScript(()=>{const I=window.IWER;const x=new I.XRDevice(I.metaQuest3);x.installRuntime({forceInstall:true});x.stereoEnabled=false;window.xrd=x})}
await pg.goto('http://localhost:'+srv.address().port+'/');await pg.waitForFunction(()=>window.game,null,{timeout:90000});
const shot=async(n,f)=>{const d=await pg.evaluate(f=>{const g=window.game;g.stop();if(f)new Function('g',f)(g);g.R.shadowMap.needsUpdate=true;g.R.render(g.scene,g.cam);return g.R.domElement.toDataURL('image/jpeg',.9)},f);fs.writeFileSync('shots/'+n+'.jpg',Buffer.from(d.split(',')[1],'base64'))};
export{pg,shot,br,srv,which};
