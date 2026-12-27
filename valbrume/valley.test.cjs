'use strict';
const V=require('./valley.js'),assert=require('node:assert/strict'),test=require('node:test');
test("La rivière bloque la traversée avant les travaux",()=>{
 const g=V.create();
 for(let i=0;i<800;i++)g.step(1/60,{up:true});
 assert.ok(g.pos().z>10&&g.pos().z<14);
 g.action('r');assert.ok(Number.isFinite(g.level(g.pos().x,g.pos().z)));
 g.action('f');assert.equal(g.s.stage,0);
});
test("Dix objectifs avec déplacement, réparation, franchissement, sauvegarde et retour au camp",()=>{
 let g=V.create();
 const press=k=>g.action(k);
 function walk(x,z,r=.6){
  assert.ok(g.s.walker);
  for(let i=0;i<2000;i++){
   const p=g.pos(),angle=Math.atan2(x-p.x,p.z-z)-p.yaw;
   const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
   if(Math.hypot(x-p.x,z-p.z)<r)return;
   g.step(1/60,{up:Math.abs(delta)<.13,left:delta<-.026,right:delta>.026,fast:true});
  }
  assert.fail(JSON.stringify([x,z,g.pos(),g.s.stage]));
 }
 function task(){
  const n=g.s.stage,p=g.goal();walk(p.x,p.z,5);press('f');assert.equal(g.s.stage,n+1);
 }
 function drive(z){
  if(g.s.walker){walk(g.s.car.x,g.s.car.z,3.5);press('e')}
  assert.equal(g.s.walker,null);
  for(let i=0;i<1800&&g.pos().z>z+1.5;i++)g.step(1/60,{up:true});
  for(let i=0;i<45;i++)g.step(1/60,{brake:true});
  assert.ok(Math.abs(g.pos().z-z)<4,JSON.stringify(g.pos()));press('e');
 }
 press('e');task();task();press('l');assert.equal(g.s.low,true);
 drive(25);walk(-2,20);task();task();assert.equal(g.s.wood,0);
 g=V.create(JSON.parse(JSON.stringify(g.s)));drive(-28);
 const trail=[[5,-33],[26,-48],[47,-54],[62,-66],[63,-80],[52,-94],[27,-101]];
 for(const p of trail)walk(...p);
 task();for(const p of trail.slice().reverse())walk(...p);
 walk(0,-20);walk(0,20);walk(0,52);task();
 const west=[[-20,26],[-42,26],[-64,39]];
 for(const p of west)walk(...p);task();
 for(const p of west.slice().reverse())walk(...p);walk(0,46);task();press('t');assert.equal(g.s.clock,6.7);
 walk(0,22);walk(0,-20);
 const north=[[-23,-42],[-47,-52],[-57,-74]];
 for(const p of north)walk(...p);task();
 for(const p of north.slice().reverse())walk(...p);
 walk(0,-20);walk(0,20);walk(0,50);task();assert.equal(g.s.stage,10);assert.equal(g.s.iron,0);
});
test("Obstacle, freinage, marche arrière et protection du chantier",()=>{
 const g=V.create();
 const tree=V.trees.find(t=>t.z>32&&t.z<75&&Math.abs(t.x)<90);
 Object.assign(g.s.car,{x:tree.x,z:tree.z+2.5});
 for(let i=0;i<150;i++)g.step(1/60,{up:true});
 assert.ok(g.pos().z>tree.z+1);
 g.action('r');
 for(let i=0;i<90;i++)g.step(1/60,{brake:true});
 for(let i=0;i<60;i++)g.step(1/60,{down:true});
 assert.ok(g.speed<0);
 Object.assign(g.s,{stage:1,wood:7,car:{x:9,z:55,yaw:0},walker:{x:6,z:54,yaw:0}});
 g.action('f');assert.equal(g.s.stage,1);assert.equal(g.s.wood,7);
});
test("Roues sur les deux triangles du sol et motricité sous la pluie",()=>{
 const g=V.create();
 for(const [x,z] of [[4,-33],[-45,25],[0,52]]){
  const h=(u,v)=>g.level(x+u,z+v);
  assert.equal(h(.25,.25),.5*h(0,0)+.25*(h(1,0)+h(0,1)));
  assert.equal(h(.75,.75),.5*h(1,1)+.25*(h(1,0)+h(0,1)));
 }
 const wet=V.create();wet.s.elapsed=85;
 for(let i=0;i<60;i++)for(const car of [g,wet])car.step(1/90,{up:true});
 assert.ok(g.speed>wet.speed&&wet.speed>0);
});
