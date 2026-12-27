// autogol e gol, da entrambe le parti: la partita deve sempre ripartire
import{pg,br,srv}from'./shot.mjs';
await pg.evaluate(()=>{game.stop();document.querySelector('#lv [data-l="0"]').click();document.getElementById('flat').click()});
console.log((await pg.evaluate(()=>{const L=[],R=game.R;R.render=()=>{};let t=performance.now()+100;const M=()=>game.M;
 for(const[side,gx]of[[1,1],[0,-1],[1,-1],[0,1]]){let e='';M().side=side;M().phase='aim';const s=M().s,b=s.b,p=s.f[side*7+6],k=s.f[gx>0?7:0];
  b.x=gx*.5;b.z=.07;p.x=gx*.46;p.z=.07;k.z=-.074;game.shoot(M(),p.id,gx*1.6,0,0);const sc=[...M().score];let n=0;
  try{for(;n<1500;n++){t+=16;game.frame(t);if(M().phase==='aim'&&n>5&&!s.shot)break}}catch(x){e=x.stack}
  L.push(`tira ${side} porta ${gx}: ${sc} -> ${M().score} fase ${M().phase} msg ${M().msg} turno ${M().side} dopo ${n} goal=${s.goal} palla ${b.x.toFixed(2)} ${e}`);
  // il gioco prosegue?
  let m=0;try{for(;m<900&&M().side===1&&M().phase==='aim';m++){t+=16;game.frame(t)}}catch(x){e=x.stack}L.push('   poi fase '+M().phase+' turno '+M().side+' fotogrammi '+m+' '+e);
  try{for(m=0;m<1500&&M().phase==='move';m++){t+=16;game.frame(t)}}catch(x){e=x.stack}L.push('   poi fase '+M().phase+' '+M().msg+' '+m+' '+e)}

 // partita decisa da un autogol: conto alla rovescia e nuova partita
 {const s=M().s;M().score=[2,0];M().side=1;M().phase='aim';s.b.x=.5;s.b.z=.07;s.f[13].x=.46;s.f[13].z=.07;s.f[7].z=-.074;game.shoot(M(),13,1.6,0,0);let n=0;while(M().phase!=='over'&&n++<900){t+=16;game.frame(t)}L.push('fine '+M().phase+' '+M().score+' '+document.getElementById('s2').textContent+' palla '+M().s.b.x);n=0;while(M().phase==='over'&&n++<900){t+=16;game.frame(t)}L.push('riparte dopo '+(n*.016).toFixed(1)+'s '+M().phase+' '+M().score+' turno '+M().side)}
 // errore provocato durante una giocata
 {const m=M();m.score=[1,1];game.shoot(m,6,1,0,0);const f=m.s.f;m.s.f=null;let x='';const cs=console.error;console.error=()=>{};try{m.s.f=f;Object.defineProperty(m,'t',{configurable:true,get(){throw Error('prova')},set(){}});t+=16;game.frame(t)}catch(e){x=e.message}delete m.t;m.t=0;console.error=cs;for(let i=0;i<20;i++){t+=16;game.frame(t)}L.push('recupero '+m.phase+' '+m.score+' '+x)}
 return L})).join('\n'));await br.close();srv.close();
