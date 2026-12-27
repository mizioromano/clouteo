import{pg,br,srv}from'./shot.mjs';
await pg.evaluate(()=>{game.stop();xrd.primaryInputMode='hand';xrd.position.set(.3,1.6,.4)});
await pg.evaluate(()=>document.getElementById('ar').click());await pg.waitForTimeout(700);await pg.evaluate(()=>game.R.setAnimationLoop(game.frame));
await pg.waitForFunction(()=>game.mode==='xr'&&Math.abs(game.rig.position.z)>.01,null,{timeout:20000});await pg.waitForTimeout(500);
console.log((await pg.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),V=game.cam.position.constructor,h=xrd.hands.right,L=[],raf=()=>new Promise(r=>game.R.xr.getSession().requestAnimationFrame(r));
 const D=()=>game.drags.find(d=>d.src?.hand&&d.src.handedness==='right');h.quaternion.set(0,0,0,1);h.position.set(.2,1.2,-.2);await w(400);
 L.push('mani '+game.drags.map(d=>!!d.src?.hand)+' giunti '+Object.keys(D().hand.joints).length);
 const tip=()=>game.table.worldToLocal(new V().setFromMatrixPosition(D().hand.joints['index-finger-tip'].matrixWorld));
 // porta la punta del dito in un punto del tavolo
 const to=async(x,y,z,n=3)=>{for(let i=0;i<n;i++){const t=tip(),d=game.rig.worldToLocal(game.table.localToWorld(new V(x,y,z))).sub(game.rig.worldToLocal(game.table.localToWorld(t)));h.position.set(h.position.x+d.x,h.position.y+d.y,h.position.z+d.z);await raf();await raf()}};
 const swipe=async(id,hold)=>{const p=game.M.s.f[id];await to(p.x-.07,.1,p.z);await to(p.x-.07,.012,p.z);await w(700);const d=D(),b=h.position.x;L.push('punta '+tip().toArray().map(v=>v.toFixed(3))+' fig '+p.x.toFixed(3)+','+p.z.toFixed(3)+' fase '+game.M.phase);const s0=d.start;if(hold){d.k=id;Object.defineProperty(d,'start',{configurable:true,get:()=>new V().setFromMatrixPosition(d.hand.joints.wrist.matrixWorld)})}const t0=performance.now();
  while(game.M.phase==='aim'&&performance.now()-t0<250){h.position.set(b+(performance.now()-t0)/1000*.9,h.position.y,h.position.z);await raf();}
  if(hold)Object.defineProperty(d,'start',{configurable:true,writable:true,value:s0});
  const p2=game.M.s.f[id];L.push((hold?'schicchera col pollice':'colpo col dito')+': '+game.M.phase+' '+JSON.stringify(game.M.s.shot)+' v '+Math.hypot(p2.vx,p2.vz).toFixed(2)+' presa '+d.k)};
 await swipe(6,false);while(game.M.phase==='move')await w(50);await to(0,.4,.4);document.getElementById('flat').onclick.call;game.M.side=0;game.M.phase='aim';L.push('turno '+game.M.phase+game.M.side+game.M.msg);await swipe(3,true);D().k=null;
 // sposta il campo col pizzico
 while(game.M.phase==='move')await w(100);await to(.2,.03,.47);await w(300);const a=game.world.position.clone();h.updatePinchValue(1);await w(400);L.push('cornice presa '+!!D().mv);h.position.set(h.position.x+.15,h.position.y,h.position.z);await w(300);h.updatePinchValue(0);await w(300);L.push('campo spostato di '+game.world.position.clone().sub(a).toArray().map(v=>v.toFixed(2)));
 let occ=[];D().hand.traverse(o=>o.isSkinnedMesh&&occ.push(o.material.colorWrite===false&&o.renderOrder));L.push('mano virtuale solo sagoma: '+occ);return L})).join('\n'));
await br.close();srv.close();
