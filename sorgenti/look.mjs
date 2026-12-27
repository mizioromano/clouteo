import{pg,shot,br,srv,which}from'./shot.mjs';
const cam=(p,t,f=50)=>`g.cam.position.set(${p});g.cam.lookAt(${t});g.cam.fov=${f};g.cam.updateProjectionMatrix();`;
if(which==='phone'){await pg.evaluate(()=>game.frame(performance.now()));await pg.screenshot({path:'shots/menu_p.png'});await pg.click('#flat');await pg.evaluate(()=>{game.stop();game.frame(performance.now()+16)});await shot('phone')}
else{await pg.evaluate(()=>{game.stop();game.frame(performance.now())});await pg.screenshot({path:'shots/menu.png',timeout:60000});await shot('eye',cam('0,1.62,.95','0,.8,-.25',70));await shot('macro',cam('-.30,.875,.20','-.03,.822,-.03',38));await shot('goal',cam('.42,.90,.16','.66,.82,0',45));await shot('room',cam('1.6,1.6,1.7','-.4,1,-.5',72));
console.log(await pg.evaluate(()=>JSON.stringify(game.R.info.render)))}
await br.close();srv.close();
