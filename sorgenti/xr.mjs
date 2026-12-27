// partita in VR simulata: presa col grilletto, colpo diretto col dito, portiere, lavagnetta, turno del computer
import{pg,shot,br,srv,which}from'./shot.mjs';
const hand=which==='hand';
await pg.evaluate(h=>{game.stop();if(h)xrd.primaryInputMode='hand';xrd.position.set(.3,1.55,.4)},hand);
await pg.evaluate(()=>document.getElementById('vr').click());await pg.waitForTimeout(700);await pg.evaluate(()=>game.R.setAnimationLoop(game.frame));await pg.waitForTimeout(700);
console.log('mode',await pg.evaluate(()=>game.mode+' '+game.R.xr.isPresenting+' why:'+document.getElementById('why').textContent));
await pg.waitForFunction(()=>game.mode==='xr'&&Math.abs(game.rig.position.z)>.01,null,{timeout:30000});await pg.waitForTimeout(500);
const run=f=>pg.evaluate(f);
console.log('rig',await run(()=>JSON.stringify([game.rig.position.toArray(),game.world.position.y,game.R.xr.getCamera().matrixWorld.elements.slice(12,15)].map(x=>x))));
const res=await pg.evaluate(async hand=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),dev=()=>hand?xrd.hands.right:xrd.controllers.right,rig=game.rig,V=game.cam.position.constructor,Q=game.cam.quaternion.constructor,log=[];
  const put=(p,look)=>{const m=new game.scene.matrix.constructor().lookAt(p,look,new V(0,1,0)),q=new Q().setFromRotationMatrix(m);const iq=rig.quaternion.clone().invert();const l=rig.worldToLocal(p.clone());q.premultiply(iq);dev().position.set(l.x,l.y,l.z);dev().quaternion.set(q.x,q.y,q.z,q.w)};
  const sel=v=>hand?dev().updatePinchValue(v):dev().updateButtonValue('trigger',v);
  const at=(x,y,z)=>game.table.localToWorld(new V(x,y,z));const until=async(f,t=25000)=>{const e=Date.now()+t;while(!f()&&Date.now()<e)await w(50);return f()};
  // 1 fionda
  let p=game.M.s.f[6],s=at(p.x-.05,.22,.25),to=at(p.x,.02,p.z);put(s,to);await w(400);log.push('hover '+game.drags.map(d=>d.src?1:0));sel(1);await w(400);log.push('grab '+game.drags.map(d=>d.k));
  const s2=s.clone();s2.x-=.09;put(s2,to.clone().setX(to.x-.09));await w(400);window.__mid=1;log.push('msg before '+game.M.msg);sel(0);const mv=await until(()=>game.M.phase==='move',4000);log.push('shot '+mv+' '+JSON.stringify(game.M.s.shot));await until(()=>game.M.phase!=='move');log.push('settled '+game.M.msg+' side '+game.M.side);
  return log},hand);console.log(res.join('\n'));
if(!hand){const r2=await pg.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),V=game.cam.position.constructor,log=[],until=async(f,t=40000)=>{const e=Date.now()+t;while(!f()&&Date.now()<e)await w(50);return f()};
  if(game.M.side===1){const b=game.M.s.f.slice(7).map(p=>p.x+p.z).join();await until(()=>game.M.phase==='move');log.push('ai shot '+game.M.phase);await until(()=>game.M.phase==='aim'&&game.M.side===0,90000);log.push('back to me '+game.M.side+' '+game.M.msg)}
  // colpo diretto col dito
  const p=game.M.s.f[4],c=xrd.controllers.right,rig=game.rig,iq=rig.quaternion.clone().invert();const put=(x,y,z)=>{const l=rig.worldToLocal(game.table.localToWorld(new V(x,y,z)));c.position.set(l.x,l.y,l.z);c.quaternion.set(iq.x,iq.y,iq.z,iq.w)};
  put(p.x-.06,.02,p.z+.045);await w(300);let x=p.x-.06;const t0=performance.now();while(game.M.phase==='aim'&&x<p.x+.05){x=p.x-.06+(performance.now()-t0)/1000*.8;put(x,.02,p.z+.045);await new Promise(r=>game.R.xr.getSession().requestAnimationFrame(r))}
  await w(60);log.push('finger '+game.M.phase+' '+JSON.stringify(game.M.s.shot)+' v '+Math.hypot(p.vx,p.vz).toFixed(2));return log});console.log(r2.join('\n'))}
await pg.evaluate(()=>{xrd.position.set(xrd.position.x,1.5,xrd.position.z)});
const u=await pg.evaluate(async()=>{const s=game.R.xr.getSession();return await new Promise(r=>s.requestAnimationFrame(()=>setTimeout(()=>r(1),0)))});
await pg.screenshot({path:`shots/xr_${which}.png`,timeout:60000}).catch(e=>console.log('noshot'));
await pg.evaluate(()=>game.R.xr.getSession()?.end());await pg.waitForTimeout(500);console.log('after end',await run(()=>game.mode+' room '+game.scene.children[0].children[0].visible));
await br.close();srv.close();
