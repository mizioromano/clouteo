// Ogni gol deve dare un solo segnale (un solo suono) e la partita deve ripartire, per tutte e due le squadre.
import*as S from'../sim.js';
let bad=0;
for(const team of[0,1])for(const own of[false,true])for(const v of[.5,1,2]){
  const m=S.newMatch(),s=m.s,dir=team?-1:1,by=own?1-team:team;m.score=team?[1,0]:[0,1];
  S.shoot(m,by*7+6,0,0,0);s.shot.fromX=own?0:dir*.4;s.shot.touch=true;
  for(const p of s.f)if(p.keeper)p.tz=.074;
  Object.assign(s.b,{x:dir*.6,z:-.03,y:S.F.r,vx:dir*v,vz:0,vy:0});
  let n=0;for(let i=0;i<240*2;i++){S.step(s,1/240);n+=s.ev.filter(e=>e.t==='goal').length;s.ev.length=0}
  S.settle(m);const ok=n===1&&m.phase==='aim'&&m.score.join()==='1,1';if(!ok)bad++;
  console.log(`gol a ${team?'Maestrale':'Aurora'}${own?' (autogol)':''}, palla a ${v} m/s: ${n} segnali, punteggio ${m.score}, ${ok?'ok':'ERRORE'}`)}
process.exit(bad?1:0);
