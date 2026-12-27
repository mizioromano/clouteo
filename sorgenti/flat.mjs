import{pg,shot,br,srv}from'./shot.mjs';
await pg.evaluate(()=>{game.stop()});await pg.click('#flat');
// trascina la miniatura 6 e gioca fino alla fine a tempo simulato
const xy=await pg.evaluate(()=>{game.O.az=0;game.frame(performance.now());const p=game.M.s.f[6],V=game.cam.position.constructor;return[[p.x,p.z],[p.x-.12,p.z+.01]].map(([x,z])=>{const v=game.table.localToWorld(new V(x,.006,z)).project(game.cam);return[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]})});
await pg.mouse.move(...xy[0]);await pg.mouse.down();await pg.mouse.move(...xy[1],{steps:4});
await shot('aim','g.frame(performance.now()+20);');await pg.mouse.up();
console.log(await pg.evaluate(async()=>{const S=await import('./sim.js');let t=performance.now()+100,n=0,k=0;const R=game.R,o=R.render;R.render=()=>{};const log=[game.M.phase,JSON.stringify(game.M.s.shot)];
 while(game.M.phase!=='over'&&k<60*60*12){t+=33;k++;game.frame(t);if(game.M.phase==='aim'&&game.M.side===0){const it=S.think(game.M,.7);let r;while(!(r=it.next()).done);const a=r.value;game.shoot(game.M,a.id,a.vx,a.vz,a.loft);n++}}R.render=o;return log.join(' ')+' fine: '+game.M.phase+' '+game.M.score+' tiri miei '+n+' lavagna: '+document.getElementById('s2').textContent}));
await br.close();srv.close();
