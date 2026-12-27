/* Simulation indépendante — relief Copernicus, état local. */
(function(G){
"use strict";
const D=G.ALPINE_TERRAIN, N=D.n, W=D.width, L=D.length, raw=atob(D.sample), a=new Uint16Array(N*N);
for(let i=0;i<a.length;i++)a[i]=raw.charCodeAt(2*i)|raw.charCodeAt(2*i+1)<<8;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)), lerp=(a,b,t)=>a+(b-a)*t, dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const within=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<W/2-20&&Math.abs(p.z)<L/2-20;
function baseAlt(x,z){const u=clamp((x/W+.5)*(N-1),0,N-1.00001),v=clamp((z/L+.5)*(N-1),0,N-1.00001),i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*N+i;
return f+g<=1?a[k]+(a[k+1]-a[k])*f+(a[k+N]-a[k])*g:a[k+N+1]+(a[k+N]-a[k+N+1])*(1-f)+(a[k+1]-a[k+N+1])*(1-g)}
// Higher density samples over the three summit sectors. Fade into the regional mesh.
const tiles=(G.ALPINE_SUMMITS||[]).map(({u,v,data})=>{
 const bytes=atob(data),heights=new Float32Array(61*61);
 for(let y=0;y<=60;y++)for(let x=0;x<=60;x++){
  const k=y*61+x,h=bytes.charCodeAt(2*k)+256*bytes.charCodeAt(2*k+1);
  const base=baseAlt(((u+x/3)/(N-1)-.5)*W,((v+y/3)/(N-1)-.5)*L);
  heights[k]=lerp(base,h,Math.min(x,y,60-x,60-y,5)/5);
 }
 return {u,v,heights};
});
function alt(x,z){
 const u=(x/W+.5)*(N-1),v=(z/L+.5)*(N-1);
 for(const t of tiles){
  const i=(u-t.u)*3,j=(v-t.v)*3;
  if(i<0||j<0||i>=60||j>=60)continue;
  const f=i%1,g=j%1,k=Math.floor(i)+61*Math.floor(j),h=t.heights;
  return f+g<=1?h[k]*(1-f-g)+h[k+1]*f+h[k+61]*g:h[k+62]*(f+g-1)+h[k+61]*(1-f)+h[k+1]*(1-g);
 }
 return baseAlt(x,z);
}
function gradient(x,z,r=20){return [(alt(x+r,z)-alt(x-r,z))/(r*2),(alt(x,z+r)-alt(x,z-r))/(r*2)]}
function slope(p){return Math.atan(Math.hypot(...gradient(p.x,p.z)))*180/Math.PI}
function geo(lon,lat){return {x:((lon-D.bounds[0])/(D.bounds[2]-D.bounds[0])-.5)*W,z:((D.bounds[3]-lat)/(D.bounds[3]-D.bounds[1])-.5)*L}}
const places=[
["Saint-Martin-de-Belleville",6.505,45.381],["Les Menuires",6.539,45.323],["Val Thorens",6.580,45.297],["Méribel",6.566,45.397],["Mottaret",6.580,45.373],["Courchevel",6.635,45.415],["La Tania",6.595,45.431],["Orelle",6.539,45.210],["Saulire",6.61029,45.38332],["Cime Caron",6.56008,45.26341],["Pointe de la Masse",6.50847,45.29744]].map(([name,lon,lat])=>({name,...geo(lon,lat)}));
const kinds={
village:{name:"Mairie / village",cost:150000,upkeep:900,capacity:130,color:0xdfa578,size:45},
hotel:{name:"Hôtel",cost:280000,upkeep:1750,capacity:180,color:0xc6a78b,size:50},
chalet:{name:"Chalets",cost:95000,upkeep:480,capacity:42,color:0xd9b7a3,size:28},
restaurant:{name:"Restaurant",cost:85000,upkeep:450,capacity:150,color:0xc58b60,size:32},
shop:{name:"Location / commerce",cost:65000,upkeep:350,capacity:150,color:0x9eb7bc,size:25},
parking:{name:"Parking",cost:55000,upkeep:200,capacity:320,color:0x53626b,size:56},
lift:{name:"Télésiège",cost:400000,upkeep:2200,capacity:600,color:0xe5b068},
piste:{name:"Piste damée",cost:35000,upkeep:650,capacity:280,color:0x2a88f0}};
const fresh=()=>({version:1,name:"Ma station",cash:1800000,day:1,visitors:0,profit:0,price:38,snow:75,reputation:30,items:[],discovered:[],records:[]});
function restore(s){const o=fresh(); if(!s||s.version!==1)return o;
for(const k of ["cash","day","visitors","profit","price","snow","reputation"])if(Number.isFinite(s[k]))o[k]=clamp(s[k],k==="cash"||k==="profit"?-1e9:0,1e9);
o.price=clamp(o.price,10,120);o.snow=clamp(o.snow,0,100);o.name=String(s.name||o.name).slice(0,40);
o.items=Array.isArray(s.items)?s.items.slice(0,300).filter(i=>i&&Object.hasOwn(kinds,i.kind)&&typeof i.id==="string"&&Array.isArray(i.points)&&i.points.length>=1&&i.points.length<=80&&i.points.every(within)).map(i=>({id:i.id.slice(0,50),kind:i.kind,name:String(i.name||kinds[i.kind].name).slice(0,48),points:i.points.map(p=>({x:p.x,z:p.z})),cost:Number.isFinite(i.cost)?clamp(i.cost,0,1e8):kinds[i.kind].cost,level:["Verte","Bleue","Rouge","Noire"].includes(i.level)?i.level:"Bleue"})):[];
o.discovered=Array.isArray(s.discovered)?s.discovered.filter(x=>places.some(p=>p.name===x)).slice(0,30):[];
o.records=Array.isArray(s.records)?s.records.filter(x=>x&&Number.isFinite(x.time)&&Number.isFinite(x.speed)).slice(0,50):[];return o}
function lineData(points){let len=0,maxSlope=0,up=0;for(let i=1;i<points.length;i++){const p=points[i-1],q=points[i],d=dist(p,q);len+=d;const count=Math.max(1,Math.ceil(d/40));let h=alt(p.x,p.z);for(let n=1;n<=count;n++){const h2=alt(lerp(p.x,q.x,n/count),lerp(p.z,q.z,n/count));maxSlope=Math.max(maxSlope,Math.atan(Math.abs(h-h2)/(d/count||1))*180/Math.PI);up+=Math.max(0,h2-h);h=h2}}
const drop=alt(points[0].x,points[0].z)-alt(points.at(-1).x,points.at(-1).z);return{len,drop,maxSlope,up}}
function quote(s,kind,points){const k=kinds[kind];if(!k||!points?.length||!points.every(within))return{error:"Choisis un emplacement sur le massif."};
let cost=k.cost,level="Bleue";
if(kind==="lift"||kind==="piste"){if(points.length<2)return{error:"Il faut au moins deux points."};const d=lineData(points);if(d.len<100)return{error:"Le tracé doit mesurer au moins 100 m."};if(d.len>8000)return{error:"Tracé trop long : 8 km maximum."};
if(kind==="lift"){if(d.drop>-55)return{error:"Trace d’abord la gare aval, puis une gare au moins 55 m plus haut."};cost+=Math.round(d.len*130);}
else{if(d.drop<55||d.up>Math.max(80,d.drop*.28))return{error:"Une piste doit descendre : choisis un départ plus haut et évite les remontées."};if(d.maxSlope>58)return{error:"Ce tracé est trop raide ; contourne la falaise."};cost+=Math.round(d.len*36);level=d.maxSlope<15?"Verte":d.maxSlope<27?"Bleue":d.maxSlope<39?"Rouge":"Noire";}
return {cost,level,...d}}
if(points.length!==1)return{error:"Un bâtiment utilise un seul point."};if(slope(points[0])>30)return{error:"La pente est trop forte pour construire ici (choisis un replat)."};
if(s.items.some(i=>i.points.length===1&&dist(i.points[0],points[0])<35))return{error:"Laisse un peu d’espace autour du bâtiment."};return{cost,level}}
function build(s,kind,points,name){let q=quote(s,kind,points);if(q.error)return q;if(s.items.length>=300)return{error:"Limite de 300 constructions."};if(s.cash<q.cost)return{error:"Budget insuffisant."};const id=Date.now().toString(36)+Math.random().toString(36).slice(2,7);
s.items.push({id,kind,name:String(name||kinds[kind].name).slice(0,48),points:points.map(p=>({x:p.x,z:p.z})),cost:q.cost,level:q.level});s.cash-=q.cost;return {ok:true,...q,id}}
function stats(s){let lifts=0,pistes=0,beds=0,services=0,parking=0,villages=0,upkeep=0,km=0;
for(const i of s.items){const k=kinds[i.kind];upkeep+=k.upkeep;if(i.kind==="lift")lifts++;if(i.kind==="piste"){pistes++;km+=lineData(i.points).len/1000;}if(i.kind==="hotel"||i.kind==="chalet")beds+=k.capacity;if(i.kind==="restaurant"||i.kind==="shop")services+=k.capacity;if(i.kind==="parking")parking+=k.capacity;if(i.kind==="village")villages++;}
const towns=s.items.filter(i=>i.kind==="village"),routes=s.items.filter(i=>i.kind==="piste"),liftsOpen=s.items.filter(i=>i.kind==="lift"&&towns.some(v=>dist(v.points[0],i.points[0])<2000));
const connected=routes.filter(r=>liftsOpen.some(l=>dist(l.points.at(-1),r.points[0])<350&&dist(l.points[0],r.points.at(-1))<450));
const capacity=villages?Math.min(liftsOpen.length*600,connected.length*280+Math.round(connected.reduce((sum,r)=>sum+lineData(r.points).len/1000,0)*90),beds+Math.max(120,parking),villages*1100):0;
return {lifts,pistes,beds,services,parking,villages,upkeep,km,capacity,connected:connected.length}}
function nextDay(s){const k=stats(s),weather=50+35*Math.sin(s.day*.72)+15*Math.sin(s.day*.17);s.snow=clamp(Math.round(s.snow+(weather<35?-6:weather>75?8:1)),0,100);
const demand=(.73+.27*Math.sin(s.day*.31))*clamp(1.35-s.price/100,.25,1.15)*(s.snow/100*.65+.35)*(s.reputation/100*.5+.65);
s.visitors=Math.round(Math.max(0,k.capacity*demand));const stays=Math.min(k.beds,Math.round(s.visitors*.32)),shop=Math.min(k.services,s.visitors);
let income=Math.round(s.visitors*s.price+stays*98+shop*23);
s.profit=income-k.upkeep;s.cash+=s.profit;s.day++;s.reputation=clamp(s.reputation+(s.visitors>0?Math.min(1,k.services/180)-.15:-.2),0,100);
return {income,upkeep:k.upkeep,profit:s.profit,visitors:s.visitors}}
function remove(s,id){const i=s.items.findIndex(i=>i.id===id);if(i<0)return false;s.cash+=Math.round(s.items[i].cost*.35);s.items.splice(i,1);return true}
G.Alpine={tiles,N,W,L,a,alt,gradient,slope,geo,places,kinds,clamp,lerp,dist,within,fresh,restore,lineData,quote,build,stats,nextDay,remove};})(typeof window==="undefined"?globalThis:window);
