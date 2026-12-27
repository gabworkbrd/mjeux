const {test}=require("node:test");
const assert=require("node:assert/strict");
global.window=global;
require("./terrain.js");
require("./summits.js");
require("./model.js");
const {ropeProfile}=require("./resort.js");

test("Closed cable, sag and clearance over the Trois Vallées DEM",()=>{
 const A=global.Alpine;
 let min=Infinity,count=0;
 for(const p of A.places)for(const angle of [0,1.4,2.7,4.3]){
  const end={x:p.x+2500*Math.cos(angle),z:p.z+2500*Math.sin(angle)};
  if(!A.within(end))continue;
  const {path,towers,ground}=ropeProfile(A,p,end);
  assert.deepEqual(path[0],path.at(-1));
  assert.ok(towers.some(t=>t.sag>2));
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];
   for(let k=0;k<12;k++){
    const [x,y,d]=a.map((n,j)=>n+(b[j]-n)*k/12);
    min=Math.min(min,y-ground(d,x)-3.65);
   }
  }
  count++;
 }
 console.log(count,"profiles, minimum clearance below seat",min.toFixed(2),"m");
 assert.ok(min>2);
});
const {cableJourney,stationLinks}=require("./resort.js");
test("Le passager suit le siège, de quai à quai, sur plusieurs portées",()=>{
 const A=global.Alpine;
 for(const p of A.places.slice(-3)){
  const item={points:[p,{x:p.x+1263.42,z:p.z-1671.11}]};
  const line=cableJourney(A,item);
  assert.ok(line.arrival>A.dist(...item.points));
  const start=7*line.spacing/line.speed;
  for(let k=0;k<=60;k++){
   const d=line.arrival*k/60,phase=line.shift(start+d/line.speed);
   const slot=Math.round((d-phase)/line.spacing);
   const [x,y,z]=line.local(phase+slot*line.spacing),seat=line.rider(d);
   assert.ok(Math.abs(seat.y-y+2.46)<1e-5);
   assert.ok(Math.abs(A.dist(p,seat)-Math.hypot(x,z))<1e-5);
  }
 }
});
test("Correspondances aux bonnes extrémités seulement",()=>{
 const A=global.Alpine,a={x:0,z:0},b={x:0,z:1350};
 const lift={kind:"lift",points:[a,b]},run={kind:"piste",points:[b,a]},items=[lift,run];
 assert.deepEqual(stationLinks(A,[],a,false),[]);
 assert.deepEqual(stationLinks(A,items,{x:449,z:0},false),[lift]);
 assert.deepEqual(stationLinks(A,items,b,true),[run]);
 assert.deepEqual(stationLinks(A,items,{x:350,z:1350},true),[]);
 assert.deepEqual(stationLinks(A,items,b,false),[]);
});
