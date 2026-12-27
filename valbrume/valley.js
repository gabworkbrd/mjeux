'use strict';
const Vale=(()=>{
const {sin,cos,abs,hypot,max,min,floor}=Math;
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
function hash(x,y){let n=Math.imul(x,1597334677)^Math.imul(y,3812015801);n=Math.imul(n^(n>>>16),2246822519);return ((n^(n>>>13))>>>0)/4294967296}
function noise(x,z){
 const a=floor(x),b=floor(z),u=smooth(0,1,x-a),v=smooth(0,1,z-b);
 return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);
}
let seed=67;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const routes=[
 [[0,87],[0,46],[1,30],[0,18],[0,-23],[5,-33],[26,-48],[47,-54],[62,-66],[63,-80],[52,-94],[27,-101],[17,-116]],
 [[1,33],[-20,26],[-42,26],[-64,39],[-72,58],[-51,75],[-23,76],[0,62]],
 [[6,-34],[-23,-42],[-47,-52],[-57,-74],[-38,-92],[-9,-100],[27,-101]]
];
const links=routes.flatMap(r=>r.slice(1).map(([x,z],i)=>{
 const [a,b]=r[i],dx=x-a,dz=z-b;return {a,b,dx,dz,len:dx*dx+dz*dz};
}));
function nearest(x,z){
 let best=Infinity,hit;
 for(const l of links){
  const t=clamp(((x-l.a)*l.dx+(z-l.b)*l.dz)/l.len),px=l.a+l.dx*t,pz=l.b+l.dz*t;
  const n=(px-x)**2+(pz-z)**2;if(n<best){best=n;hit={x:px,z:pz,yaw:Math.atan2(l.dx,-l.dz)}}
 }
 hit.d=Math.sqrt(best);return hit;
}
function river(x){return sin(.048*x)*6.7+sin(x*.09)*2}
function bank(x,z){return abs(z-river(x))-10-2*sin(.11*x)}
function deck(x,z){return abs(z)<17&&abs(x)<3.35}
function sample(x,z,d=nearest(x,z).d,legacy=false){
 const r=bank(x,z),hill=smooth(13,108,-z)*29,base=1.45+hill+smooth(18,88,z)*5;
 const flat=min(d,max(0,hypot(x,z-55)-10),max(0,hypot(x-26,z+101)-9));
 const side=smooth(2,17,flat),wall=smooth(68,138,abs(x))+smooth(106,156,abs(z));
 const rough=(noise(x/29,z/29)-.37)*15+noise(x/9,z/9)*3+noise(x*.4,z*.4)*.8;
 const ledge=smooth(3,8,flat)*(1-smooth(8,19,flat))*(noise(x*.047,z*.047)*5-.8);
 const ruts=.078*(1-smooth(.09,.55,abs(d-.91)));
 const h=base+rough*side+(legacy?0:ledge*.46-ruts)+wall*(19+noise(x/27,z/23)*52)+.13*sin(z*.42+x*.36)+.1*noise(x,z);
 return mix(-2.4,h,smooth(-4,5,r));
}
// Same one-metre grid and diagonal as PlaneGeometry rotated around X.
const field=new Float32Array(341*341);
for(let z=-170,i=0;z<=170;z++)for(let x=-170;x<=170;x++)field[i++]=sample(x,z);
function height(x,z){
 const a=floor(x),b=floor(z),u=x-a,v=z-b,i=(b+170)*341+a+170;
 if(a< -170||a>=170||b< -170||b>=170)return sample(x,z);
 return u+v<=1?field[i]*(1-u-v)+field[i+1]*u+field[i+341]*v:
  field[i+342]*(u+v-1)+field[i+1]*(1-v)+field[i+341]*(1-u);
}
const sites=[
 ['Bois de coupe',-5,49,'Ramasser 7 bois','bois'],
 ['Camp des Arolles',6,54,'Atelier · 3 bois','atelier'],
 ['Dépôt du gué',6,22,'Récupérer 4 fers','fer'],
 ['Pont des Brumes',-5,16,'Réparer · 4 bois + 2 fers','pont'],
 ['Relais des crêtes',25,-106,'Brancher · 2 fers','antenne'],
 ['Camp des Arolles',6,54,'Installer la radio','radio'],
 ['Scierie abandonnée',-68,52,'Prendre 5 bois','sapin'],
 ['Camp des Arolles',6,54,'Refuge · 5 bois','refuge'],
 ['Cirque des pins',-51,-78,'Relever le signal','cirque'],
 ['Camp des Arolles',6,54,'Améliorer le relais','fin']
].map(([name,x,z,action,id])=>({name,x,z,action,id}));
const missions=[
 'Couper le bois','Bâtir l’atelier','Fouiller le dépôt','Ouvrir le passage','Rallumer la balise','Émettre depuis le camp','Explorer la scierie','Bâtir le refuge','Capter le signal','Relier les deux rives'
];
const rewards=['+7 bois · Rejoins le camp','Atelier prêt · Gamme courte débloquée (L)','+4 fers · Direction le pont','Pont réparé · La rive nord est ouverte','Module récupéré · Rapporte-le au camp','Radio en ligne · La scierie répond','+5 bois · Retour au camp','Refuge prêt · Repos jusqu’à l’aube disponible','Fréquence relevée · Rentre au camp','Réseau rétabli · Deux balises actives. Exploration libre !'];
const trees=[],stones=[],walls=[],bins=new Map();
function obstacle(x,z,r,stage=0){
 const o={x,z,r,stage};walls.push(o);
 for(let i=floor((x-r-2)/10);i<=floor((x+r+2)/10);i++)
 for(let j=floor((z-r-2)/10);j<=floor((z+r+2)/10);j++){
  let k=i*200+j;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(o);
 }
}
for(let i=0;i<7300;i++){
 const x=rand()*336-168,z=rand()*340-170,d=nearest(x,z).d,b=bank(x,z);
 if(b<2||d<5.3||hypot(x,z-55)<15||sites.some(o=>hypot(o.x-x,o.z-z)<6))continue;
 if(abs(x)<12&&z>12&&z<73)continue;
 const y=height(x,z,d);
 if(i<5200&&sample(x,z,d,true)<63&&noise(x*.064,z*.064)>.20+rand()*.25){
  const h=4+rand()**.7*14;
  trees.push({x,z,y,h,t:rand()});obstacle(x,z,.14+h*.012);
 }else if(rand()<.48){
  const r=(.33+rand()**3*2.5)*(d>13?1.65:.73);
  stones.push({x,z,y,r});if(r>.48)obstacle(x,z,r*.95);
 }
}
for(let i=0;i<470;i++){
 const x=rand()*242-121,z=river(x)+(rand()<.5?1:-1)*(8+2*sin(.11*x)+rand()*4);
 if(abs(x)<5||sites.some(o=>hypot(o.x-x,o.z-z)<4))continue;
 const r=.24+rand()**3*1.65;stones.push({x,z,y:height(x,z),r});if(r>.52)obstacle(x,z,r*.92);
}
obstacle(9,55,2.9,2);obstacle(-9,57,3,8);obstacle(26,-107,.8);obstacle(-72,52,2.85);
for(const i of [0,2,6,8])obstacle(sites[i].x,sites[i].z,.82);
function reset(){return {car:{x:0,z:58,yaw:0},walker:null,stage:0,wood:0,iron:0,clock:17.75,elapsed:0,low:false,lights:false,km:0}}
function restore(s){
 if(!s||!Number.isInteger(s.stage)||s.stage<0||s.stage>sites.length||![s.car,s.walker].filter(Boolean).every(p=>[p.x,p.z,p.yaw].every(Number.isFinite))||!s.car||![s.wood,s.iron,s.clock,s.elapsed,s.km].every(Number.isFinite))return reset();
 return s;
}
function create(saved){
 const s=restore(saved);
 let speed=0,steer=0,roll=0,info='',ttl=0;
 const pos=()=>s.walker||s.car,goal=()=>sites[s.stage];
 const weather=()=>smooth(0,14,s.elapsed%180-66)*(1-smooth(105,125,s.elapsed%180));
 function say(t){info=t;ttl=3.6}
 function level(x,z){return s.stage>=4&&deck(x,z)?mix(2.12,height(x,z),smooth(13,17,abs(z))):height(x,z)}
 function valid(x,z,foot){
  if(abs(x)>111||abs(z)>122)return false;
  if(abs(z)<15&&abs(x)<4.8&&s.stage>=4){if(abs(x)>(foot?2.86:2.12))return false}
  else if(bank(x,z)<1.6)return false;
  const radius=foot?.34:1.12;
  for(const o of bins.get(floor(x/10)*200+floor(z/10))||[])
   if(s.stage>=o.stage&&hypot(o.x-x,o.z-z)<o.r+radius)return false;
  if(foot&&hypot(x-s.car.x,z-s.car.z)<1.44)return false;
  return true;
 }
 function toggle(){
  if(s.walker){
   if(dist(s.car,s.walker)>3.8)return say('Approche du 4×4 pour remonter');
   s.walker=null;
  }else{
   if(abs(speed)>2)return say('Freine avant de descendre');
   const c=s.car;
   for(const t of [-1.57,1.57,3.14,0]){
    const x=c.x+sin(c.yaw+t)*2.42,z=c.z-cos(c.yaw+t)*2.42;
    if(valid(x,z,true)){s.walker={x,z,yaw:c.yaw};break}
   }
   if(!s.walker)return say('Pas de place · déplace le véhicule');
  }
  speed=steer=0;
 }
 function act(){
  if(!s.walker)return say('Descends du 4×4 avec E');
  const q=goal();
  if(!q||dist(q,pos())>6.8)return say('Approche du repère doré à pied');
  const i=s.stage;
  if(i===1||i===7){
   const plot=i===1?{x:9,z:55}:{x:-9,z:57};
   if(dist(plot,s.car)<4.2)return say('Déplace le 4×4 hors du chantier');
   if(dist(plot,s.walker)<3.5)return say('Recule un peu pour dégager le chantier');
  }
  if(i===0)s.wood+=7;
  if(i===1)s.wood-=3;
  if(i===2)s.iron+=4;
  if(i===3){s.wood-=4;s.iron-=2}
  if(i===4)s.iron-=2;
  if(i===6)s.wood+=5;
  if(i===7)s.wood-=5;
  s.stage++;say(rewards[i]);
 }
 function action(k){
  if(k==='e')toggle();
  if(k==='f')act();
  if(k==='l'){if(s.stage<2)return say('Construis l’atelier pour débloquer la gamme courte');s.low=!s.low;say(s.low?'4L · adhérence renforcée':'4H · vitesse de route')}
  if(k==='h')s.lights=!s.lights;
  if(k==='t'){
   if(s.stage<8||dist(pos(),sites[1])>20)return say('Le repos nécessite un refuge à proximité');
   s.clock=6.7;s.elapsed=0;say('Aube claire · 06 h 42');
  }
  if(k==='r'){
   let p=nearest(s.car.x,s.car.z);
   if(!valid(p.x,p.z,false))p={x:0,z:58,yaw:0};
   Object.assign(s.car,p);s.walker=null;speed=steer=0;say('4×4 remis sur la piste');
  }
 }
 function step(dt,k){
  s.elapsed+=dt;s.clock=(s.clock+dt/29)%24;ttl-=dt;
  const p=pos(),foot=!!s.walker,road=nearest(p.x,p.z).d<3.35;
  const grip=mix(1,.62,smooth(2.6,3.6,nearest(p.x,p.z).d))*(1-.27*weather())+(s.low?.21:0);
  const turn=Number(!!k.right)-Number(!!k.left),go=Number(!!k.up)-Number(!!k.down);
  steer=mix(steer,turn,1-Math.exp(-dt*7));
  if(foot){p.yaw+=turn*dt*2.32;speed=go*(k.fast?6:3.8)}
  else{
   const slope=(level(p.x+sin(p.yaw),p.z-cos(p.yaw))-level(p.x-sin(p.yaw),p.z+cos(p.yaw)))/2;
   const a=go*(go*speed<0?14:(s.low?9:7)*grip)-slope*7.6-speed*(road?.16:.41);
   const resistance=(k.brake?20:go?0:4.2)*dt;
   speed=clamp(speed+a*dt,-6,s.low?7:road?19:11);
   speed=Math.sign(speed)*max(0,abs(speed)-resistance);
   p.yaw+=steer*clamp(speed*.26,-1.18,1.18)*dt*min(grip,1.12);
  }
  const travel=speed*dt,x=p.x+sin(p.yaw)*travel,z=p.z-cos(p.yaw)*travel;
  const dh=level(x,z)-level(p.x,p.z);
  if(valid(x,z,foot)&&dh<=abs(travel)*(foot?1.25:s.low?.97:.67)+.003){
   p.x=x;p.z=z;if(!foot){roll+=travel/.475;s.km+=abs(travel)/1000}
  }else if(abs(speed)>.01){
   if(abs(speed)>3)say(bank(x,z)<2?'Rivière · utilise le pont':'Passage bloqué · recule ou touche R');
   speed=0;
  }
 }
 return {s,step,pos,goal,level,action,weather,say,get msg(){return ttl>0?info:''},get speed(){return speed},get roll(){return roll},get steer(){return steer}};
}
return {routes,sites,missions,trees,stones,dist,nearest,height,river,bank,deck,clamp,noise,smooth,mix,create};
})();
if(typeof module!=='undefined')module.exports=Vale;
