// Fisica e regole. Nessuna dipendenza: gira uguale nel gioco, nell'IA e nei test.
// Unità: metri, secondi. x = lunghezza del campo, z = larghezza, y = altezza sopra il panno.
export const F={X:.65,Z:.42,goal:.095,goalH:.088,goalD:.08,board:.024,R:.014,baseH:.007,bodyR:.0065,bodyH:.052,r:.008,keeperX:.622,keeperZ:.074,maxFlick:2.4};
const G=9.81,MF=.0085,MB=.0022,E_FB=.72,SLIDE=1.75,POST=.0032;
export const HOME=[[-.622,0],[-.43,-.16],[-.43,.16],[-.27,0],[-.16,-.24],[-.16,.24],[-.06,0]];
export const makeState=()=>{const f=[];for(let t=0;t<2;t++)HOME.forEach(([x,z],i)=>{const s=t?-1:1;f.push({id:t*7+i,team:t,keeper:i===0,x:x*s,z:z*s,vx:0,vz:0,a:t?-Math.PI/2:Math.PI/2,w:0,tz:null,tilt:0})});
  return{f,b:{x:0,y:F.r,z:0,vx:0,vy:0,vz:0},shot:null,ev:[],keep:[1,1]}};
export const kickoff=(s,side)=>{const n=makeState();s.f.forEach((p,i)=>Object.assign(p,n.f[i]));Object.assign(s.b,n.b);const k=s.f[side*7+6],o=s.f[(1-side)*7+6];o.x=(side?-1:1)*-.16*-1;o.x=(side?-.17:.17);k.x=side?.05:-.05;s.shot=null;s.ev.length=0};
export const clone=s=>({f:s.f.map(p=>({...p})),b:{...s.b},shot:s.shot&&{...s.shot},ev:[],keep:s.keep,quiet:true});
const ev=(s,t,v,x,z,o)=>{if(!s.quiet||t==='goal'||t==='out')s.ev.push({t,v,x,z,...o})};
export const flick=(s,id,vx,vz,loft=0)=>{const p=s.f[id];let v=Math.hypot(vx,vz);const k=v>F.maxFlick?F.maxFlick/v:1;p.vx=vx*k;p.vz=vz*k;p.w+=(Math.sin(vx*91+vz*57))*6*Math.min(v,1);
  s.shot={id,team:p.team,touch:false,foul:false,loft,fromX:s.b.x,last:null}};
const touch=(s,p)=>{const h=s.shot;if(!h)return;if(!h.touch&&p.id===h.id)h.touch=true;h.last=p.id};
export function step(s,dt){
  const b=s.b,f=s.f;
  for(const p of f){
    if(p.keeper){ // portiere guidato dall'asta
      let t=p.tz;const near=F.keeperX*(p.team?1:-1);
      if(t==null){const toward=(p.team?1:-1)*b.vx>.05;let z=b.z;if(toward){const T=Math.min(.5,Math.abs((near-b.x)/b.vx));z=b.z+b.vz*T*.8}else z=b.z*.45;t=z}
      t=Math.max(-F.keeperZ,Math.min(F.keeperZ,t));const vm=p.tz==null?.30*s.keep[p.team]:2.2,d=t-p.z,v=Math.max(-vm,Math.min(vm,d/Math.max(dt,.03)));p.vz=v;p.z+=v*dt;p.x=near;p.vx=0;continue}
    const v=Math.hypot(p.vx,p.vz);if(v>0){const n=Math.max(0,v-SLIDE*dt)/v;p.vx*=n;p.vz*=n;p.x+=p.vx*dt;p.z+=p.vz*dt}
    if(p.w){p.a+=p.w*dt;p.w*=Math.exp(-3.2*dt);if(Math.abs(p.w)<.05)p.w=0}
    const mx=F.X-F.R,mz=F.Z-F.R;
    if(Math.abs(p.x)>mx){ev(s,'board',Math.abs(p.vx),p.x,p.z);p.x=Math.sign(p.x)*mx;p.vx*=-.45}
    if(Math.abs(p.z)>mz){ev(s,'board',Math.abs(p.vz),p.x,p.z);p.z=Math.sign(p.z)*mz;p.vz*=-.45}}
  for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++){const p=f[i],q=f[j],dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);if(d>=2*F.R||d<1e-7)continue;
    const nx=dx/d,nz=dz/d,o=2*F.R-d,wp=p.keeper?0:1,wq=q.keeper?0:1,W=wp+wq;if(!W)continue;p.x-=nx*o*wp/W;p.z-=nz*o*wp/W;q.x+=nx*o*wq/W;q.z+=nz*o*wq/W;
    const rv=(q.vx-p.vx)*nx+(q.vz-p.vz)*nz;if(rv<0){const J=-(1.6)*rv/W;p.vx-=J*nx*wp;p.vz-=J*nz*wp;q.vx+=J*nx*wq;q.vz+=J*nz*wq;p.w+=rv*4;q.w-=rv*3;ev(s,'base',-rv,p.x,p.z);
      const h=s.shot;if(h&&!h.touch&&(p.id===h.id||q.id===h.id)&&p.team!==q.team)h.foul=true}}
  // palla
  b.vy-=G*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;let ground=false;
  if(b.y<F.r){b.y=F.r;if(b.vy<-.25){ev(s,'bounce',-b.vy,b.x,b.z);b.vy*=-.42}else{b.vy=0;ground=true}}
  if(ground){const v=Math.hypot(b.vx,b.vz);if(v>0){const n=Math.max(0,v-(.30+.42*v)*dt)/v;b.vx*=n;b.vz*=n}}
  for(const p of f){const dx=b.x-p.x,dz=b.z-p.z,low=b.y<F.baseH+F.r*.75;if(b.y>F.bodyH+F.r)continue;
    let nx=dx,nz=dz,R=low?F.R+F.r:F.bodyR+F.r;
    if(p.keeper&&!(low&&dx*dx+dz*dz<(F.R+F.r)**2)){const c=Math.max(-.0125,Math.min(.0125,dz));nz=dz-c;R=.0055+F.r}
    const d=Math.hypot(nx,nz);if(d>=R||d<1e-7)continue;nx/=d;nz/=d;b.x+=nx*(R-d);b.z+=nz*(R-d);
    const rv=(b.vx-p.vx)*nx+(b.vz-p.vz)*nz;touch(s,p);
    if(rv<0){const im=p.keeper?0:1/MF,e=p.keeper?.35:low?E_FB:.4,J=-(1+e)*rv/(1/MB+im);b.vx+=J*nx/MB;b.vz+=J*nz/MB;p.vx-=J*nx*im;p.vz-=J*nz*im;
      const h=s.shot;if(h&&h.id===p.id&&h.loft>0&&-rv>.35&&b.y<F.r*1.5){b.vy=Math.min(1.25,-rv*.85*h.loft)}
      ev(s,p.keeper?'save':'ball',-rv,b.x,b.z,{id:p.id})}}
  // pali e traversa
  for(const sx of[-1,1]){const gx=sx*F.X;
    if(b.y<F.goalH)for(const sz of[-1,1]){const dx=b.x-gx,dz=b.z-sz*F.goal,d=Math.hypot(dx,dz),R=F.r+POST;if(d<R&&d>1e-7){const nx=dx/d,nz=dz/d,rv=b.vx*nx+b.vz*nz;b.x+=nx*(R-d);b.z+=nz*(R-d);if(rv<0){b.vx-=1.65*rv*nx;b.vz-=1.65*rv*nz;ev(s,'post',-rv,b.x,b.z)}}}
    if(Math.abs(b.z)<F.goal){const dx=b.x-gx,dy=b.y-F.goalH,d=Math.hypot(dx,dy),R=F.r+POST;if(d<R&&d>1e-7){const nx=dx/d,ny=dy/d,rv=b.vx*nx+b.vy*ny;b.x+=nx*(R-d);b.y+=ny*(R-d);if(rv<0){b.vx-=1.6*rv*nx;b.vy-=1.6*rv*ny;ev(s,'post',-rv,b.x,b.z)}}}}
  const over=b.y>F.board+F.r*.3,mx=F.X-F.r,mz=F.Z-F.r;
  const inMouth=Math.abs(b.z)<F.goal&&Math.abs(b.x)>mx-.004&&b.y<F.goalH;
  if(inMouth){if(Math.abs(b.x)>F.X+F.r&&s.goal==null){s.goal=b.x>0?0:1;ev(s,'goal',Math.hypot(b.vx,b.vz),b.x,b.z,{team:s.goal})}
    if(Math.abs(b.x)>F.X){const g=F.goal-F.r,q=F.X+F.goalD-F.r-.012;if(Math.abs(b.z)>g){b.z=Math.sign(b.z)*g;b.vz*=-.2}if(Math.abs(b.x)>q){b.x=Math.sign(b.x)*q;b.vx*=-.15;b.vz*=.5}
      const roof=F.goalH-F.r-(Math.abs(b.x)-F.X)*.5;if(b.y>roof){b.y=roof;b.vy=Math.min(b.vy,0)}}}
  else{if(Math.abs(b.x)>mx&&!s.out){if(over){if(Math.abs(b.x)>F.X+.02){s.out=true;ev(s,'out',0,b.x,b.z)}}else{b.x=Math.sign(b.x)*mx;ev(s,'board',Math.abs(b.vx),b.x,b.z);b.vx*=-.62}}
    if(Math.abs(b.z)>mz&&!s.out){if(over){if(Math.abs(b.z)>F.Z+.02){s.out=true;ev(s,'out',0,b.x,b.z)}}else{b.z=Math.sign(b.z)*mz;ev(s,'board',Math.abs(b.vz),b.x,b.z);b.vz*=-.62}}}
}
export const still=s=>{const b=s.b;if(s.out||s.goal!=null)return true;if(Math.hypot(b.vx,b.vz)>.006||b.y>F.r+.002)return false;return s.f.every(p=>p.keeper||(p.vx===0&&p.vz===0))};
// Regole proprie: 3 tocchi per giocatore, 8 per azione; gol valido solo se si tira dalla metà avversaria.
export const RULES={perPlayer:3,perMove:8,win:3};
export function newMatch(){const s=makeState();kickoff(s,0);return{s,side:0,score:[0,0],run:0,last:-1,total:0,phase:'aim',msg:'start'}}
export function shoot(m,id,vx,vz,loft){m.s.goal=null;m.s.out=false;flick(m.s,id,vx,vz,loft);m.phase='move';m.t=0}
const place=(s,x,z)=>{const b=s.b;b.vx=b.vy=b.vz=0;b.y=F.r;b.x=x;b.z=z;for(let k=0;k<8;k++)for(const p of s.f){const dx=p.x-b.x,dz=p.z-b.z,d=Math.hypot(dx,dz)||1e-6,o=F.R+F.r+.004-d;if(o>0){if(p.keeper){b.x+=-Math.sign(p.x)*o;continue}p.x+=dx/d*o;p.z+=dz/d*o;p.x=Math.max(-F.X+F.R,Math.min(F.X-F.R,p.x));p.z=Math.max(-F.Z+F.R,Math.min(F.Z-F.R,p.z))}}};
export function settle(m){ // quando tutto è fermo: decide che cosa succede
  const s=m.s,h=s.shot,b=s.b,me=h.team,dir=me?-1:1;let msg='go';
  const swap=()=>{m.side=1-me;m.run=0;m.last=-1;m.total=0};
  if(s.goal!=null){const g=s.goal,own=g!==me;if(!own&&h.fromX*dir<=0){msg='far';s.goal=null;swap();place(s,dir*.5,0)}
    else{m.score[g]++;s.goal=null;m.side=1-g;m.run=0;m.last=-1;m.total=0;if(m.score[g]>=RULES.win){m.phase='over';m.msg='over';return m}msg=own?'own':'goal';kickoff(s,m.side)}m.phase='aim';m.msg=msg;s.shot=null;return m}
  if(s.out){msg='out';s.out=false;swap();place(s,Math.max(-F.X+.05,Math.min(F.X-.05,b.x)),Math.max(-F.Z+.05,Math.min(F.Z-.05,b.z)))}
  else if(h.foul){msg='foul';swap()}else if(!h.touch){msg='miss';swap()}
  else if(h.last!=null&&s.f[h.last].team!==me){msg='lost';swap()}
  else{m.run=m.last===h.id?m.run+1:1;m.last=h.id;m.total++;if(m.run>=RULES.perPlayer){msg='three';swap()}else if(m.total>=RULES.perMove){msg='eight';swap()}}
  const ix=F.X-.03,iz=F.Z-.03;if(Math.abs(b.x)>ix||Math.abs(b.z)>iz)place(s,Math.max(-ix,Math.min(ix,b.x)),Math.max(-iz,Math.min(iz,b.z)));
  b.vx=b.vz=b.vy=0;s.shot=null;m.phase='aim';m.msg=msg;return m}
// IA: prova tiri candidati con la stessa fisica e tiene il migliore. È un generatore, così il visore la esegue a pezzetti.
export function* think(m,skill=.6,rnd=Math.random){
  const s=m.s,t=m.side,dir=t?-1:1,b=s.b,T=[];
  if(b.x*dir>0)for(const z of[-.075,-.04,0,.04,.075])T.push([dir*(F.X+.02),z,[1.5,2.2],b.x*dir>.2?[0,.35]:[0]]);
  for(const p of s.f)if(p.team===t&&!p.keeper&&p.x*dir>b.x*dir-.05)T.push([p.x-dir*.04,p.z,[.55,.9,1.3],[0]]);
  T.push([b.x+dir*.12,b.z*.6,[.4,.7],[0]],[b.x+dir*.25,0,[.6,1],[0]],[b.x,b.z*.3,[.5],[0]]);
  let best=null;const P=s.f.filter(p=>p.team===t&&!p.keeper&&!(m.last===p.id&&m.run>=RULES.perPlayer-1&&false)).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z)).slice(0,4);
  for(const p of P)for(const[tx,tz,V,LO]of T){let ux=tx-b.x,uz=tz-b.z,u=Math.hypot(ux,uz)||1;ux/=u;uz/=u;const gx=b.x-ux*(F.R+F.r),gz=b.z-uz*(F.R+F.r);let ax=gx-p.x,az=gz-p.z;const D=Math.hypot(ax,az);if(D>.002&&(ax*ux+az*uz)/D<.25)continue;if(D<=.002){ax=ux;az=uz}const A=Math.hypot(ax,az);ax/=A;az/=A;
    for(const v0 of V)for(const lo of LO){const v=Math.sqrt(v0*v0+2*SLIDE*D);if(v>F.maxFlick)continue;const c=clone(s);c.goal=null;c.out=false;flick(c,p.id,ax*v,az*v,lo);let n=0;while(n<420&&!(n>10&&still(c))){step(c,1/120);n++}
      const h=c.shot;let S=0;if(c.goal!=null)S=c.goal===t?(h.fromX*dir>0?100:-30):-200;else{S=c.b.x*dir*14;if(c.out)S-=22;if(h.foul||!h.touch)S-=28;else if(c.f[h.last].team!==t)S-=16;if(m.last===p.id&&m.run>=RULES.perPlayer-1)S-=14;
        let a=9,o=9;for(const q of c.f)if(!q.keeper){const d=Math.hypot(q.x-c.b.x,q.z-c.b.z);if(q.team===t)a=Math.min(a,d);else o=Math.min(o,d)}S+=(o-a)*12}
      S+=rnd()*3;if(!best||S>best.S)best={S,id:p.id,vx:ax*v,vz:az*v,loft:lo,D};yield}}
  if(!best){const p=P[0],d=Math.hypot(b.x-p.x,b.z-p.z)||1,v=Math.min(F.maxFlick,Math.sqrt(.3+2*SLIDE*d));best={id:p.id,vx:(b.x-p.x)/d*v,vz:(b.z-p.z)/d*v,loft:0}}
  const g=()=>(rnd()+rnd()+rnd()-1.5)/1.5,e=g()*(1-skill)*.13,k=1+g()*(1-skill)*.18,c=Math.cos(e),n=Math.sin(e);return{...best,vx:(best.vx*c-best.vz*n)*k,vz:(best.vx*n+best.vz*c)*k}}
