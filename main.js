import*as T from'three';
import{GLTFLoader}from'three/addons/loaders/GLTFLoader.js';
import{XRHandMeshModel}from'three/addons/webxr/XRHandMeshModel.js';
import{F,RULES,newMatch,shoot,settle,step,still,think,clone,flick,kickoff}from'./sim.js?v=5';
import{GEO,HANDS}from'./assets/geo.js';
const $=i=>document.getElementById(i),V3=(x,y,z)=>new T.Vector3(x,y,z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const NAMES=['Aurora','Maestrale'],TOP=.80,WB=[.93,1,1.16];

/* ---------- renderer ---------- */
const R=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio,2));R.toneMapping=T.NeutralToneMapping;R.toneMappingExposure=1.25;
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;
R.xr.enabled=true;R.xr.setReferenceSpaceType('local-floor');R.xr.setFramebufferScaleFactor(1.2);R.xr.setFoveation(.5);
document.body.prepend(R.domElement);
const scene=new T.Scene(),world=new T.Group(),room=new T.Group(),table=new T.Group(),rig=new T.Group();
table.position.y=TOP;world.add(room,table);scene.add(world,rig);
const cam=new T.PerspectiveCamera(50,1,.03,20);rig.add(cam);
const size=()=>{if(R.xr.isPresenting)return;R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};addEventListener('resize',size);

/* ---------- risorse ---------- */
let done=0,total=0;const bar=()=>{if(done<total)$('ar').textContent=`Preparo il campo… ${Math.round(done/total*100)}%`};
const TL=new T.TextureLoader(),tex=(n,srgb=true,rep)=>{total++;const p=TL.loadAsync('assets/'+n).then(t=>{if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...rep)}done++;bar();return t});return p};
const bytes=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer;
function geo(n){const g=GEO[n],o=new T.BufferGeometry(),p=new Int16Array(bytes(g.p)),P=new Float32Array(p.length);for(let i=0;i<p.length;i++)P[i]=p[i]*g.s;
  o.setAttribute('position',new T.BufferAttribute(P,3));if(g.n)o.setAttribute('normal',new T.BufferAttribute(new Int8Array(bytes(g.n)),3,true));if(g.uv)o.setAttribute('uv',new T.BufferAttribute(new Uint16Array(bytes(g.uv)),2,true));o.setIndex(new T.BufferAttribute(new Uint32Array(bytes(g.i)),1));if(!g.n)o.computeVertexNormals();return o}
const mesh=(g,m,p,c=false,r=false)=>{const o=new T.Mesh(g,m);o.castShadow=c;o.receiveShadow=r;p.add(o);return o};
const canvasTex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};

/* ---------- stato ---------- */
let M=newMatch(),mode='menu',ai=null,aiShot=null,aiWait=0,level=1,lob=false,dirty=true,aim=null,wobble=[],banner='',bannerT=0;
try{level=clamp(+(localStorage.getItem('colpo-livello')??1),0,2)}catch{}
let AR=false,legs=true,scl=1,surf=.74,tableLow=null,floorSh=null,skinM=null,planes=null;const SIZES=[1,.8,.6,.45];
try{legs=localStorage.getItem('colpo-gambe')!=='0';scl=+localStorage.getItem('colpo-scala')||1}catch{}if(!SIZES.includes(scl))scl=1;
const SK=[.25,.6,.9],mini=[];let ballM,blobs,dots,ring,rods=[],board,lamp;
const D=new T.Object3D(),GRIPX=.335,HANDLES=[[-.5,.549],[.5,.549],[-.5,-.549],[.5,-.549]],handles=[];

async function load(){
  const [floor,walls,furn,tab,pitch,cn,env,nf,nk,ta,tm,tak,tmk]=await Promise.all([tex('floor.jpg'),tex('walls.jpg'),tex('furn.jpg'),tex('table.jpg'),tex('pitch.jpg'),tex('cloth_n.jpg',false,[30,17]),tex('env.png',false),tex('n_field.jpg',false),tex('n_keeper.jpg',false),tex('t_field_aurora.jpg'),tex('t_field_maestrale.jpg'),tex('t_keeper_aurora_k.jpg'),tex('t_keeper_maestrale_k.jpg')]);
  // riflessi: panorama HDR della stanza, codificato in logaritmo
  {const w=env.image.width,h=env.image.height,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(env.image,0,0);const d=x.getImageData(0,0,w,h).data,a=new Float32Array(w*h*4);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const s=(j*w+i)*4,t=((h-1-j)*w+i)*4;for(let k=0;k<3;k++)a[t+k]=Math.min((2**(d[s+k]/255*8)-1)/8,9)*WB[k];a[t+3]=1}
    const t=new T.DataTexture(a,w,h,T.RGBAFormat,T.FloatType);t.mapping=T.EquirectangularReflectionMapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;const pm=new T.PMREMGenerator(R);scene.environment=pm.fromEquirectangular(t).texture;pm.dispose();t.dispose();env.dispose()}
  // luce diffusa precalcolata, riflessi dal vivo
  const baked=(t,rough,e=1,e2=1)=>new T.MeshStandardMaterial({color:0,emissive:new T.Color(...WB),emissiveMap:t,emissiveIntensity:e2,roughness:rough,envMapIntensity:e}),flatM=(t,k)=>new T.MeshBasicMaterial({map:t,side:T.DoubleSide,color:new T.Color(...WB).multiplyScalar(k)});
  mesh(geo('floor'),baked(floor,.42,.9,.35*2.7),room);mesh(geo('walls'),flatM(walls,.35*3.3),room);mesh(geo('furn'),flatM(furn,.8*2.7),room);
  room.traverse(o=>{if(o.isMesh)o.matrixAutoUpdate=false});
  const tg=geo('table'),ti=tg.index.array,ty=tg.attributes.position,hiI=[],loI=[],legI=[]; // sotto il piano niente riflessi del panno
  for(let i=0;i<ti.length;i+=3)(Math.min(ty.getY(ti[i]),ty.getY(ti[i+1]),ty.getY(ti[i+2]))>.783?hiI:Math.max(ty.getY(ti[i]),ty.getY(ti[i+1]),ty.getY(ti[i+2]))<.7195?legI:loI).push(ti[i],ti[i+1],ti[i+2]);tg.setIndex([...hiI,...loI]);tg.addGroup(0,hiI.length,0);tg.addGroup(hiI.length,loI.length,1);
  const lg=geo('table');lg.setIndex(legI);
  const tb=mesh(tg,[baked(tab,.34,.55,1.6),flatM(tab,2.2)],world);tableLow=mesh(lg,tb.material[1],world);
  floorSh=mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,map:canvasTex(256,256,(x,w)=>{x.filter='blur(22px)';x.fillStyle='rgba(0,0,0,.5)';x.fillRect(46,46,w-92,w-92)})}),world);floorSh.visible=false;const brass=new T.MeshStandardMaterial({color:0xc9964a,metalness:1,roughness:.24,envMapIntensity:1.8,emissive:0x1c1005});
  mesh(geo('brass'),brass,world,true,true);
  const pg=new T.PlaneGeometry(1.46,.84).rotateX(-Math.PI/2);const pm=new T.MeshStandardMaterial({map:pitch,normalMap:cn,normalScale:new T.Vector2(.55,.55),roughness:.96,envMapIntensity:1.3});
  mesh(pg,pm,table,false,true).position.y=.0003;
  // lampada
  lamp=new T.SpotLight(0xffe9cf,7.6,0,.86,.5,2);lamp.position.set(0,1.84-TOP,0);lamp.target.position.set(0,0,0);lamp.castShadow=true;lamp.shadow.mapSize.set(2048,2048);lamp.shadow.camera.near=.55;lamp.shadow.camera.far=1.5;lamp.shadow.bias=-.0006;lamp.shadow.normalBias=.0012;lamp.shadow.radius=3;table.add(lamp,lamp.target);
  const glow=(g,c,x,y,z)=>{const o=mesh(g,new T.MeshBasicMaterial({color:c}),room);o.position.set(x,y,z)};
  glow(new T.SphereGeometry(.055,24,16),new T.Color(6,4.4,2.6),0,1.835,0);
  const inn=mesh(new T.LatheGeometry([[.262,.010],[.192,.084],[.095,.143],[0,.147]].map(v=>new T.Vector2(...v)),48),new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),room);inn.position.y=1.777;
  {const p=inn.geometry.attributes.position,c=[];for(let i=0;i<p.count;i++){const k=.62+1.1*p.getY(i)/.147;c.push(k,k*.8,k*.55)}inn.geometry.setAttribute('color',new T.Float32BufferAttribute(c,3))}
  const sh=mesh(new T.CylinderGeometry(.102,.152,.2,36,1,true),new T.MeshBasicMaterial({side:T.DoubleSide,map:canvasTex(8,128,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#b0662c');g.addColorStop(.55,'#ffc27a');g.addColorStop(1,'#e39148');x.fillStyle=g;x.fillRect(0,0,w,h)}),color:new T.Color(1.35,1.3,1.2)}),room);sh.position.set(2.43,1.15,.5);
  // crepuscolo fuori dalla finestra
  const sky=mesh(new T.PlaneGeometry(9,4.5),new T.MeshBasicMaterial({map:canvasTex(1024,512,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h*.72);g.addColorStop(0,'#16233f');g.addColorStop(.55,'#4a6390');g.addColorStop(.85,'#a98a92');g.addColorStop(1,'#d89a6c');x.fillStyle=g;x.fillRect(0,0,w,h);
    let s=5;const r=()=>(s=s*16807%2147483647)/2147483647;x.fillStyle='#fff';for(let i=0;i<60;i++){x.globalAlpha=r()*.7;x.fillRect(r()*w,r()*h*.3,1.4,1.4)}x.globalAlpha=1;
    [['#4b4a63',.60,26],['#2d3146',.68,34],['#161b29',.76,22]].forEach(([c,y,a],k)=>{x.fillStyle=c;x.beginPath();x.moveTo(0,h);for(let i=0;i<=w;i+=6)x.lineTo(i,h*y-a*Math.sin(i*.006*(k+1)+k*2)-a*.4*Math.sin(i*.019+k)-(k===2?r()*7:0));x.lineTo(w,h);x.fill()});
    for(let i=0;i<46;i++){x.fillStyle=r()<.7?'#ffcf87':'#ffe9c4';x.globalAlpha=.5+r()*.5;const p=r()*w;x.fillRect(p,h*(.74+r()*.16),2.4,2)}})}),room);sky.position.set(0,1.45,-4.6);
  // reti
  const nt=canvasTex(128,128,(x,w)=>{x.strokeStyle='#efe8d6';x.lineWidth=9;x.strokeRect(0,0,w,w)});nt.wrapS=nt.wrapT=T.RepeatWrapping;
  for(const s of[-1,1]){const a=.095,H=.088,h=.05,d=.068,q=[[[0,H,-a],[0,H,a],[d,h,a],[d,h,-a]],[[d,h,-a],[d,h,a],[d,0,a],[d,0,-a]],[[0,0,a],[d,0,a],[d,h,a],[0,H,a]],[[0,0,-a],[d,0,-a],[d,h,-a],[0,H,-a]]],p=[],u=[],ix=[];
    q.forEach((f,i)=>{f.forEach(v=>{p.push(s*(F.X+v[0]),v[1],v[2]);u.push(...(i===0?[v[2],v[0]]:i===1?[v[2],v[1]]:[v[0],v[1]]).map(n=>n/.0085))});const b=i*4;ix.push(b,b+1,b+2,b,b+2,b+3)});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();const o=mesh(g,new T.MeshStandardMaterial({map:nt,transparent:true,side:T.DoubleSide,roughness:.9,depthWrite:false}),table);o.userData.net=s}
  // miniature
  const gf=geo('field'),gk=geo('keeper');for(const g of[gf,gk])g.computeVertexNormals();
  const fm=(map,n)=>new T.MeshStandardMaterial({map,normalMap:n,normalMapType:T.ObjectSpaceNormalMap,roughness:.4,envMapIntensity:1.9});const mats=[[fm(tak,nk),fm(ta,nf)],[fm(tmk,nk),fm(tm,nf)]];
  const lat=(p,n=40)=>new T.LatheGeometry(p.map(v=>new T.Vector2(v[0]/1000,v[1]/1000)),n);
  const gW=lat([[0,0],[12.4,0],[13.6,.7],[14,1.8],[14,3.2]]),gE=lat([[14,3.2],[13.7,4.4],[12.8,5.3],[12.3,5.5]]),gB=lat([[12.3,5.5],[12.1,6.1],[11.6,6.3],[11.1,6.1],[10.9,5.7]]),gT=lat([[10.9,5.7],[9,6.3],[0,6.6]]);
  const wd=new T.MeshStandardMaterial({color:0x3a2012,roughness:.32}),wt=new T.MeshStandardMaterial({color:0x2c5a30,roughness:.8}),en=[new T.MeshStandardMaterial({color:0xb93422,roughness:.18}),new T.MeshStandardMaterial({color:0x0c5159,roughness:.18})];
  for(const p of M.s.f){const g=new T.Group(),k=p.keeper;const b=mesh(k?gk:gf,mats[p.team][k?0:1],g,true,true);b.position.y=.0062;mesh(gW,wd,g,true,true);mesh(gE,en[p.team],g,false,true);mesh(gB,brass,g);mesh(gT,wt,g,false,true);table.add(g);mini.push(g);wobble.push({x:0,z:0,vx:0,vz:0,pv:[0,0]});
    if(k){const s=p.team?1:-1,rod=new T.Group(),c=mesh(new T.CylinderGeometry(.0024,.0024,.29,12).rotateZ(Math.PI/2),brass,rod,true);c.position.set(s*.152,.019,0);const h=mesh(new T.CapsuleGeometry(.0125,.075,8,24).rotateZ(Math.PI/2),new T.MeshStandardMaterial({color:p.team?0x0c5159:0xb93422,roughness:.25}),rod,true);h.position.set(s*GRIPX,.019,0);rod.userData.h=h;table.add(rod);rods.push(rod)}}
  // maniglie d'ottone: l'unico punto da cui si sposta il tavolo
  for(const[x,z]of HANDLES){const g=new T.Group(),m=brass.clone(),s=Math.sign(z);mesh(new T.CapsuleGeometry(.0085,.12,8,20).rotateZ(Math.PI/2),m,g,true);for(const e of[-1,1]){mesh(new T.CylinderGeometry(.005,.005,.05,14).rotateX(Math.PI/2),m,g,true).position.set(e*.05,0,-s*.025);mesh(new T.CylinderGeometry(.012,.012,.004,20).rotateX(Math.PI/2),m,g).position.set(e*.05,0,-s*.043)}g.position.set(x,-.03,z);g.visible=false;table.add(g);handles.push(g)}
  // palla: cuoio crema con tre fasce cucite
  ballM=mesh(new T.SphereGeometry(F.r,40,28),new T.MeshStandardMaterial({roughness:.42,map:canvasTex(1024,512,(x,w,h)=>{x.fillStyle='#ece2ca';x.fillRect(0,0,w,h);x.fillStyle='#c9432f';for(let i=0;i<3;i++){x.beginPath();for(let j=0;j<=64;j++){const u=j/64*w;x.lineTo(u,h*(.5+.30*Math.sin(j/64*Math.PI*2+i*2.094))-24)}for(let j=64;j>=0;j--){const u=j/64*w;x.lineTo(u,h*(.5+.30*Math.sin(j/64*Math.PI*2+i*2.094))+24)}x.fill();x.strokeStyle='#6d5a41';x.lineWidth=3;x.stroke()}})}),table,true,true);
  // contatto morbido sotto i pezzi
  const bt=canvasTex(128,128,(x,w)=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(4,10,4,.75)');g.addColorStop(.62,'rgba(4,10,4,.6)');g.addColorStop(.8,'rgba(4,10,4,.2)');g.addColorStop(1,'rgba(4,10,4,0)');x.fillStyle=g;x.fillRect(0,0,w,w)});
  blobs=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:bt,transparent:true,depthWrite:false,toneMapped:false}),15);blobs.renderOrder=1;blobs.frustumCulled=false;table.add(blobs);
  dots=new T.InstancedMesh(new T.CircleGeometry(.0052,18).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95,depthWrite:false,toneMapped:false}),64);dots.renderOrder=2;dots.frustumCulled=false;dots.count=0;table.add(dots);for(let i=0;i<64;i++)dots.setColorAt(i,new T.Color(1,1,1));
  ring=mesh(new T.RingGeometry(.0165,.0195,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:new T.Color(1.6,1.15,.4),transparent:true,depthWrite:false}),table);ring.renderOrder=2;ring.visible=false;
  makeBoard(0,brass);await makeHands();
  try{await document.fonts.load('40px "Alfa Slab One"')}catch{}
  drawBoard();sync(1/60,true);
}

/* ---------- lavagnetta con punteggio e pulsanti ---------- */
const BW=.44,BH=.20,BTN=()=>AR?[['new','Ricomincia'],['lv',LV[level]],['size','Misura '+Math.round(scl*100)+'%'],['legs',legs?'Appoggia':'Usa gambe'],['exit','Esci']]:[['new','Nuova partita'],['lv',LV[level]],['exit','Esci']];
function makeBoard(_,brass){const c=document.createElement('canvas');c.width=1100;c.height=500;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const g=new T.Group();
  const w=new T.MeshStandardMaterial({color:0x4a2b18,roughness:.4});const f=mesh(new T.BoxGeometry(BW+.024,BH+.024,.012),w,g,true);f.position.z=-.0068;const p=mesh(new T.PlaneGeometry(BW,BH),new T.MeshStandardMaterial({map:t,roughness:.75,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.35}),g);
  for(const s of[-1,1]){const o=mesh(new T.CylinderGeometry(.004,.004,.09,12),brass,g,true);o.position.set(s*.16,-BH/2-.04,-.008)}
  g.position.set(0,.185,-.475);g.rotation.x=-.16;table.add(g);board={c,t,g,p,hot:-1}}
const MSG={start:'Schicchera alla base della miniatura!',go:'Ancora tua: continua l\'azione.',miss:'Palla mancata: cambio.',lost:'Palla intercettata: cambio.',foul:'Avversario colpito prima della palla: cambio.',three:'Tre tocchi con la stessa miniatura: cambio.',eight:'Otto tocchi: cambio.',out:'Palla fuori: cambio.',goal:'Gol!',own:'Autogol!',far:'Tiro partito dalla tua metà: non vale.',over:''};
const LV=['Facile','Medio','Difficile'];
const line=()=>danger()&&M.phase!=='over'?'Palla in area: impugna la stecca rossa!':M.msg==='start'&&M.phase==='aim'&&mode==='xr'?'Dito dietro la base: i puntini mostrano il tiro.':M.phase==='over'?(M.score[0]>M.score[1]?'Partita finita: hai vinto!':'Partita finita: vince Maestrale.')+` Si ricomincia fra ${Math.max(1,Math.ceil(overT))}.`:M.msg==='own'&&M.phase==='aim'?(M.side===1?'Autogol di Maestrale: punto tuo! Batte Maestrale.':'Autogol: punto a Maestrale. Tocca a te.'):M.phase==='move'?'Palla in gioco':(MSG[M.msg]||'')+(M.msg==='go'&&M.side===1?'':M.side===0?(M.msg==='go'||M.msg==='start'?'':' Tocca a te.'):' Tocca a Maestrale.');
const inArea=()=>M.s.b.x<-.44&&Math.abs(M.s.b.z)<.24,danger=()=>M.side===1&&inArea();
function drawBoard(){if(!board)return;const x=board.c.getContext('2d'),W=1100,H=500;x.fillStyle='#1c2623';x.fillRect(0,0,W,H);x.globalAlpha=.05;x.fillStyle='#fff';for(let i=0;i<70;i++)x.fillRect((i*977)%W,(i*613)%H,190,2);x.globalAlpha=1;
  x.textBaseline='middle';x.font='400 62px "Alfa Slab One",Rockwell,serif';x.textAlign='left';x.fillStyle='#ef8a72';x.fillText(NAMES[0],46,80);x.textAlign='right';x.fillStyle='#76c3c8';x.fillText(NAMES[1],W-46,80);
  x.textAlign='center';x.fillStyle='#f6ecd6';x.font='400 104px "Alfa Slab One",Rockwell,serif';x.fillText(M.score[0]+' : '+M.score[1],W/2,84);
  x.font='600 40px Rubik,sans-serif';let l=M.msg==='go'&&M.phase==='aim'&&M.side===1&&!danger()?'Azione di Maestrale':line();const wd=l.split(' ');let a='',L=[];for(const w of wd){if(x.measureText(a+w).width>W-90){L.push(a);a=''}a+=w+' '}L.push(a);L.slice(0,2).forEach((s,i)=>x.fillText(s.trim(),W/2,(L.length>1?186:206)+i*48));
  x.font='400 34px Rubik,sans-serif';x.fillStyle='#d9cba9';x.fillText(M.phase==='over'?'':`Tocchi: ${M.last<0?0:M.run} di ${RULES.perPlayer} con la stessa miniatura, ${M.total} di ${RULES.perMove} nell'azione`,W/2,292);
  const bs=BTN(),bw=1035/bs.length;bs.forEach((b,i)=>{const X=40+i*bw,w=bw-15;x.fillStyle=board.hot===i?'#e0a63a':'#f1e6cf';x.beginPath();x.roundRect(X,352,w,112,16);x.fill();x.fillStyle='#21150c';x.font=`600 ${AR?31:42}px Rubik,sans-serif`;x.fillText(b[1],X+w/2,410)});
  board.t.needsUpdate=true;$('s1').textContent=`${NAMES[0]} ${M.score[0]} : ${M.score[1]} ${NAMES[1]}`;$('s2').textContent=l}
const btnAt=uv=>{const x=uv.x*1100,y=(1-uv.y)*500;if(y<345||y>472)return-1;const n=BTN().length,w=1035/n,i=Math.floor((x-40)/w);return i>=0&&i<n&&x-40-i*w<w-15?i:-1};
function press(i){click(.7,1800,table);const k=BTN()[i]?.[0];if(k==='new')restart();else if(k==='lv'){level=(level+1)%3;setLevel()}else if(k==='size'){scl=SIZES[(SIZES.indexOf(scl)+1)%SIZES.length];fit()}else if(k==='legs'){legs=!legs;fit();if(!legs)snap()}else if(k==='exit')R.xr.isPresenting?R.xr.getSession().end():menu()}
function setLevel(){try{localStorage.setItem('colpo-livello',level)}catch{}document.querySelectorAll('#lv button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.l===level));M.s.keep[1]=[.6,1,1.5][level];drawBoard()}
function restart(){M=newMatch();ai=aiShot=null;aim=null;drags.forEach(d=>d.k=null);setLevel();dirty=true}

/* ---------- suono sintetico ---------- */
let AC=null,NB=null;const audio=()=>{if(AC){AC.resume();return}try{AC=new(window.AudioContext||window.webkitAudioContext)();NB=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch{}};
function out(x,z){const p=AC.createPanner();p.panningModel='HRTF';p.refDistance=.6;const w=table.localToWorld(V3(x||0,.02,z||0));p.positionX.value=w.x;p.positionY.value=w.y;p.positionZ.value=w.z;p.connect(AC.destination);return p}
function knock(v,f,dec,x,z,noise=.5){if(!AC||v<.02)return;const t=AC.currentTime,o=out(x,z),g=AC.createGain(),a=clamp(v,.02,1);g.connect(o);g.gain.setValueAtTime(a*.5,t);g.gain.exponentialRampToValueAtTime(.0008,t+dec);
  for(const[m,k]of[[1,1],[2.76,.4],[5.4,.18]]){const s=AC.createOscillator(),q=AC.createGain();s.frequency.value=f*m*(1+Math.random()*.04);q.gain.value=k*(1-noise);s.connect(q).connect(g);s.start(t);s.stop(t+dec)}
  const n=AC.createBufferSource(),b=AC.createBiquadFilter(),q=AC.createGain();n.buffer=NB;b.type='bandpass';b.frequency.value=f*2.2;b.Q.value=.9;q.gain.setValueAtTime(noise*2,t);q.gain.exponentialRampToValueAtTime(.001,t+dec*.4);n.connect(b).connect(q).connect(g);n.start(t,Math.random()*.5,dec)}
const click=(v,f)=>knock(v*.4,f,.05,0,-.4);
function cheer(win){if(!AC)return;[0,.13,.26,.45].forEach((d,i)=>setTimeout(()=>knock(.7,(win?[523,659,784,1047]:[392,349,311,262])[i],.7,0,-.4,.03),d*1000))}
const SND={ball:e=>knock(e.v*.5,1150,.07,e.x,e.z,.45),base:e=>knock(e.v*.6,820,.1,e.x,e.z,.35),board:e=>knock(e.v*.5,310,.13,e.x,e.z,.5),post:e=>knock(e.v*.6,2350,.7,e.x,e.z,.04),save:e=>knock(e.v*.5,560,.1,e.x,e.z,.5),bounce:e=>knock(e.v*.3,240,.08,e.x,e.z,.7),out:()=>0,goal:e=>cheer(e.team===0)};

/* ---------- mani ---------- */
const drags=[0,1].map(i=>({i,ctrl:null,hand:null,k:null,start:V3(),cur:V3(),tip:V3(),prev:null,vel:V3(),src:null,cool:0,hist:[],sel:false,grip:false,was:false,arm:null}));
async function makeHands(){const skin=skinM=new T.MeshStandardMaterial({color:0xc78e6b,roughness:.55,envMapIntensity:.9}),GL=new GLTFLoader();
  const parse=h=>new Promise((a,b)=>GL.parse(bytes(HANDS[h]),'',a,b));
  for(const d of drags){d.ctrl=R.xr.getController(d.i);d.hand=R.xr.getHand(d.i);rig.add(d.ctrl,d.hand);d.models={};
    d.ray=mesh(new T.CylinderGeometry(.0012,.0004,1,8).rotateX(-Math.PI/2).translate(0,0,-.5),new T.MeshBasicMaterial({color:0xffe2ad,transparent:true,opacity:.35,depthWrite:false}),d.ctrl);d.ray.visible=false;d.dot=mesh(new T.SphereGeometry(.0055,20,14),new T.MeshStandardMaterial({color:0xe0a63a,roughness:.3}),d.ctrl,true);d.dot.position.copy(TIP);d.dot.visible=false;
    d.ctrl.addEventListener('connected',async e=>{d.src=e.data;d.prev=null;const h=e.data.handedness==='left'?'left':'right';
      if(e.data.hand){if(!d.models[h]){const g=new T.Group();d.hand.add(g);d.models[h]={g,m:new XRHandMeshModel(g,d.hand,null,h,{load:(u,cb)=>parse(h).then(x=>{x.scene.traverse(o=>{if(o.isMesh){o.material=skin;o.renderOrder=-10}});cb(x)})})}}for(const k in d.models)d.models[k].g.visible=k===h;if(d.fist)d.fist.visible=false}
      else{const x=await parse(h);if(d.fist)d.ctrl.remove(d.fist);d.fist=fist(x.scene,skin);d.ctrl.add(d.fist);d.fist.visible=!AR;d.dot.visible=AR}});
    d.ctrl.addEventListener('disconnected',()=>{d.src=null;d.sel=d.grip=d.was=false;d.arm=null;d.dot.visible=false;release(d,true);d.ray.visible=false;if(d.fist)d.fist.visible=false;for(const k in d.models)d.models[k].g.visible=false});
    d.ctrl.addEventListener('selectstart',()=>{d.sel=true;grab(d)});d.ctrl.addEventListener('selectend',()=>{d.sel=false;if((d.mv||d.k===0)&&closed(d))return;release(d)})}}
function fist(sc,skin){ // con i controller: mano a indice teso
  const B={};sc.traverse(o=>{B[o.name]=o;if(o.isMesh){o.material=skin;o.castShadow=true;o.frustumCulled=false}});
  const curl=(f,A,names)=>names.forEach((n,k)=>{const b=B[f+n];if(!b||!A[k])return;const ax=V3(1,0,0).applyQuaternion(b.quaternion),q=new T.Quaternion().setFromAxisAngle(ax,-A[k]),p=b.position.clone();for(const m of names.slice(k)){const c=B[f+m];if(!c)continue;c.position.sub(p).applyQuaternion(q).add(p);c.quaternion.premultiply(q)}});
  const N=['-finger-phalanx-proximal','-finger-phalanx-intermediate','-finger-phalanx-distal','-finger-tip'];curl('index',[.12,.2,.12],N);curl('middle',[1.15,1.5,.9],N);curl('ring',[1.25,1.5,.9],N);curl('pinky',[1.3,1.45,.9],N);curl('thumb',[.1,.45,.5],['-metacarpal','-phalanx-proximal','-phalanx-distal','-tip']);
  const g=new T.Group(),h=new T.Group();h.add(sc);g.add(h);const q=B['index-finger-phalanx-proximal'].quaternion.clone().invert();h.quaternion.copy(q);h.position.copy(B['index-finger-tip'].position.clone().applyQuaternion(q)).negate().add(V3(0,-.012,-.045));return g}
const TIP=V3(0,-.012,-.045),ray=new T.Raycaster(),tmp=V3(),PL=new T.Plane(),loc=v=>table.worldToLocal(v);
const mine=()=>mode!=='menu'&&M.phase==='aim'&&M.side===0;
const eligible=p=>p.team===0&&!p.keeper;
function rayOf(d){d.ctrl.updateWorldMatrix(true,false);const o=V3().setFromMatrixPosition(d.ctrl.matrixWorld),q=V3(0,0,-1).transformDirection(d.ctrl.matrixWorld);return{o,q}}
function handPos(d,v){const j=d.src?.hand&&d.hand.joints?.wrist;if(j&&j.visible)return v.setFromMatrixPosition(j.matrixWorld);return v.setFromMatrixPosition(d.ctrl.matrixWorld)}
function pinchPos(d,v){const j=d.src?.hand&&d.hand.joints?.['index-finger-tip'];return j&&j.visible?v.setFromMatrixPosition(j.matrixWorld):handPos(d,v)}
function pick(d){ // la miniatura più vicina al raggio, o alla mano
  const{o,q}=rayOf(d);loc(o);const c=V3().copy(q).transformDirection(table.matrixWorld.clone().invert());let b=null,bs=.055;
  for(const p of M.s.f){const k=p.keeper&&p.team===0;if(!(k||(eligible(p)&&mine())))continue;const w=k?V3(p.x-GRIPX,.02,p.z):V3(p.x,.02,p.z),t=Math.max(0,w.clone().sub(o).dot(c)),r=o.clone().addScaledVector(c,t).distanceTo(w),s=Math.min(r/(1+t*.8),pinchPos(d,V3()).applyMatrix4(table.matrixWorld.clone().invert()).distanceTo(w)-.02);if(s<bs){bs=s;b=p.id}
  }return b}
// presa a mano piena: pugno chiuso o pizzico
const joint=(d,n)=>{const j=d.src?.hand&&d.hand.joints?.[n];return j&&j.visible?V3().setFromMatrixPosition(j.matrixWorld):null};
function closed(d){if(!d.src)return false;if(d.src.hand){const a=joint(d,'middle-finger-tip'),b=joint(d,'middle-finger-metacarpal');if(a&&b)d.grip=a.distanceTo(b)<(d.grip?.105:.085)}else d.grip=false;return d.sel||d.grip}
function gripPos(d){const a=joint(d,'middle-finger-phalanx-proximal'),b=joint(d,'thumb-phalanx-distal');return a&&b?a.add(b).multiplyScalar(.5):V3().setFromMatrixPosition(d.ctrl.matrixWorld)}
// distanza reale, in metri, fra la mano e una maniglia lunga 2h lungo x; col controller vale anche il raggio
function reach(d,x,y,z,h){const s=world.scale.x,f=v=>{loc(v);return Math.hypot(Math.max(0,Math.abs(v.x-x)-h),v.y-y,v.z-z)*s};let r=Math.min(f(gripPos(d)),f(pinchPos(d,V3())));if(!d.src?.hand){const{o,q}=rayOf(d),c=table.localToWorld(V3(x,y,z)),t=c.clone().sub(o).dot(q);if(t>0)r=Math.min(r,o.addScaledVector(q,t).distanceTo(c)*1.2)}return r}
function handleAt(d){if(!AR)return-1;let b=-1,m=.06;HANDLES.forEach(([x,z],i)=>{const r=reach(d,x,-.03,z,.06);if(r<m){m=r;b=i}});return b}
const rodNear=d=>{const p=M.s.f[0];return!drags.some(o=>o.k===0)&&reach(d,p.x-GRIPX,.019,p.z,.04)<(inArea()?.11:.06)};
function takeRod(d){d.k=0;d.arm=null;d.start.copy(gripPos(d));d.z0=M.s.f[0].z;knock(.2,900,.05,-.65,d.z0);buzz(d,.3,25)}
function boardHit(d){const{o,q}=rayOf(d);ray.set(o,q);const h=ray.intersectObject(board.p)[0];return h?btnAt(h.uv):-1}
function grab(d){audio();if(mode!=='xr')return;const b=boardHit(d);if(b>=0){press(b);return}if(d.k!=null||d.mv)return;const hn=handleAt(d);if(hn>=0){takeTable(d,hn);return}if(rodNear(d)){takeRod(d);return}const id=pick(d);if(id==null)return;if(id===0){takeRod(d);return}d.k=id;handPos(d,d.start);d.z0=M.s.f[id].z;knock(.12,1500,.04,M.s.f[id].x,M.s.f[id].z);buzz(d,.25,20)}
function pull(d){handPos(d,d.cur);const q=table.getWorldQuaternion(new T.Quaternion()).invert(),v=d.start.clone().sub(d.cur).applyQuaternion(q);return{vx:v.x*13,vz:v.z*13,loft:clamp((v.y-.035)/.07,0,1)}}
function release(d,cancel){if(d.mv){d.mv=null;drags.forEach(o=>o.mv&&anchor(o))}const id=d.k,near=d.arm&&handPos(d,V3()).distanceTo(d.start)<.032;d.k=null;if(id==null)return;const p=M.s.f[id];if(p.keeper){p.tz=null;return}const a=cancel||near?null:pull(d);aim=null;if(a&&mine()&&Math.hypot(a.vx,a.vz)>.28)fire(id,a.vx,a.vz,a.loft,d)}
function buzz(d,a,ms){try{d.src?.gamepad?.hapticActuators?.[0]?.pulse(a,ms)}catch{}}
// aiuto di mira: entro un piccolo angolo la corsa viene portata sulla palla; lo scarto rimasto decide il taglio
const AID=[.21,.07,0];
function help(id,vx,vz){const p=M.s.f[id],b=M.s.b,x=b.x-p.x,z=b.z-p.z,L=Math.hypot(x,z),v=Math.hypot(vx,vz);if(!AID[level]||L<1e-3||v<1e-6)return{vx,vz};
  const to=Math.atan2(z,x);let e=Math.atan2(vz,vx)-to;e=Math.atan2(Math.sin(e),Math.cos(e));const w=Math.asin(Math.min(.98,(F.R+F.r)/L)),m=w+AID[level];if(Math.abs(e)>=m)return{vx,vz};
  const a=to+e*.85*w/m,V=level?v:Math.max(v,Math.min(F.maxFlick,Math.sqrt(.3+3.5*Math.max(0,L-F.R-F.r))));return{vx:Math.cos(a)*V,vz:Math.sin(a)*V}}
// mira col dito: la linea va dalla punta dell'indice al centro della miniatura, e resta ferma durante la schicchera
function arming(d,t,dt){const s=world.scale.x,ok=mine()&&!d.mv&&(d.k==null||(d.k!==0&&handPos(d,V3()).distanceTo(d.start)<.032)),v=d.hist.length?d.hist[d.hist.length-1].length()*s:0;
  if(!ok){d.arm=null;return}
  if(v<.25){const R1=Math.min(.085/s,.14);let b=null,bs=R1;if(t.y<.055/s&&t.y>-.03)for(const p of M.s.f)if(eligible(p)){const r=Math.hypot(p.x-t.x,p.z-t.z)-(d.arm?.id===p.id?.012:0);if(r<bs&&r>F.R*.5){bs=r;b=p}}
    if(b){let x=b.x-t.x,z=b.z-t.z;const n=Math.hypot(x,z);x/=n;z/=n;const a=d.arm;if(a?.id===b.id){const k=1-Math.exp(-dt*10);a.x+=(x-a.x)*k;a.z+=(z-a.z)*k;const m=Math.hypot(a.x,a.z)||1;a.x/=m;a.z/=m;a.t=0;a.r=n}else d.arm={id:b.id,x,z,t:0,r:n}}else if(d.arm)d.arm.t+=dt}
  else if(d.arm)d.arm.t+=dt;
  if(d.arm&&d.arm.t>.45)d.arm=null;const a=d.arm;if(a&&!(aim?.finger&&aim.r<a.r)&&(!aim||aim.finger))aim={id:a.id,vx:a.x*1.3,vz:a.z*1.3,loft:0,finger:true,r:a.r}}
function fire(id,vx,vz,loft,d){if(M.side===0)({vx,vz}=help(id,vx,vz));drags.forEach(o=>o.arm=null);const v=Math.hypot(vx,vz),k=v>F.maxFlick?F.maxFlick/v:1;shoot(M,id,vx*k,vz*k,loft);const p=M.s.f[id];knock(.25+v*.3,980,.09,p.x,p.z,.4);if(d)buzz(d,clamp(.3+v*.3,0,1),45);drawBoard();dirty=true}
function hands(dt){
  let hot=-1,hi=null;hotH=-1;if(aim?.finger)aim=null;for(const d of drags){if(!d.src)continue;if(d.mv)moveTable(d,dt);d.ctrl.updateWorldMatrix(true,true);d.hand.updateWorldMatrix(true,true);const isH=!!d.src.hand;if(isH){const m=d.models[d.src.handedness==='left'?'left':'right'];if(m&&d.hand.joints&&Object.keys(d.hand.joints).length>20)m.m.updateMesh()}
    // pugno che si chiude su una maniglia o sulla stecca
    const c=closed(d);if(c&&d.k==null&&!d.mv){const hn=d.was?-1:handleAt(d);if(hn>=0)takeTable(d,hn);else if((!d.was||(isH&&danger()))&&rodNear(d))takeRod(d)}else if(!c&&(d.mv||d.k===0))release(d);d.was=c;
    // punta dell'indice: colpo diretto
    const j=d.hand.joints?.['index-finger-tip'],ok=!isH||(j&&j.visible);if(ok){const t=isH?V3().setFromMatrixPosition(j.matrixWorld):TIP.clone().applyMatrix4(d.ctrl.matrixWorld);loc(t);d.cool-=dt;
      if(d.prev){d.hist.push(t.clone().sub(d.prev).divideScalar(Math.max(dt,.004)));if(d.hist.length>3)d.hist.shift();d.vel.copy(d.hist.reduce((a,b)=>b.length()>a.length()?b:a,V3()));
        arming(d,t,dt);const A=d.arm,sp=Math.hypot(d.vel.x,d.vel.z);const snapF=isH&&d.k!=null&&!M.s.f[d.k].keeper&&handPos(d,V3()).distanceTo(d.start)<.03;if((d.k==null||snapF)&&!d.mv&&d.cool<=0&&mine()&&sp*(isH?world.scale.x:1)>(isH?.35:.22)&&sp<(isH?9/world.scale.x:9)&&Math.min(t.y,d.prev.y)<.03&&t.y>-.03){const ax=d.prev.x,az=d.prev.z,ex=t.x-ax,ez=t.z-az,L=ex*ex+ez*ez||1e-9;let b=null,bt=2;
          for(const p of M.s.f)if(eligible(p)){const u=clamp(((p.x-ax)*ex+(p.z-az)*ez)/L,0,1),r=Math.hypot(ax+ex*u-p.x,az+ez*u-p.z);if(r<F.R+(A?.id===p.id?.016:.008)&&u<bt&&(p.x-ax)*d.vel.x+(p.z-az)*d.vel.z>0){bt=u;b=p}}
          if(b){let nx=b.x-ax,nz=b.z-az;const n=Math.hypot(nx,nz)||1;nx=nx/n*.4+d.vel.x/sp*.6;nz=nz/n*.4+d.vel.z/sp*.6;const set=A?.id===b.id&&(A.x*d.vel.x+A.z*d.vel.z)/sp>.35;if(set){nx=A.x;nz=A.z}const m=Math.hypot(nx,nz)||1,v=Math.min(F.maxFlick,sp*1.25);d.cool=.5;d.k=null;aim=null;fire(b.id,nx/m*v,nz/m*v,clamp((-d.vel.y/sp-(set?.5:.25))*1.6,0,1),d)}}}
      // pulsanti toccati col dito
      const bl=board.g.worldToLocal(table.localToWorld(t.clone()));if(bl.z<.006&&bl.z>-.03&&Math.abs(bl.x)<BW/2&&Math.abs(bl.y)<BH/2){const i=btnAt({x:bl.x/BW+.5,y:bl.y/BH+.5});if(i>=0&&!d.poked){d.poked=true;press(i)}}else d.poked=false;
      d.prev=t}else d.prev=null;
    const bh=boardHit(d);if(bh>=0)hot=bh;if(d.k==null){const hn=d.mv||bh>=0?-1:handleAt(d),id=bh>=0||hn>=0||d.mv||d.arm?null:pick(d);if(id!=null)hi=id;const fr=hn>=0&&!isH;if(hn>=0)hotH=hn;d.ray.visible=bh>=0||id!=null||fr;if(fr)d.ray.scale.z=.35;else if(d.ray.visible){const{o}=rayOf(d);const w=bh>=0?board.g.getWorldPosition(V3()):table.localToWorld(V3(M.s.f[id].x,.02,M.s.f[id].z));d.ray.scale.z=Math.max(.05,o.distanceTo(w)*.9)}}
    else{hi=d.k;d.ray.visible=false;const p=M.s.f[d.k];if(p.keeper){d.cur.copy(gripPos(d));const q=table.getWorldQuaternion(new T.Quaternion()).invert();p.tz=d.z0+d.cur.clone().sub(d.start).applyQuaternion(q).z*1.1/world.scale.x}else if(!d.arm){const a=pull(d);aim={id:d.k,...a}}}
    const g=d.src.gamepad;if(g&&!isH){const x=g.axes[2]||0,y=g.axes[3]||0;if(Math.abs(x)>.7){if(!d.turn){d.turn=true;orbitRig(Math.sign(x)*Math.PI/6)}}else if(Math.abs(x)<.3)d.turn=false;if(Math.abs(y)>.5&&Math.abs(x)<.5){if(!AR)world.position.y=clamp(world.position.y-y*dt*.25,-.5,.45);else if(!legs){surf=clamp(surf-y*dt*.15,0,1.4);rest()}};if(g.buttons[4]?.pressed||g.buttons[5]?.pressed){if(!d.rec){d.rec=true;recenter()}}else d.rec=false}}
  if(hot!==board.hot){board.hot=hot;drawBoard()}
  handles.forEach((g,i)=>{const on=drags.some(d=>d.mv?.n===i);g.children[0].material.emissive.setHex(on?0xb06a10:hotH===i?0x6a4210:0x1c1005)});return hi}
let hotH=-1;
// ---- realtà aumentata: misura, appoggio, spostamento
const yaw=d=>{const f=V3(0,0,-1).transformDirection(d.ctrl.matrixWorld);return Math.atan2(-f.x,-f.z)};
const rest=()=>{if(AR)world.position.y=legs?0:surf-.72*scl};
function fit(){const s=AR?scl:1,l=!AR||legs;world.scale.setScalar(s);tableLow.visible=l;floorSh.visible=AR;handles.forEach(g=>g.visible=AR);floorSh.position.y=l?.004:.7205;floorSh.scale.set(l?2.3:1.95,1,l?1.6:1.32);lamp.intensity=7.6*s*s;lamp.shadow.camera.near=.55*s;lamp.shadow.camera.far=1.5*s;lamp.shadow.camera.updateProjectionMatrix();rest();
  try{localStorage.setItem('colpo-gambe',legs?'1':'0');localStorage.setItem('colpo-scala',scl)}catch{}dirty=true;drawBoard()}
function snap(){ // se il Quest conosce i mobili della stanza, appoggia il campo sul tavolo più vicino
  if(!AR||legs||!planes)return false;const f=R.xr.getFrame?.(),ref=R.xr.getReferenceSpace();if(!f)return false;let b=null,bd=1e9;const me=V3().setFromMatrixPosition(R.xr.getCamera().matrixWorld);rig.updateMatrixWorld(true);
  for(const p of planes){if(p.orientation!=='horizontal'||!/table|desk/.test(p.semanticLabel||''))continue;const o=f.getPose(p.planeSpace,ref);if(!o)continue;const m=new T.Matrix4().fromArray(o.transform.matrix).premultiply(rig.matrixWorld),xs=p.polygon.map(v=>v.x),zs=p.polygon.map(v=>v.z),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),c=V3((x0+x1)/2,0,(z0+z1)/2).applyMatrix4(m),d=Math.hypot(c.x-me.x,c.z-me.z);if(d<bd){bd=d;const w=x1-x0,h=z1-z0,long=w>=h,a=V3(long?1:0,0,long?0:1).transformDirection(m);b={c,a,L:Math.max(w,h),S:Math.min(w,h)}}}
  if(!b)return false;scl=SIZES.find(s=>1.64*s<=b.L+.02&&1.01*s<=b.S+.02)||SIZES[SIZES.length-1];let y=Math.atan2(-b.a.z,b.a.x);const n=V3(Math.sin(y),0,Math.cos(y));if(n.dot(me.clone().sub(b.c))<0)y+=Math.PI; // il giocatore resta sul lato lungo
  surf=b.c.y;world.position.set(b.c.x,0,b.c.z);world.rotation.y=y;fit();return true}
function anchor(d){world.updateMatrixWorld(true);const p=gripPos(d);Object.assign(d.mv,{p,q:world.worldToLocal(p.clone()),y:yaw(d),r:world.rotation.y,s:surf,pair:null})}
function takeTable(d,n){d.arm=null;d.mv={n,t:0,on:false};anchor(d);knock(.15,1500,.05,HANDLES[n][0],HANDLES[n][1]);buzz(d,.3,30)}
// il punto afferrato resta sotto la mano; con due mani il tavolo segue la linea fra le due
function moveTable(d,dt){const m=d.mv,p=gripPos(d);m.t+=dt;if(!m.on){if(m.t<.15||p.distanceTo(m.p)<.015)return;m.on=true;anchor(d);return}
  const o=drags.find(e=>e!==d&&e.mv?.on);let q=m.q,c=p,r;
  if(o){if(o.i<d.i)return;const P=gripPos(o),a=Math.atan2(p.z-P.z,P.x-p.x);c=p.clone().add(P).multiplyScalar(.5);if(!m.pair){world.updateMatrixWorld(true);m.pair={a,r:world.rotation.y,q:world.worldToLocal(c.clone()),y:c.y,s:surf}}q=m.pair.q;r=m.pair.r+Math.atan2(Math.sin(a-m.pair.a),Math.cos(a-m.pair.a))}
  else{let a=yaw(d)-m.y;a=Math.atan2(Math.sin(a),Math.cos(a));r=m.r+Math.sign(a)*Math.max(0,Math.abs(a)-.1);r=world.rotation.y+(r-world.rotation.y)*Math.min(1,dt*10)}
  const s=world.scale.x,C=Math.cos(r)*s,S=Math.sin(r)*s;world.rotation.y=r;world.position.x=c.x-(q.x*C+q.z*S);world.position.z=c.z-(-q.x*S+q.z*C);
  if(!legs){const h=o?c.y-m.pair.y:p.y-m.p.y;surf=clamp((o?m.pair.s:m.s)+Math.sign(h)*Math.max(0,Math.abs(h)-.03),0,1.4)}rest();world.updateMatrixWorld(true);dirty=true}
function orbitRig(a){if(AR){world.rotation.y+=a/2;return}const c=V3();R.xr.getCamera().getWorldPosition(c);const q=new T.Matrix4().makeRotationY(a);rig.applyMatrix4(q);rig.updateMatrixWorld(true)}
function recenter(){rig.position.set(0,0,0);rig.quaternion.identity();rig.updateMatrixWorld(true);const c=R.xr.getCamera(),p=V3().setFromMatrixPosition(c.matrixWorld),f=V3(0,0,-1).transformDirection(c.matrixWorld),y=Math.atan2(-f.x,-f.z);rig.rotation.y=-y;p.applyAxisAngle(V3(0,1,0),-y);rig.position.set(-p.x,0,.74-p.z);world.position.y=clamp(p.y-.62-TOP,-.5,.12);if(Math.abs(world.position.y)<.06)world.position.y=0;world.position.x=world.position.z=0;world.rotation.y=0;if(AR){rig.position.z=.505*scl+.26-p.z;rig.updateMatrixWorld(true);rest();snap()}}

/* ---------- schermo piatto ---------- */
const O={az:0,el:.62,d:1.45,taz:null},pts=new Map();let fd=null,pz=0;
function orbit(){const t=V3(0,TOP+world.position.y+.0,0);if(innerWidth<innerHeight)t.y-=.02;cam.position.set(t.x+O.d*Math.cos(O.el)*Math.sin(O.az),t.y+O.d*Math.sin(O.el),t.z+O.d*Math.cos(O.el)*Math.cos(O.az));cam.lookAt(t)}
const onPitch=e=>{ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);PL.set(V3(0,1,0),-(TOP+world.position.y+.006));const h=ray.ray.intersectPlane(PL,V3());return h&&loc(h)};
const el=R.domElement;el.addEventListener('pointerdown',e=>{if(mode!=='flat')return;audio();el.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size>1){fd=null;aim=null;pz=0;return}const h=onPitch(e);if(!h)return;let b=null,bd=.05;for(const p of M.s.f){const k=p.keeper&&p.team===0;if(!k&&!(eligible(p)&&mine()))continue;const r=Math.min(Math.hypot(p.x-h.x,p.z-h.z),(()=>{const s=table.localToWorld(V3(p.x,.03,p.z)).project(cam);return Math.hypot((s.x+1)/2*innerWidth-e.clientX,(1-s.y)/2*innerHeight-e.clientY)<26?.02:9})());if(r<bd){bd=r;b=p.id}}if(b!=null)fd={id:b,x:h.x,z:h.z,z0:M.s.f[b].z}});
el.addEventListener('pointermove',e=>{const o=pts.get(e.pointerId);if(!o)return;const dx=e.clientX-o[0],dy=e.clientY-o[1];pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size>1){const[a,b]=[...pts.values()],z=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pz)O.d=clamp(O.d*pz/z,.5,2.1);pz=z;return}
  if(fd){const h=onPitch(e);if(!h)return;if(M.s.f[fd.id].keeper)M.s.f[fd.id].tz=fd.z0+h.z-fd.z;else aim={id:fd.id,vx:(fd.x-h.x)*8,vz:(fd.z-h.z)*8,loft:lob?.7:0}}else{O.az-=dx*.005;O.el=clamp(O.el+dy*.004,.12,1.45);O.taz=null}});
const up=e=>{if(!pts.delete(e.pointerId))return;pz=0;if(fd){const p=M.s.f[fd.id];if(p.keeper)p.tz=null;else if(aim&&mine()&&Math.hypot(aim.vx,aim.vz)>.28&&e.type==='pointerup')fire(fd.id,aim.vx,aim.vz,aim.loft);fd=null;aim=null}};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
el.addEventListener('wheel',e=>{e.preventDefault();O.d=clamp(O.d*(1+e.deltaY*.001),.5,2.1)},{passive:false});

/* ---------- aggiornamento ---------- */
const qa=new T.Quaternion(),ax=V3();
function sync(dt,force){const s=M.s;
  s.f.forEach((p,i)=>{const g=mini[i],w=wobble[i];g.position.set(p.x,0,p.z);const Ax=clamp((p.vx-w.pv[0])*4,-6,6),Az=clamp((p.vz-w.pv[1])*4,-6,6);w.pv=[p.vx,p.vz];w.vx+=(-w.x*520-w.vx*13)*dt-Ax*.35*(p.keeper?.2:1);w.vz+=(-w.z*520-w.vz*13)*dt-Az*.35*(p.keeper?.2:1);w.x=clamp(w.x+w.vx*dt,-.16,.16);w.z=clamp(w.z+w.vz*dt,-.16,.16);if(Math.abs(w.x)+Math.abs(w.z)+Math.abs(w.vx)*.02>.0008)dirty=true;
    ax.set(w.z,0,-w.x);const a=ax.length();g.quaternion.setFromAxisAngle(V3(0,1,0),p.a+Math.PI);if(a>1e-5){qa.setFromAxisAngle(ax.divideScalar(a),a);g.quaternion.premultiply(qa);g.position.y=Math.sin(a)*F.R*.8}
    if(p.keeper)rods[p.team].position.set(p.x,0,p.z);D.position.set(p.x,.0009,p.z);D.quaternion.identity();D.scale.setScalar(.0375);D.updateMatrix();blobs.setMatrixAt(i,D.matrix)});
  const b=s.b,m=V3(b.x,b.y,b.z),d=m.clone().sub(ballM.position);ballM.position.copy(m);const L=Math.hypot(d.x,d.z);if(L>1e-6&&L<.2){qa.setFromAxisAngle(ax.set(d.z/L,0,-d.x/L),L/F.r);ballM.quaternion.premultiply(qa);dirty=true}
  D.position.set(b.x,.0008,b.z);D.scale.setScalar(.014*clamp(1-(b.y-F.r)*12,.01,1));D.updateMatrix();blobs.setMatrixAt(14,D.matrix);blobs.instanceMatrix.needsUpdate=true;if(force)dirty=true}
let lastAim=null,skip=false;
function drawAim(hi){ // puntini di gesso: corsa della miniatura e, nei livelli bassi, della palla
  if(aim&&lastAim===aim.id&&(skip=!skip))return;lastAim=aim?aim.id:null; // ricalcolo a fotogrammi alterni
  let n=0;const put=(x,z,s,c)=>{if(n>=64)return;D.position.set(x,.0014,z);D.scale.setScalar(s);D.quaternion.identity();D.updateMatrix();dots.setMatrixAt(n,D.matrix);dots.setColorAt(n,c);n++};const W=new T.Color(1,1,1),Y=new T.Color(1,.62,.05),Bc=new T.Color(.3,.9,1);
  if(aim&&Math.hypot(aim.vx,aim.vz)>.28){const c=clone(M.s),h=aim.ai?aim:help(aim.id,aim.vx,aim.vz);flick(c,aim.id,h.vx,h.vz,aim.loft);const p=c.f[aim.id];let lx=p.x,lz=p.z,bx=c.b.x,bz=c.b.z,nb=0;for(let i=0;i<300&&n<62;i++){step(c,1/120);if(!c.shot.touch){if(Math.hypot(p.x-lx,p.z-lz)>.022){lx=p.x;lz=p.z;put(lx,lz,1,aim.ai?Bc:aim.loft>.05?Y:W)}}else if(!aim.ai&&level<2&&nb<(level?8:30)){if(Math.hypot(c.b.x-bx,c.b.z-bz)>.022){bx=c.b.x;bz=c.b.z;nb++;put(bx,bz,.9,Y)}}else if(c.shot.touch)break;if(still(c))break}if(level===0&&!aim.ai&&c.shot.touch)put(c.b.x,c.b.z,2.1,Y)}
  dots.count=n;if(n){dots.instanceMatrix.needsUpdate=true;dots.instanceColor.needsUpdate=true}
  const id=aim?aim.id:hi;ring.visible=id!=null;if(id!=null){const p=M.s.f[id];ring.position.set(p.x,.0012,p.z)}}
let acc=0,last=0,warned=false,overT=0,idle=0;
function logic(dt){
  if(mode==='menu')return;
  if(M.phase==='move'){M.t+=dt;acc=Math.min(acc+dt,.06);while(acc>=1/240){step(M.s,1/240);acc-=1/240}dirty=true;
    for(const e of M.s.ev){SND[e.t]?.(e);if(e.t==='goal'){banner='gol';bannerT=1.6;drags.forEach(d=>buzz(d,.8,160))}if(e.t==='save'&&drags.some(d=>d.k===0))drags.forEach(d=>d.k===0&&buzz(d,.6,50))}M.s.ev.length=0;bannerT-=dt;
    if((M.t>.08&&(still(M.s)||M.t>6)&&bannerT<=0)||M.t>12){settle(M);ai=aiShot=null;idle=0;if(M.phase==='over'){cheer(M.score[0]>M.score[1]);overT=10;kickoff(M.s,0);dirty=true}drawBoard()}}
  else if(M.phase==='over'){const n=Math.ceil(overT);overT-=dt;if(overT<=0)restart();else if(Math.ceil(overT)!==n)drawBoard()} // a fine partita si riparte da soli
  else{const k=M.s.f;for(const i of[0,7]){const p=k[i];if(p.tz!=null){const z=p.z;p.z+=clamp(clamp(p.tz,-F.keeperZ,F.keeperZ)-p.z,-2.2*dt,2.2*dt);if(z!==p.z)dirty=true}}
    if(M.phase==='aim'&&M.side===1){if((idle+=dt)>15){idle=0;ai=aiShot=null;aim=null}if(aiShot){aiWait-=dt;aim={id:aiShot.id,vx:aiShot.vx,vz:aiShot.vz,loft:aiShot.loft,ai:true};if(aiWait<=0){const a=aiShot;aiShot=null;aim=null;fire(a.id,a.vx,a.vz,a.loft)}}
      else{ai??=think(M,SK[level]);const t=performance.now();let r;do r=ai.next();while(!r.done&&performance.now()-t<2.5);if(r.done){aiShot=r.value;aiWait=inArea()?2.8:1.3;ai=null}}}}}
// un errore nella giocata non deve fermare il gioco: palla al centro, punteggio salvo
function rescue(){kickoff(M.s,M.side);M.s.goal=null;M.s.out=false;M.phase='aim';M.msg='start';M.run=M.total=0;M.last=-1;ai=aiShot=aim=null;acc=bannerT=idle=0;drags.forEach(d=>d.k=d.arm=null);dirty=true;drawBoard()}
function frame(t){const dt=clamp((t-last)/1000||.016,.001,.05);last=t;let hi=null;
  if(R.xr.isPresenting){if(AR)planes=R.xr.getFrame?.()?.detectedPlanes||null;if(ubWait>0)alignUnbounded();if(ubWait===0&&needRec>0&&--needRec===0)recenter();if(mode==='xr')hi=hands(dt);dirty=dirty||drags.some(d=>d.src)}
  else{if(mode==='menu')O.az+=dt*.05;orbit();if(fd)hi=fd.id}
  try{logic(dt)}catch(e){console.error(e);rescue()}{const a=danger(),h=rods[0].userData.h.material,held=drags.some(d=>d.k===0)||(fd&&fd.id===0);if(a!==warned){warned=a;drawBoard()}h.emissive.setHex(0xff5a30);h.emissiveIntensity=held?.5:a?.45+.4*Math.sin(t*.008):0}sync(dt);drawAim(hi);
  if(AC){const c=R.xr.isPresenting?R.xr.getCamera():cam,p=V3().setFromMatrixPosition(c.matrixWorld),f=V3(0,0,-1).transformDirection(c.matrixWorld),l=AC.listener;if(l.positionX){l.positionX.value=p.x;l.positionY.value=p.y;l.positionZ.value=p.z;l.forwardX.value=f.x;l.forwardY.value=f.y;l.forwardZ.value=f.z}}
  if(dirty){R.shadowMap.needsUpdate=true;dirty=false}R.render(scene,cam)}

/* ---------- avvio ---------- */
let needRec=0;const show=(m)=>{$('menu').style.display=m?'flex':'none';$('hud').style.display=m||R.xr.isPresenting?'none':'flex'};
function menu(){mode='menu';aim=null;fd=null;O.el=.42;O.d=1.5;show(true)}
$('flat').onclick=()=>{audio();mode='flat';restart();const p=innerWidth<innerHeight;O.az=p?-Math.PI/2:0;O.el=p?.8:.75;O.d=p?1.75:1.35;show(false)};
$('back').onclick=menu;$('lob').onclick=()=>{lob=!lob;$('lob').setAttribute('aria-pressed',lob)};
document.querySelectorAll('#lv button').forEach(b=>b.onclick=()=>{level=+b.dataset.l;setLevel()});
/* In realtà aumentata usa lo spazio 'unbounded', con cui il browser del Quest non dovrebbe mostrare il confine.
   La sua origine non è sul pavimento: al primo fotogramma utile la si fa coincidere con quella di local-floor. In VR il confine resta. */
let ubRef=null,lfRef=null,ubWait=0;
function alignUnbounded(){ubWait--;try{const p=R.xr.getFrame().getPose(lfRef,ubRef);if(p){R.xr.setReferenceSpace(ubRef.getOffsetReferenceSpace(p.transform));ubWait=0}}catch{ubWait=0}}
async function enter(kind){audio();try{const s=await navigator.xr.requestSession(kind,{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','layers','plane-detection',...(kind==='immersive-ar'?['unbounded']:[])]});
  AR=kind==='immersive-ar';room.visible=!AR;R.setClearColor(0,0);skinM.colorWrite=!AR;fit();s.addEventListener('end',()=>{AR=false;ubRef=lfRef=null;ubWait=0;R.xr.setReferenceSpace(null);planes=null;room.visible=true;skinM.colorWrite=true;world.position.set(0,0,0);world.rotation.y=0;fit();drags.forEach(d=>d.mv=d.arm=null);rig.position.set(0,0,0);rig.quaternion.identity();menu();size()});
  await R.xr.setSession(s);
  if(AR)try{const u=await s.requestReferenceSpace('unbounded');lfRef=await s.requestReferenceSpace('local-floor');ubRef=u;ubWait=90;lfRef.addEventListener('reset',()=>{if(ubRef)ubWait=90})}catch{ubRef=null;ubWait=0}
  try{const r=s.supportedFrameRates;if(r&&[...r].includes(72))s.updateTargetFrameRate(72)}catch{}mode='xr';restart();needRec=8;show(false)}catch(e){$('why').textContent='Il visore non ha aperto la modalità immersiva: '+(e.message||e.name)+'. Intanto puoi giocare sullo schermo.'}}
$('vr').onclick=()=>enter('immersive-vr');$('ar').onclick=()=>enter('immersive-ar');
async function xrCheck(){const v=$('vr'),a=$('ar'),ok=k=>navigator.xr?navigator.xr.isSessionSupported(k).catch(()=>false):Promise.resolve(false),[V,A]=await Promise.all([ok('immersive-vr'),ok('immersive-ar')]);
  a.disabled=!A;a.textContent=A?'Gioca in realtà aumentata':'Realtà aumentata non disponibile qui';v.hidden=!V;
  if(!A){let framed=false;try{framed=self!==top}catch{framed=true}$('why').textContent=framed?'Questa anteprima non può aprire la realtà aumentata. Qui puoi provare la partita sullo schermo.':!isSecureContext?'La realtà aumentata richiede un indirizzo https.':'Per la realtà aumentata apri questa pagina nel browser del Quest 3.'}else $('why').textContent='Posa i controller e gioca a mani nude: metti il dito dietro la base, segui i puntini e dai una schicchera. Per spostare il tavolo afferra una maniglia d\'ottone.'}
size();setLevel();
load().then(()=>{$('flat').disabled=false;menu();xrCheck();R.setAnimationLoop(frame);window.game={get unb(){return ubRef&&ubWait===0},press2:()=>press(2),snap,fit,set planes(p){planes=p},get ar(){return[AR,legs,scl,surf]},floorSh:()=>floorSh.visible,get M(){return M},O,cam,R,scene,table,world,rig,drags,frame,shoot,get mode(){return mode},stop:()=>R.setAnimationLoop(null)}}).catch(e=>{console.error(e);$('ar').textContent='Caricamento non riuscito';$('why').textContent='Ricarica la pagina. Dettaglio: '+(e.message||e)});
