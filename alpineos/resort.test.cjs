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
