// prova a mani nude: mira col dito, stecca impugnata, maniglie, nessuno spostamento dalla cornice
import{pg,br,srv}from'./shot.mjs';import fs from'fs';
await pg.evaluate(()=>{game.stop();xrd.primaryInputMode='hand';xrd.position.set(.3,1.6,.4);localStorage.setItem('colpo-livello','0')});
await pg.evaluate(()=>{document.querySelector('#lv [data-l="0"]').click();document.getElementById('ar').click()});await pg.waitForTimeout(700);await pg.evaluate(()=>game.R.setAnimationLoop(game.frame));
await pg.waitForFunction(()=>game.mode==='xr'&&Math.abs(game.rig.position.z)>.01,null,{timeout:20000});await pg.waitForTimeout(400);
const out=await pg.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),V=game.cam.position.constructor,h=xrd.hands.right,L=[],raf=()=>new Promise(r=>game.R.xr.getSession().requestAnimationFrame(r));
 const ok=(n,c,x='')=>L.push((c?'OK   ':'FAIL ')+n+' '+x),D=()=>game.drags.find(d=>d.src?.hand&&d.src.handedness==='right'),J=n=>new V().setFromMatrixPosition(D().hand.joints[n].matrixWorld);
 xrd.hands.left.position.set(-.6,1.5,.3);h.quaternion.set(0,0,0,1);h.position.set(.2,1.3,-.1);await w(300);
 const tip=()=>J('index-finger-tip'),grip=()=>J('middle-finger-phalanx-proximal').add(J('thumb-phalanx-distal')).multiplyScalar(.5);
 const to=async(f,x,y,z)=>{for(let i=0;i<3;i++){const g=game.table.localToWorld(new V(x,y,z)),d=game.rig.worldToLocal(g).sub(game.rig.worldToLocal(f()));h.position.set(h.position.x+d.x,h.position.y+d.y,h.position.z+d.z);await raf();await raf()}};
 const dots=()=>game.table.children.find(o=>o.isInstancedMesh&&o.renderOrder===2).count,settle=async()=>{const e=Date.now()+20000;while(game.M.phase==='move'&&Date.now()<e)await w(50)};
 // il pugno simulato: la punta del medio finisce nel palmo
 const j=D().hand.joints,real=j['middle-finger-tip'],fake=real.clone();let fist=false;Object.defineProperty(fake,'matrixWorld',{get:()=>fist?j['middle-finger-metacarpal'].matrixWorld:real.matrixWorld});fake.visible=true;j['middle-finger-tip']=fake;
 // 1 mira: due posizioni del dito, due direzioni
 const p=game.M.s.f[6];await to(tip,p.x-.05,.1,p.z);await to(tip,p.x-.05,.012,p.z+.006);await w(700);let a=D().arm;ok('mira armata',a?.id===6,JSON.stringify(a));ok('puntini',dots()>5,dots());const z1=a?.z;
 window.__aim=true;await to(tip,p.x-.05,.012,p.z-.012);await w(700);a=D().arm;ok('la direzione segue il dito',a&&z1<0&&a.z>0,z1+' -> '+a?.z);const az=a?.z;
 // 2 schicchera un po' storta: parte lungo la linea mostrata
 {const x=h.position.x,z=h.position.z,t=performance.now();while(game.M.phase==='aim'&&performance.now()-t<250){const u=(performance.now()-t)/1000;h.position.set(x+u*.9,h.position.y,z+u*.15);await raf()}
 const s=game.M.s.shot,v=Math.hypot(p.vx,p.vz);ok('schicchera',game.M.phase==='move',JSON.stringify(s)+' v '+v.toFixed(2));await settle();ok('palla toccata',!['miss','foul'].includes(game.M.msg),game.M.msg)}
 // 3 pizzicare la cornice non sposta più nulla
 game.M.side=0;game.M.phase='aim';let q=game.world.position.clone();await to(tip,.05,.03,.47);await w(200);h.updatePinchValue(1);await w(300);h.position.set(h.position.x+.12,h.position.y,h.position.z);await w(300);h.updatePinchValue(0);await w(200);ok('cornice ferma',game.world.position.distanceTo(q)<1e-6);
 // 4 maniglia col pugno
 for(const scl of[1,.45]){if(scl!==1){while(game.ar[2]!==scl){game.press2()}}
 q=game.world.position.clone();await to(grip,.5,-.03,.549);await w(300);fist=true;await w(400);ok('maniglia presa '+scl,!!D().mv);const g0=grip();h.position.set(h.position.x+.02,h.position.y,h.position.z);await w(200);h.position.set(h.position.x+.13,h.position.y,h.position.z-.06);await w(400);
 const e=game.table.worldToLocal(grip());fist=false;await w(200);ok('il tavolo segue',game.world.position.distanceTo(q)>.1&&!D().mv,game.world.position.clone().sub(q).toArray().map(v=>v.toFixed(3))+' mano su '+e.toArray().map(v=>v.toFixed(2)));
 // 5 stecca con palla in area, turno avversario
 game.M.phase='aim';game.M.side=1;const b=game.M.s.b;b.x=-.5;b.z=.1;b.vx=b.vz=0;await raf();await raf();const k=game.M.s.f[0];await to(grip,k.x-.335,.019,k.z);fist=true;await w(250);ok('stecca presa '+scl,D().k===0,document.getElementById('s2').textContent);
 const z0=k.z,dir=z0>0?-1:1;h.position.set(h.position.x,h.position.y,h.position.z+dir*.04*scl);await w(300);ok('portiere segue',Math.abs(k.z-z0-dir*.044)<.012,z0.toFixed(3)+' '+(k.z-z0).toFixed(3));fist=false;await w(200);ok('stecca lasciata',D().k==null&&k.tz==null);await to(grip,.2,.4,.4);await w(3500);await settle();game.M.phase='aim';game.M.side=0}
 return L}).catch(e=>['FAIL '+e.stack]);console.log(out.join('\n'));
await br.close();srv.close();
