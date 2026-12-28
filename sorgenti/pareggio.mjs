// Nel gioco vero, in realtà aumentata simulata: sotto 0 a 1, Aurora pareggia. Conta i suoni e controlla che si riparta.
import{pg,br,srv}from'./shot.mjs';
await pg.evaluate(()=>{game.stop();xrd.primaryInputMode='hand';xrd.position.set(.3,1.6,.4);let n=0;const P=AudioContext.prototype,o=P.createOscillator;P.createOscillator=function(){n++;return o.call(this)};window.oscN=()=>n});
await pg.evaluate(()=>document.getElementById('ar').click());await pg.waitForTimeout(700);await pg.evaluate(()=>game.R.setAnimationLoop(game.frame));
await pg.waitForFunction(()=>game.mode==='xr',null,{timeout:20000});await pg.waitForTimeout(600);
console.log(await pg.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),L=[];
 for(const team of[0,1,0]){const m=game.M,s=m.s,d=team?-1:1,prima=m.score.join();if(prima==='0,0'){m.score[1]=1}m.side=team;const n0=oscN(),p=m.score.join();
  game.shoot(m,team*7+6,0,0,0);s.shot.fromX=d*.4;s.shot.touch=true;for(const q of s.f)if(q.keeper){q.z=.074}Object.assign(s.b,{x:d*.63,z:-.05,y:.008,vx:d*1,vz:0,vy:0});
  const t=performance.now();while(m.phase==='move'&&performance.now()-t<15000)await w(50);L.push(`${p} -> ${m.score} fase ${m.phase}, tocca a ${m.side}, in ${((performance.now()-t)/1000).toFixed(1)} s, oscillatori ${oscN()-n0}`);if(m.side===1){m.side=0}}
 return L.join('\n')}));
await br.close();srv.close();
