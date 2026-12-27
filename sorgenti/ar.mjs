import{pg,shot,br,srv}from'./shot.mjs';import fs from'fs';
const T0=Date.now();await pg.evaluate(()=>{game.stop();xrd.position.set(.3,1.6,.4)});
console.log('menu',await pg.evaluate(()=>[...document.querySelectorAll('.go>button')].map(b=>b.textContent+(b.hidden?' [nascosto]':'')+(b.disabled?' [off]':'')).join(' | ')));
await pg.evaluate(()=>document.getElementById('ar').click());await pg.waitForTimeout(700);await pg.evaluate(()=>game.R.setAnimationLoop(game.frame));
await pg.waitForFunction(()=>game.mode==='xr'&&Math.abs(game.rig.position.z)>.01,null,{timeout:20000});
const st=()=>pg.evaluate(()=>JSON.stringify({ar:game.ar,w:game.world.position.toArray().map(v=>+v.toFixed(3)),ry:+game.world.rotation.y.toFixed(2),room:game.scene.children[0].children[0].visible,mode:game.R.xr.getSession()?.environmentBlendMode}));
console.log('ar',await st());
const r=await pg.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),V=game.cam.position.constructor,Q=game.cam.quaternion.constructor,rig=game.rig,c=xrd.controllers.right,L=[];
 const put=(p,look)=>{const m=new game.scene.matrix.constructor().lookAt(p,look,new V(0,1,0)),q=new Q().setFromRotationMatrix(m);const l=rig.worldToLocal(p.clone());q.premultiply(rig.quaternion.clone().invert());c.position.set(l.x,l.y,l.z);c.quaternion.set(q.x,q.y,q.z,q.w)};
 const at=(x,y,z)=>game.table.localToWorld(new V(x,y,z)),tr=v=>c.updateButtonValue('trigger',v);
 // sposta afferrando una maniglia
 let a=at(.5,.3,.72),t=at(.5,-.03,.549);put(a,t);await w(350);tr(1);await w(350);put(a.clone().add(new V(.03,0,0)),t.clone().add(new V(.03,0,0)));await w(250);put(a.clone().add(new V(.2,0,-.1)),t.clone().add(new V(.2,0,-.1)));await w(350);tr(0);await w(250);L.push('spostato '+game.world.position.toArray().map(v=>v.toFixed(2)));
 // pulsanti: misura e appoggio
 const press=async i=>{const B=.44,x=((40+(i+.45)*207)/1100-.5)*B,g=game.table.children.find(o=>o.children?.some(m=>m.geometry?.parameters?.width===B)),b=g.localToWorld(new V(x,.5*.2-410/500*.2,0)),f=g.localToWorld(new V(x,.0,.4));put(f,b);await w(350);tr(1);await w(250);tr(0);await w(250)};
 await press(2);L.push('misura '+game.ar);await press(3);L.push('appoggio '+game.ar+' y '+game.world.position.y.toFixed(3));
 // tiro con campo ridotto
 const p=game.M.s.f[6];a=at(p.x-.05,.22,.25);t=at(p.x,.02,p.z);put(a,t);await w(350);tr(1);await w(350);put(a.clone().add(new V(-.1,0,0)),t.clone().add(new V(-.1,0,0)));await w(350);tr(0);await w(300);L.push('tiro '+game.M.phase+' '+game.M.msg+' tocco '+JSON.stringify(game.M.s.shot));return L});
console.log(r.join('\n'));
// tavolo vero simulato, 1.4 x 0.8 m ruotato, alto 0.72
console.log('aggancio',await pg.evaluate(()=>new Promise(res=>{const s=game.R.xr.getSession();const f=game.R.xr.getFrame,M=game.scene.matrix.constructor,V=game.cam.position.constructor;const m=new M().makeRotationY(.5).setPosition(.4,.72,-.6);game.R.xr.getFrame=()=>({getPose:()=>({transform:{matrix:m.elements}})});game.planes=[{orientation:'horizontal',semanticLabel:'table',planeSpace:{},polygon:[{x:-.7,z:-.4},{x:.7,z:-.4},{x:.7,z:.4},{x:-.7,z:.4}]}];const ok=game.snap();game.R.xr.getFrame=f;res(ok+' '+game.ar)})),await st());
// immagine dall'occhio con sfondo che imita la stanza vera
for(const[n,l]of[['ar_legs',true],['ar_top',false]]){const d=await pg.evaluate(l=>{const g=game;g.stop();g.R.xr.enabled=false;if(l!==g.ar[1]){g.R.xr.getSession}g.R.setRenderTarget(null);const b=document.createElement('canvas');b.width=1280;b.height=760;const x=b.getContext('2d');const p=g.world.position;g.cam.aspect=1280/760;g.cam.fov=60;g.cam.updateProjectionMatrix();g.rig.position.set(0,0,0);g.rig.quaternion.identity();g.cam.position.set(p.x+.9,1.65,p.z+1.25);g.cam.lookAt(p.x,.7,p.z);g.R.shadowMap.needsUpdate=true;g.R.render(g.scene,g.cam);const gr=x.createLinearGradient(0,0,0,760);gr.addColorStop(0,'#b9b4aa');gr.addColorStop(.3,'#a9a49a');gr.addColorStop(.31,'#8d8272');gr.addColorStop(1,'#a89a86');x.fillStyle=gr;x.fillRect(0,0,1280,760);x.drawImage(g.R.domElement,0,0,1280,760);g.R.xr.enabled=true;return b.toDataURL('image/jpeg',.9)},l);fs.writeFileSync(`shots/${n}.jpg`,Buffer.from(d.split(',')[1],'base64'));break}
await pg.evaluate(()=>game.R.xr.getSession()?.end());await pg.waitForTimeout(400);console.log('fine',await st(),(Date.now()-T0)/1000+'s');
await br.close();srv.close();
