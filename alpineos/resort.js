// Heights are measured along the axis of the lift. Each span is a sagging parabola.
// Return a closed haul rope, including both bullwheel turns, in local coordinates.
function ropeProfile(A,a,b){
 const length=A.dist(a,b),ux=(b.x-a.x)/length,uz=(b.z-a.z)/length,R=2.55;
 const ground=(d,x=0)=>A.alt(a.x+d*ux+x*uz,a.z+d*uz-x*ux);
 const ridge=d=>Math.max(ground(d),ground(d,R),ground(d,-R));
 const towers=[];
 function span(l,r){
  const sag=Math.min(6,(r.d-l.d)**2*.00025);
  let deficit=0,at;
  for(let d=l.d+1;d<r.d;d++){
   const t=(d-l.d)/(r.d-l.d);
   const gap=ridge(d)+9-(l.h*(1-t)+r.h*t-4*sag*t*(1-t));
   if(gap>deficit){deficit=gap;at=d}
  }
  if(deficit>0&&r.d-l.d>30){
   const d=Math.max(l.d+14,Math.min(r.d-14,at)),mid={d,h:ridge(d)+14};
   span(l,mid);span(mid,r);return;
  }
  l.sag=sag;towers.push(l);
 }
 const n=Math.ceil(length/135);
 let prev;
 for(let i=0;i<=n;i++){
  const d=length*i/n,h=ridge(d)+(i===0||i===n?11:15);
  const next={d,h};
  if(prev)span(prev,next);
  prev=next;
 }
 towers.push(prev);
 const up=[];
 for(let i=1;i<towers.length;i++){
  const l=towers[i-1],r=towers[i],m=Math.ceil((r.d-l.d)/4);
  for(let j=0;j<m;j++){
   const t=j/m,d=l.d+(r.d-l.d)*t;
   up.push({d,h:l.h+(r.h-l.h)*t-4*l.sag*t*(1-t)});
  }
 }
 up.push(prev);
 // Never lower an adjacent span. Check both lanes including the stations.
 for(let i=0;i<up.length;i++){
  const p=up[i];p.h=Math.max(p.h,ridge(p.d)+8);
  if(i){
   const prev=up[i-1];
   let raise=0;
   for(let k=1;k<8;k++){
    const t=k/8;
    raise=Math.max(raise,ridge(prev.d+t*(p.d-prev.d))+7-prev.h*(1-t)-p.h*t);
   }
   prev.h+=raise;p.h+=raise;
  }
 }
 for(const end of [up[0],up.at(-1)]){
  for(let i=-3;i<=3;i++)end.h=Math.max(end.h,ridge(end.d+i)+7);
 }
 for(const tower of towers)tower.h=up.find(p=>p.d===tower.d).h;
 const path=[];
 for(const side of [1,-1]){
  for(const p of side===1?up:up.slice().reverse())path.push([side*R,p.h,p.d]);
  const end=side===1?up.at(-1):up[0];
  for(let i=1;i<16;i++)path.push([side*R*Math.cos(i*Math.PI/16),end.h,end.d+side*R*Math.sin(i*Math.PI/16)]);
 }
 path.push(path[0]);
 return {path,towers,ground,length,angle:Math.atan2(ux,uz),R};
}
// Both animation and rider sample the same polyline by cable distance.
function cableJourney(A,item){
 const a=item.points[0],profile=ropeProfile(A,a,item.points.at(-1));
 const {path,length,angle}=profile,lengths=[0];
 let arrival=0;
 for(let i=1;i<path.length;i++){
  lengths.push(lengths[i-1]+Math.hypot(...path[i].map((x,k)=>x-path[i-1][k])));
  if(!arrival&&Math.abs(path[i][2]-length)<1e-6)arrival=lengths[i];
 }
 const total=lengths.at(-1),count=Math.min(90,Math.max(6,Math.round(total/47)));
 const spacing=total/count,speed=4.8;
 function local(distance){
  let i=1,end=lengths.length-1;
  while(i<end){
   const mid=(i+end)>>1;
   if(lengths[mid]<distance)i=mid+1;else end=mid;
  }
  const p=path[i-1],q=path[i],t=(distance-lengths[i-1])/(lengths[i]-lengths[i-1]);
  return p.map((x,k)=>x+t*(q[k]-x)).concat(Math.atan2(q[0]-p[0],q[2]-p[2]));
 }
 function rider(d){
  const [x,y,z]=local(A.clamp(d,0,arrival));
  return {x:a.x+x*Math.cos(angle)+z*Math.sin(angle),z:a.z+z*Math.cos(angle)-x*Math.sin(angle),y:y-2.46};
 }
 return {profile,count,spacing,speed,arrival,local,rider,heading:Math.PI-angle,
  shift:time=>(time*speed)%spacing};
}
function stationLinks(A,items,point,top){
 const kind=top?"piste":"lift",radius=top?350:450;
 return items.filter(i=>i.kind===kind&&i.points.length>1&&A.dist(i.points[0],i.points.at(-1))>1&&(!point||A.dist(point,i.points[0])<radius))
 .sort((a,b)=>point?A.dist(point,a.points[0])-A.dist(point,b.points[0]):0);
}
function alpineResort(T,A,buildings,lifts){
 const point=(...p)=>new T.Vector3(...p);
 // One batch of tinted solids per structure instead of one draw call per window.
 function batch(parent,x,y,z,angle=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);g.rotation.y=angle;
  const parts=[],o=new T.Object3D();
  function block(color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(w,h,d);o.updateMatrix();
   parts.push([o.matrix.clone(),color]);
  }
  function finish(){
   const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.79}),parts.length);
   parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))});
   mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);return g;
  }
  return {block,finish};
 }
 const snow=0xf6fbff,steel=0x384856,wood=0x77452e,glass=0x284459,stone=0x91877e;
 function building(item){
  const p=item.points[0],kind=item.kind;
  const {block:B,finish}=batch(buildings,p.x,0,p.z);
  const h=(x,z)=>A.alt(p.x+x,p.z+z);
  function house(x,z,w,d,f,seed){
   const y=h(x,z),top=y+3*f+1,roof=d*.59,angle=.42;
   const base=Math.min(y,...[-1,1].flatMap(i=>[-1,1].map(j=>h(x+i*w/2,z+j*d/2))))-1;
   const wall=[0xf0dcbe,0xca9f72,0xe5d6c6,0xc48252][seed%4];
   B(stone,x,(y+3+base)/2,z,w+.25,y+3-base,d+.25);
   B(wall,x,(top+y+3)/2,z,w,top-y-3,d);
   for(const side of [-1,1]){
    for(let k=0;k<f;k++){
     const level=y+2.1+k*3,facade=z+side*(d/2+.09);
     const num=Math.floor(w/3);
     for(let i=0;i<num;i++){
      const cx=x+w*((i+.5)/num-.5);
      B(wood,cx,level,facade,2,2.15,.18);
      B((k+seed+i)%4?glass:0xffcc75,cx,level,facade+side*.12,1.6,1.7,.12);
      B(0xffeed2,cx,level,facade+side*.21,.09,1.7,.08);
     }
     if(k>0){
      B(wood,x,level-1.23,facade+side*.64,w+.2,.22,1.5);
      B(wood,x,level-.24,facade+side*1.32,w,.16,.15);
      for(let i=-w/2;i<=w/2;i+=1.25)B(wood,x+i,level-.72,facade+side*1.32,.11,1,.12);
     }
     for(let i=-d*.32;i<d*.4;i+=3)B(glass,x+side*(w/2+.04),level,z+i,.12,1.5,1.45);
    }
    const rise=roof*Math.tan(angle);
    for(let i=0;i<8;i++)B(wood,x,top+rise*(i+.5)/8,z+side*roof*(1-i/8)/2,w,rise/8+.02,roof*(1-i/8));
    for(const cap of [0,1])B(cap?snow:wood,x,top+rise/2+cap*.34,z+side*roof/2,w+2.3,cap?.39:.4,roof/Math.cos(angle)+.4,angle*side);
   }
   B(stone,x+w*.3,top+2.1,z+1,.9,4,1);B(snow,x+w*.3,top+4.2,z+1,1.2,.25,1.25);
   B(wood,x,y+1.4,z+d/2+.4,2.3,2.8,.45);
   B(kind==="shop"?0x197875:0xb43722,x,y+3,z+d/2+.96,kind==="restaurant"?w:4,.27,2,.22);
  }
  if(kind==="parking"){
   for(let i=-4;i<=4;i++)for(let j of [-1,1]){
    const y=h(i*3,j*5);B(steel,i*3,y,j*5,3,.4,10);
    if(i%3!==0){B(i%2?snow:0xa43c2b,i*3,y+.7,j*5,1.9,1,4);B(glass,i*3,y+1.4,j*5,1.65,.65,2.3)}
   }
  }else if(kind==="village"||kind==="chalet"){
   const village=kind==="village";
   house(-18,0,village?16:10,10,village?3:2,2);
   for(let i=0;i<(village?8:4);i++){
    const a=i*Math.PI/(village?4:2)+.17;
    house(Math.cos(a)*(village?39:32),Math.sin(a)*(village?30:24),9+i%3,8,2+i%2,i);
   }
   if(village){const y=h(-12,1);B(stone,-12,y+8,1,4,16,4);for(let i=0;i<9;i++)B(steel,-12,y+16+i*.47,1,5-i*.53,.55,5-i*.53)}
  }else if(kind==="hotel"){house(0,0,24,13,5,0);house(-16,3,10,11,4,1);house(16,-3,10,11,4,1)}
  else house(0,0,kind==="restaurant"?17:12,10,2,1);
  finish();
 }
 const lines=[];
 function lift(item){
  const a=item.points[0],journey=cableJourney(A,item),profile=journey.profile;
  const {path,towers,angle,R,ground}=profile,{block:B,finish}=batch(lifts,a.x,0,a.z,angle);
  for(const {d,h} of towers){
   const base=ground(d),height=h-base;
   if(d===0||d===profile.length){

    for(const x of [-4.4,4.4]){
     const floor=ground(d,x);
     B(stone,x,floor+.28,d,1.75,1.6,2.6);
     B(steel,x,(floor+h)/2,d,.7,h-floor,1.4);
     B(glass,x,h-.4,d,.32,2.8,13);
     for(let j=-6;j<=6;j+=2)B(steel,x,h-.5,d+j,.49,3,.15);
    }
    B(0xb63722,0,h+1.4,d,10,1.1,14);B(snow,0,h+2.06,d,10.4,.42,14.7);
    // Leave a central access well between the boarding lanes.
    for(const side of [-1,1]){
     B(wood,side*2.8,h-4.55,d,3.4,.36,10);
     B(wood,0,h-4.55,d+side*3.1,2.2,.36,3.8);
     B(0xffbf39,side*1.16,h-4.35,d,.12,.035,2.4);
    }
    for(let x of [-3.6,3.6])for(let z of [-4,4])B(steel,x,h-2.6,d+z,.19,4.2,.19);
    for(let i=0;i<12;i++)B(steel,0,h+.26,d,.21,.24,R*2,0,i*Math.PI/12);
   }else{
    B(stone,0,base+.55,d,2,2.7,2);
    B(steel,0,base+height/2,d,.67,height,.78);
    B(steel,0,h-.77,d,6.4,.46,.56);
    for(const side of [-1,1]){
     B(steel,side*1.15,h-1.7,d,3,.19,.27,0,0,side*.65);
     B(steel,side*R,h-.44,d,.4,.27,3.4);
     for(let i=-1;i<=1;i++)B(0x1c2228,side*R,h-.19,d+i,.48,.38,.42);
    }
   }
  }

  for(let i=1;i<path.length;i++){
   const p=point(...path[i-1]),q=point(...path[i]),delta=q.clone().sub(p),l=delta.length();

   p.lerp(q,.5);
   B(0x20272d,p.x,p.y,p.z,.087,.087,l+.02,-Math.asin(delta.y/l),Math.atan2(delta.x,delta.z));
  }
  const g=finish(),{count}=journey;
  const seats=[];
  for(let i=0;i<count;i++){
   const {block:S,finish:end}=batch(g,0,0,0);
   S(steel,0,-1.22,0,.09,2.5,.11);S(steel,0,-2.32,0,2.45,.12,.1);
   for(let side of [-1,1])S(steel,side*1.16,-2.92,0,.09,1.3,.1);
   S(0xe95322,0,-3.52,0,2.52,.23,.82);S(steel,0,-3.12,-.39,2.5,.87,.19);
   S(steel,0,-2.94,.44,2.52,.07,.08);seats.push(end());
  }
  lines.push(time=>{
   const shift=journey.shift(time);
   for(let j=0;j<count;j++){
    const [x,y,z,yaw]=journey.local(shift+j*journey.spacing);
    seats[j].position.set(x,y,z);
    seats[j].rotation.y=yaw;
   }
  });
 }
 return {building,lift,lines};
}
if(typeof module!=="undefined")module.exports={ropeProfile,cableJourney,stationLinks};
