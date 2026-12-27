import*as S from'../game/sim.js';
let seed=+process.argv[2]||1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const tally={};let shots=0,think=0,bad=0,maxT=0;
for(let g=0;g<4;g++){const m=S.newMatch();let n=0;while(m.phase!=='over'&&n<250){const t0=performance.now();const it=S.think(m,.6,rnd);let r;while(!(r=it.next()).done);think+=performance.now()-t0;S.shoot(m,r.value.id,r.value.vx,r.value.vz,r.value.loft);let k=0;do{S.step(m.s,1/240);k++}while((k<20||!S.still(m.s))&&k<240*12);maxT=Math.max(maxT,k/240);
 for(const p of[...m.s.f,m.s.b])if(!Number.isFinite(p.x+p.z)||(p!==m.s.b&&(Math.abs(p.x)>.651||Math.abs(p.z)>.421)))bad++;
 S.settle(m);tally[m.msg]=(tally[m.msg]||0)+1;n++;shots++}console.log('match',m.score,n)}
console.log(tally,'shots',shots,'think ms',(think/shots).toFixed(1),'bad',bad,'longest s',maxT.toFixed(1));
