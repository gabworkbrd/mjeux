(function(G){
"use strict";
const A=Alpine, C=A.clamp, $=id=>document.getElementById(id);
function makeView(canvas){
let T=G.THREE; if(!T)throw Error("Three.js absent");
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,matchMedia("(pointer:coarse)").matches?1.1:1.35,Math.sqrt(2200000/(innerWidth*innerHeight))));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
const scene=new T.Scene();scene.background=new T.Color(0x9bc7e6);scene.fog=new T.FogExp2(0xc0d9eb,.000045);
const camera=new T.PerspectiveCamera(54,1,.4,100000);
const v=(x,y,z)=>new T.Vector3(x,y,z),world=p=>v(p.x,A.alt(p.x,p.z),p.z);
const sun=new T.DirectionalLight(0xffedd1,2.75);sun.position.set(-3400,7500,-6500);scene.add(sun,sun.target,new T.HemisphereLight(0xc0e0fc,0x727164,1.15));sun.castShadow=false;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.near=200;sun.shadow.camera.far=22000;sun.shadow.bias=-.00015;sun.shadow.normalBias=.2;
const sky=new T.Mesh(new T.SphereGeometry(65000,40,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sun:{value:v(-.54,.43,-.72).normalize()}},vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 dir; uniform vec3 sun; void main(){ vec3 d=normalize(dir);float h=max(d.y,0.);vec3 c=mix(vec3(.74,.85,.94),vec3(.012,.12,.35),pow(h,.48));float s=max(dot(d,sun),0.); c+=vec3(1.,.80,.46)*(.22*pow(s,28.)+1.4*pow(s,900.)+3.*smoothstep(.99990,.99996,s));float clouds=smoothstep(.72,.93,sin(d.x*27.+sin(d.z*14.)*1.6)*sin(d.z*15.3+d.x*12.)*.5+.5)*(1.-smoothstep(.2,.8,h));c=mix(c,vec3(.88,.93,.97),clouds*.13);gl_FragColor=vec4(c,1.); #include <colorspace_fragment> }'.replace('#include <colorspace_fragment>','\n#include <colorspace_fragment>\n')}));scene.add(sky);sky.renderOrder=-2;
// The visual surface uses exactly the same triangles as the simulation.
const geom=new T.BufferGeometry(),xyz=[],uv=[],indices=[];
function grid(n,u,v,step,heights){
 const start=xyz.length/3;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=u+i*step,z=v+j*step,k=j*n+i,b=start+k;
  xyz.push((x/(A.N-1)-.5)*A.W,heights[k],(z/(A.N-1)-.5)*A.L);
  uv.push(x/(A.N-1),1-z/(A.N-1));
  if(i===n-1||j===n-1)continue;
  if(step===1&&A.tiles.some(t=>x>=t.u&&x<t.u+20&&z>=t.v&&z<t.v+20))continue;
  indices.push(b,b+n,b+1,b+1,b+n,b+n+1);
 }
}
grid(A.N,0,0,1,A.a);
for(const t of A.tiles)grid(61,t.u,t.v,1/3,t.heights);
geom.setIndex(indices);
geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
xyz.length=uv.length=indices.length=0;
const pos=geom.attributes.position, col=new Float32Array(pos.count*3), snowColor=new T.Color(),rock=new T.Color(0x574e49),pine=new T.Color(0x79844e),snow=new T.Color(0xf3f8fd),ice=new T.Color(0xb9d8e6);
geom.computeVertexNormals();
const normals=geom.attributes.normal;
// A horizon test against the real elevation grid gives ridges persistent shadows
// outside the small shadow map reserved for nearby objects.
const visibility=new Float32Array(pos.count);
for(let i=0;i<pos.count;i++){
 const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i);
 let occ=0;
 for(let d=46;d<5400&&occ<1;d*=1.36){
  const rise=A.alt(x-.6*d,z-.8*d)-y;
  occ=Math.max(occ,(rise/d-.39)*5);
 }
 visibility[i]=Math.min(1,occ);
}
function terrainColors(season){for(let i=0;i<pos.count;i++){const h=pos.getY(i),x=pos.getX(i),z=pos.getZ(i),n=normals.getY(i);const texture=.5+.5*Math.sin(x*.019+Math.sin(z*.012)*2.1)*Math.cos(z*.022+x*.006);
const rocky=C((.91-n)*5.5+(texture-.5)*.24,0,1);const snowCover=season==="summer"?C((h-2870)/650,0,1):C((h-640)/720,0,1);
snowColor.copy(pine);if(season==="summer")snowColor.lerp(rock,C((h-2120)/480,0,1));snowColor.lerp(snow,snowCover).lerp(rock,rocky*.93);if(h>2900&&rocky<.45)snowColor.lerp(ice,.13+texture*.19);
const shadow=visibility[i];
snowColor.multiplyScalar(.96+texture*.10);
snowColor.r*=1-.72*shadow;snowColor.g*=1-.54*shadow;snowColor.b*=1-.31*shadow;col.set([snowColor.r,snowColor.g,snowColor.b],i*3)}if(geom.attributes.color)geom.attributes.color.needsUpdate=true;else geom.setAttribute("color",new T.BufferAttribute(col,3));}
terrainColors("winter");
// A physically lit, detail-textured material, with world-space granular snow and rock noise.
const texCanvas=document.createElement("canvas");texCanvas.width=texCanvas.height=128;
const tc=texCanvas.getContext("2d"),im=tc.createImageData(128,128);
for(let y=0;y<128;y++)for(let x=0;x<128;x++){let q=(x*73856093^y*19349663)>>>0,g=((q>>>7)^q)&63,shade=100+g+12*Math.sin(x*.45+y*.22)+9*Math.sin(y*.59);let j=(y*128+x)*4;im.data[j]=im.data[j+1]=im.data[j+2]=shade;im.data[j+3]=255}tc.putImageData(im,0,0);
const grain=new T.CanvasTexture(texCanvas);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(A.W/10,A.L/10);grain.anisotropy=4;
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.015,bumpMap:grain,bumpScale:.045});
const detail={value:0};mat.onBeforeCompile=shader=>{shader.uniforms.detailMode=detail;shader.vertexShader="varying vec3 vTerrainWorld;\n"+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvTerrainWorld=(modelMatrix*vec4(position,1.)).xyz;");
shader.fragmentShader="uniform float detailMode; varying vec3 vTerrainWorld;\nfloat hsh(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat noiseA(vec3 p){vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hsh(i),hsh(i+vec3(1.,0.,0.)),f.x),mix(hsh(i+vec3(0.,1.,0.)),hsh(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(hsh(i+vec3(0.,0.,1.)),hsh(i+vec3(1.,0.,1.)),f.x),mix(hsh(i+vec3(0.,1.,1.)),hsh(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}\n"+shader.fragmentShader;
shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\nfloat micro=.5;float drift=.5+.5*sin(vTerrainWorld.x*.027+sin(vTerrainWorld.z*.015));float coarse=.5+.5*cos(vTerrainWorld.z*.032+sin(vTerrainWorld.x*.017));if(detailMode>.5 && distance(cameraPosition,vTerrainWorld)<2500.){micro=noiseA(vTerrainWorld*1.2);drift=noiseA(vTerrainWorld*vec3(.027,.016,.045));coarse=noiseA(vTerrainWorld*.125);}float white=smoothstep(.23,.77,diffuseColor.b);float rangeM=length(cameraPosition-vTerrainWorld);float local=1.-smoothstep(70.,420.,rangeM);micro=mix(.5,micro,local);float strata=0.;if(local>0.){vec3 joint=vTerrainWorld*vec3(.48,1.1,.49);joint.y+=joint.x*.37+drift*4.+coarse*.73;strata=(abs(noiseA(joint)-.46)*4.-.6)*local;}float fleck=smoothstep(.46,.72,coarse+.22*(micro-.5));float stone=.37+.57*fleck+.39*micro+.24*strata;float powder=.72+.24*micro+.13*drift+.14*coarse;diffuseColor.rgb*=mix(stone,powder,white);float escarpment=1.-abs(normalize(cross(dFdx(vTerrainWorld),dFdy(vTerrainWorld))).y);float fault=smoothstep(.084,.29,escarpment+.19*(drift-.5)+.12*(coarse-.5));float vein=.20+.41*coarse+.26*strata+.36*micro;vec3 granite=mix(vec3(.073,.079,.096),vec3(.37,.332,.292),vein*vein);diffuseColor.rgb=mix(diffuseColor.rgb,granite*(.52+.48*drift),fault*.94);");
shader.fragmentShader=shader.fragmentShader.replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\nroughnessFactor=mix(.96,.54+.20*micro,white);");};
const ground=new T.Mesh(geom,mat);ground.receiveShadow=true;scene.add(ground);
const buildings=new T.Group(),trailGroup=new T.Group(),liftGroup=new T.Group(),draftGroup=new T.Group(),visitorGroup=new T.Group();scene.add(buildings,trailGroup,liftGroup,draftGroup,visitorGroup);
let seed=9158;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};const dummy=new T.Object3D();
const timber=new T.MeshStandardMaterial({color:0x594a40,roughness:1}),spruce=new T.MeshStandardMaterial({color:0x355f57,roughness:.94}),spruceSnow=new T.MeshStandardMaterial({color:0xd9e6ed,roughness:.94});
const trunk=new T.InstancedMesh(new T.CylinderGeometry(.8,1.5,1,6),timber,5200);
const tree=new T.InstancedMesh(new T.ConeGeometry(1,1,7),spruce,5200),snowTree=new T.InstancedMesh(new T.ConeGeometry(1,1,7),spruceSnow,5200);
let tcount=0;for(let i=0;i<35000&&tcount<5200;i++){const x=(rand()-.5)*A.W,z=(rand()-.5)*A.L,h=A.alt(x,z);if(h<720||h>2150||Math.hypot(...A.gradient(x,z))>.7||Math.sin(x*.004)*Math.sin(z*.003)>.65)continue;const size=7+rand()*9;dummy.rotation.set(0,rand()*6.28,0);
dummy.position.set(x,h+size*.22,z);dummy.scale.set(1,size*.44,1);dummy.updateMatrix();trunk.setMatrixAt(tcount,dummy.matrix);
dummy.position.y=h+size*.55;dummy.scale.set(size*.20,size,size*.20);dummy.updateMatrix();tree.setMatrixAt(tcount,dummy.matrix);
dummy.position.y=h+size*.68;dummy.scale.set(size*.185,size*.78,size*.185);dummy.updateMatrix();snowTree.setMatrixAt(tcount,dummy.matrix);tcount++}
for(const m of[trunk,tree,snowTree]){m.count=tcount;m.castShadow=true;m.receiveShadow=true;scene.add(m)}
const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x7d848a,roughness:.98}),1700);
let count=0;for(let i=0;i<10000&&count<1700;i++){let x=(rand()-.5)*A.W,z=(rand()-.5)*A.L,h=A.alt(x,z),g=Math.hypot(...A.gradient(x,z));if(h<1850||g<.40)continue;let r=2+rand()*13;dummy.position.set(x,h+r*.3,z);dummy.rotation.set(rand()*2,rand()*6.28,rand()*2);dummy.scale.set(r,r*(.5+rand()),r*(.5+rand()));dummy.updateMatrix();rocks.setMatrixAt(count++,dummy.matrix)}rocks.count=count;rocks.castShadow=true;scene.add(rocks);
// Fractured outcrops and scree use the sampled gradient, without altering elevation.
const shard=new T.IcosahedronGeometry(1,1);
const corners=shard.attributes.position;
for(let i=0;i<corners.count;i++){
 const x=corners.getX(i),y=corners.getY(i),z=corners.getZ(i);
 const r=1+.19*Math.sin(11*x+7*y+13*z);
 corners.setXYZ(i,x*r+.26*y,Math.min(.64,y*r)+x*.23+z*.16,z*r+.21*x);
}
shard.computeVertexNormals();
const granite=new T.MeshStandardMaterial({roughness:.96,flatShading:true});
const rockShader=mat.onBeforeCompile;
const piste=pisteFinish(T,A,mat);
granite.onBeforeCompile=shader=>{
 rockShader(shader);
 shader.vertexShader=shader.vertexShader.replace("modelMatrix*vec4(position,1.)","modelMatrix*instanceMatrix*vec4(position,1.)");
 shader.fragmentShader=shader.fragmentShader.replace("#include <roughnessmap_fragment>",`
  vec3 rockP=vTerrainWorld*vec3(1.6,4.7,1.6);
  rockP.y+=rockP.x*.61+coarse*2.;
  float band=noiseA(rockP);
  float crack=smoothstep(.025,.12,abs(band-.42));
  float grit=noiseA(vTerrainWorld*18.);
  diffuseColor.rgb*=mix(.34,1.32,band)*(.46+.54*crack)*(.52+grit);
  #include <roughnessmap_fragment>`);
};
const talus=new T.InstancedMesh(shard,granite,1200);
talus.receiveShadow=true;talus.castShadow=true;talus.visible=false;scene.add(talus);
function scree(p,mode,s){
 let n=0;
 for(let i=-28;i<=28;i++)for(let j=-28;j<=28;j++){
  const ix=i+Math.floor(p.x/3),iz=j+Math.floor(p.z/3),q=hash(ix,iz);
  if(q<.63)continue;
  const x=(ix+hash(ix,iz+3))*3,z=(iz+hash(ix+3,iz))*3;
  const h=A.alt(x,z),[gx,gz]=A.gradient(x,z,3),slope=Math.hypot(gx,gz);
  if(h<1850||slope<.28||mode==="ski"&&(slope<.63||nearTrack(x,z,s.items)))continue;
  const wall=slope>.76&&q>.91;
  const size=wall?.81+hash(ix+2,iz)*1.93:.07+hash(ix,iz+7)**4*.83;
  if(Math.hypot(x-p.x,z-p.z)<size+2||n>=1200)continue;
  dummy.position.set(x,h+size*.08,z);
  dummy.rotation.set(-.28,Math.atan2(gx,gz),q-.8);
  dummy.scale.set(size*(wall?1.3:1),size*(wall?1.7:.59),size*.78);
  dummy.updateMatrix();talus.setMatrixAt(n,dummy.matrix);
  talus.setColorAt(n++,new T.Color(0x968778).multiplyScalar(.42+hash(ix+17,iz)*.8));
 }
 talus.count=n;talus.instanceMatrix.needsUpdate=true;
 if(talus.instanceColor)talus.instanceColor.needsUpdate=true;
 talus.computeBoundingSphere();
}
const closeRocks=new T.InstancedMesh(shard,granite,350);
for(let i=0;i<350;i++)closeRocks.setColorAt(i,new T.Color(0x897e75).multiplyScalar(.7+.24*Math.sin(i)));
// Ragged whorls, dark undersides and snow on the upper branches.
const firShape=new T.LatheGeometry([[.05,-.48],[1,-.43],[.53,-.25],[.90,-.28],[.41,-.08],[.75,-.14],[.29,.10],[.59,.04],[.19,.24],[.40,.19],[.01,.5]].map(([r,h])=>new T.Vector2(r,h)),14);
const firPos=firShape.attributes.position, firPaint=[];
for(let i=0;i<firPos.count;i++){
 const t=(i%15)%14,j=Math.floor(i/15),r=t%2?.7:1;
 firPos.setXYZ(i,firPos.getX(i)*r,firPos.getY(i)+(t%2?.01:-.025)*Math.sin(j*2+t),firPos.getZ(i)*r);
 const value=j%2?.16:.95;firPaint.push(value,value,value);
}
firShape.computeVertexNormals();
firShape.setAttribute('color',new T.Float32BufferAttribute(firPaint,3));
const closeTrees=new T.InstancedMesh(firShape,new T.MeshStandardMaterial({vertexColors:true,color:0xbcd1d7,roughness:.97}),350);
const closeTrunks=new T.InstancedMesh(new T.CylinderGeometry(.6,.9,1,7),new T.MeshStandardMaterial({color:0x63554a,roughness:1}),350);
for(const g of[closeRocks,closeTrees,closeTrunks]){g.count=0;g.castShadow=true;g.visible=false;scene.add(g)}
let detailCell="";
const hash=(x,z)=>{let n=Math.imul(x,73856093)^Math.imul(z,19349663);n=Math.imul(n^(n>>>16),2246822519);return ((n^(n>>>13))>>>0)/4294967296};
function nearTrack(x,z,items){for(const i of items)if(i.kind==="piste"||i.kind==="lift")for(let j=1;j<i.points.length;j++){let a=i.points[j-1],b=i.points[j],dx=b.x-a.x,dz=b.z-a.z,t=C(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);if(Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<22)return true}return false}
let lastScree;
function detailNear(p,s,mode){const tile=Math.floor(p.x/36)+":"+Math.floor(p.z/36)+mode;if(tile!==lastScree){lastScree=tile;scree(p,mode,s)}const cx=Math.floor(p.x/120),cz=Math.floor(p.z/120),k=cx+":"+cz+mode;if(k===detailCell)return;detailCell=k;let nr=0,nt=0;
for(let ix=cx*6-10;ix<=cx*6+15;ix++)for(let iz=cz*6-10;iz<=cz*6+15;iz++){let hsh=hash(ix,iz),x=(ix+hsh*.71)*20,z=(iz+hash(iz,ix)*.9)*20,h=A.alt(x,z),g=Math.hypot(...A.gradient(x,z));if(Math.hypot(x-p.x,z-p.z)>290||Math.hypot(x-p.x,z-p.z)<8||(mode==="ski"&&nearTrack(x,z,s.items)))continue;
if(h>1950&&g>.19&&hsh>.50&&nr<350){let size=.6+Math.pow(hash(ix+71,iz),2)*3.1;dummy.position.set(x,h+size*.22,z);dummy.rotation.set(hsh*2,hash(ix,iz+4)*6.28,hash(ix+1,iz));dummy.scale.set(size,size*.6,size*.76);dummy.updateMatrix();closeRocks.setMatrixAt(nr++,dummy.matrix)}
if(h<2050&&h>800&&g<.64&&hsh>.58&&nt<350){let size=6+hash(ix+11,iz)*8;dummy.rotation.set(0,hsh*6.28,0);dummy.position.set(x,h+size*.55,z);dummy.scale.set(size*.22,size,size*.22);dummy.updateMatrix();closeTrees.setMatrixAt(nt,dummy.matrix);dummy.position.y=h+size*.2;dummy.scale.set(.24,size*.4,.24);dummy.updateMatrix();closeTrunks.setMatrixAt(nt++,dummy.matrix)}}
closeRocks.count=nr;closeTrees.count=closeTrunks.count=nt;for(const g of[closeRocks,closeTrees,closeTrunks]){g.instanceMatrix.needsUpdate=true;g.computeBoundingSphere();g.visible=true}}
const racer=makeSkier(T);
scene.add(racer.root);
// Two narrow grooves follow the actual ski positions on the DEM.
const marks=new T.BufferGeometry(),coords=new T.BufferAttribute(new Float32Array(300*12*3),3);
marks.setAttribute("position",coords);
const tracks=new T.Mesh(marks,new T.MeshBasicMaterial({color:0x6484a3,transparent:true,opacity:.44,depthWrite:false,side:T.DoubleSide}));
tracks.frustumCulled=false;scene.add(tracks);
let lastSki,slot=0,previous;
function carveMarks(p){
 if(lastSki!==p){lastSki=p;slot=0;previous=null;marks.setDrawRange(0,0)}
 if(p.air){previous=null;return}
 if(previous&&A.dist(previous,p)<.48)return;
 const pair=[];
 for(const d of [-.23,-.14,.14,.23]){
  const x=p.x+Math.cos(p.heading)*d,z=p.z+Math.sin(p.heading)*d;
  pair.push([x,A.alt(x,z)+.044,z]);
 }
 if(previous&&A.dist(previous,p)<6){
  let i=slot*12;
  for(const k of [0,2]){
   const a=previous.pair[k],b=previous.pair[k+1],c=pair[k],d=pair[k+1];
   for(const q of [a,b,c,c,b,d])coords.setXYZ(i++,...q);
  }
  coords.needsUpdate=true;marks.setDrawRange(0,Math.max(i,marks.drawRange.count));
  slot=(slot+1)%300;
 }
 previous={x:p.x,z:p.z,pair};
}
const player=new T.Group(),coat=new T.MeshStandardMaterial({color:0xf15f38}),dark=new T.MeshStandardMaterial({color:0x192735}),face=new T.MeshStandardMaterial({color:0xefc9ad}),white=new T.MeshStandardMaterial({color:0xd9edff});
function object(g,m,x=0,y=0,z=0,parent=player){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
object(new T.CapsuleGeometry(.29,.57,4,8),coat,0,1.04,0);object(new T.SphereGeometry(.21,12,8),face,0,1.63,0);object(new T.SphereGeometry(.23,12,8),dark,0,1.73,0);
const legL=object(new T.BoxGeometry(.20,.57,.21),dark,-.16,.45,0),legR=object(new T.BoxGeometry(.20,.57,.21),dark,.16,.45,0);
object(new T.BoxGeometry(.43,.64,.2),dark,0,1.02,.32);const skis=[object(new T.BoxGeometry(.12,.06,1.65),white,-.16,.055,0),object(new T.BoxGeometry(.12,.06,1.65),white,.16,.055,0)];
const arms=[-1,1].map(side=>{
 const arm=object(new T.CapsuleGeometry(.095,.48,3,6),coat,.34*side,1.06,-.13);
 arm.rotation.z=side*.24;
 return arm;
});
for(const ski of skis){
 object(new T.BoxGeometry(.12,.07,.31),coat,0,.047,-.87,ski).rotation.x=.32;
 object(new T.BoxGeometry(.16,.22,.36),dark,0,.11,0,ski);
}
const marker=new T.Mesh(new T.OctahedronGeometry(1.75),new T.MeshBasicMaterial({color:0xffb532}));
scene.add(marker);
const spray=new T.InstancedMesh(new T.IcosahedronGeometry(.05),white,56);
spray.frustumCulled=false;scene.add(spray);
const hanging=new T.Group();scene.add(hanging);
for(const side of [-1,1]){
 const ski=skis[side<0?0:1].clone();
 ski.position.set(side*.18,-1.59,-.64);ski.rotation.x=.14;hanging.add(ski);
 object(new T.BoxGeometry(.2,.52,.23),dark,side*.18,-1.23,-.56,hanging);
 object(new T.BoxGeometry(.21,.22,.57),dark,side*.18,-.99,-.29,hanging);
}
scene.add(player);player.visible=false;
function clear(group){while(group.children.length){const o=group.children.pop();o.traverse(c=>{if(c.isInstancedMesh)c.dispose();if(c.geometry)c.geometry.dispose();if(c.material&&c.material!==mat)c.material.dispose()});}}
const m=(color,roughness=.8)=>new T.MeshStandardMaterial({color,roughness});
const lineColor={Verte:0x21c77b,Bleue:0x258cf9,Rouge:0xe64b58,Noire:0x141d2e};
function linePoints(points,dy=2){const arr=[];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=Math.max(2,Math.ceil(A.dist(a,b)/20));for(let j=i===1?0:1;j<=n;j++){let x=A.lerp(a.x,b.x,j/n),z=A.lerp(a.z,b.z,j/n);arr.push(v(x,A.alt(x,z)+dy,z))}}return arr;}
function pathMesh(points,group,color,width=14){const lines=linePoints(points),verts=[],idx=[];for(let i=0;i<lines.length;i++){let a=lines[Math.max(0,i-1)],b=lines[Math.min(lines.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;let p=lines[i];for(let side of [-1,1]){let x=p.x+dz/l*width*side,z=p.z-dx/l*width*side;verts.push(x,A.alt(x,z)+3,z)}if(i){let j=2*i;idx.push(j-2,j-1,j,j,j-1,j+1)}}const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();let mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.86,transparent:true,opacity:.83}));mesh.receiveShadow=true;group.add(mesh);return lines;}
const {building,lift,lines:chairs}=alpineResort(T,A,buildings,liftGroup);
let lastKey="",dirty=true,lastRenderTime=0,lastActive=false;
function sync(s,mode){const key=JSON.stringify(s.items)+"|"+mode;if(key!==lastKey){dirty=true;lastKey=key;piste.rebuild(mode==="explore"?[]:s.items);clear(buildings);clear(trailGroup);clear(liftGroup);chairs.length=0;buildings.visible=trailGroup.visible=liftGroup.visible=mode!=="explore";if(mode!=="explore"){for(const i of s.items){if(i.kind==="piste"&&i.points.length>1){let p=linePoints(i.points);const posts=new T.InstancedMesh(new T.CylinderGeometry(.10,.075,2.3,6),m(lineColor[i.level]),2*Math.ceil(p.length/3));
 let count=0;
 for(let j=0;j<p.length;j+=3){
  const r=p[j],dir=p[Math.min(j+1,p.length-1)].clone().sub(p[Math.max(0,j-1)]);
  dir.y=0;dir.normalize();
  for(const side of [-15,15]){
   const x=r.x+dir.z*side,z=r.z-dir.x*side;
   posts.setMatrixAt(count++,new T.Matrix4().makeTranslation(x,A.alt(x,z)+1.1,z));
  }
 }
 posts.count=count;trailGroup.add(posts);
}else if(i.kind==="lift"){if(A.dist(i.points[0],i.points.at(-1))>1)lift(i);}else building(i);}}}
const targetCount=mode==="explore"?0:Math.min(90,Math.round(s.visitors/7));if(visitorGroup.children.length!==targetCount){dirty=true;clear(visitorGroup);const loc=s.items.filter(i=>i.kind==="village"||i.kind==="hotel");if(loc.length)for(let i=0;i<targetCount;i++){let origin=loc[i%loc.length].points[0];let g=new T.Group();g.userData={origin,offset:i*2.39,rad:15+(i%11)*4};visitorGroup.add(g);object(new T.CapsuleGeometry(.4,1.1,3,6),m([0x36a1cc,0xe55d4c,0xeac364,0x33866c][i%4]),0,.9,0,g);object(new T.SphereGeometry(.35,7,6),m(0xe1bda3),0,1.9,0,g)}}}
function draft(points){dirty=true;clear(draftGroup);if(points.length>1)pathMesh(points,draftGroup,0xf5c957,9);for(let q of points){let p=world(q);object(new T.CylinderGeometry(7,7,30,10),m(0xffcf70),p.x,p.y+15,p.z,draftGroup)}}
let focus=v(0,1400,0),az=.75,tilt=.72,range=28000,season="winter",viewMode=0; const ray=new T.Raycaster(),ndc=new T.Vector2();
function resize(){dirty=true;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}resize();window.addEventListener("resize",resize);
function recenter(p,zoom=5800){dirty=true;focus.copy(world(p));range=zoom;az=.65;tilt=zoom<200?.38:.74;}
function overview(){dirty=true;focus.set(0,1450,0);range=31500;az=.50;tilt=.88}
function zoom(f){dirty=true;range=C(range*f,35,49000)}
function rotate(dx,dy){dirty=true;az-=dx*.006;tilt=C(tilt+dy*.004,.19,1.39)}
function pan(dx,dy){dirty=true;const scale=range*.0015;focus.x=C(focus.x+(-dx*Math.cos(az)+dy*Math.sin(az))*scale,-A.W/2,A.W/2);focus.z=C(focus.z+(dx*Math.sin(az)+dy*Math.cos(az))*scale,-A.L/2,A.L/2);focus.y=A.alt(focus.x,focus.z)}
function pick(x,y){const r=canvas.getBoundingClientRect();ndc.set((x-r.left)/r.width*2-1,-((y-r.top)/r.height)*2+1);ray.setFromCamera(ndc,camera);const hit=ray.intersectObject(ground,false)[0];return hit?{x:hit.point.x,z:hit.point.z}:null}
const labels=A.places.map(p=>{const el=document.createElement("span");el.className="maplabel";el.textContent=p.name;$("maplabels").append(el);return{p,el}});
function labelUpdate(active){if(active)return;for(const {p,el} of labels){let q=world(p);q.y+=50;q.project(camera);el.hidden=range<200||q.z>1||q.z<0||Math.abs(q.x)>1||Math.abs(q.y)>1;el.style.left=((q.x+1)*50)+"%";el.style.top=((1-q.y)*50)+"%"}}
function render(s,mode,pl,time,dt){const wanted=mode==="explore"?"summer":"winter";if(wanted!==season){season=wanted;closeTrees.material.color.setHex(season==="winter"?0xbcd1d7:0x476654);dirty=true;terrainColors(season);snowTree.visible=season==="winter";scene.background=new T.Color(season==="winter"?0x9bc7e6:0x87bce1)}
const active=!!pl;hanging.visible=pl?.trip?.stage==="ride";talus.visible=active;sun.castShadow=active||range<450;
if(active!==lastActive){lastActive=active;dirty=true;detailCell="";for(const g of[closeRocks,closeTrees,closeTrunks])g.visible=active;}
if(!active&&!dirty&&(!(chairs.length||visitorGroup.children.length)||time-lastRenderTime<.14))return;
dirty=false;lastRenderTime=time;detail.value=active||range<1600?1:0;spray.visible=false;marker.visible=false;
piste.scale.value=active?0:C((range-140)/510,0,1);
tracks.visible=active&&!pl.trip&&mode==="ski";
racer.root.visible=tracks.visible&&viewMode!==1;
player.visible=active&&!pl.trip&&(mode!=="ski"||viewMode===1);
for(const o of player.children)o.visible=viewMode!==1;
skis.forEach(x=>x.visible=mode==="ski");
if(pl){detailNear(pl,s,mode);const groundY=A.alt(pl.x,pl.z),py=groundY+(pl.air||0);player.position.set(pl.x,py,pl.z);const skiing=mode==="ski"&&!pl.trip,edge=pl.edge||0;
if(pl.trip){player.visible=false;}
if(pl.goal&&!pl.won){
 marker.visible=true;marker.position.copy(world(pl.goal));marker.position.y+=3+Math.sin(time*2)*.28;
}else marker.visible=false;
const forward=v(Math.sin(pl.heading),0,-Math.cos(pl.heading));
const heightAt=d=>A.alt(pl.x+d*forward.x,pl.z+d*forward.z);
const slope=Math.atan((heightAt(1)-heightAt(-1))*.5);
if(skiing){
 const [gx,gz]=A.gradient(pl.x,pl.z,.9);
 const bank=Math.atan(gx*Math.cos(pl.heading)+gz*Math.sin(pl.heading));
 racer.root.position.set(pl.x,py+.046,pl.z);
 racer.pose({...pl,angle:pl.heading,turn:edge,impact:pl.impact||0,tuck:pl.tuck||0,brake:pl.brake||0},slope,bank,time,false);
 carveMarks(pl);
}
player.rotation.set(skiing?slope:0,-pl.heading,-edge*.31,"YXZ");
legL.rotation.x=skiing?0:Math.sin(time*8)*.35*Math.min(1,pl.speed);
legR.rotation.x=-legL.rotation.x;
arms.forEach((arm,i)=>arm.rotation.x=skiing?.54+edge*(i?-.3:.3):pl.climb?2.3+legL.rotation.x*(i?1:-1):(i?1:-1)*legL.rotation.x);
if(skiing&&!pl.air&&pl.speed>4&&(Math.abs(edge)>.15||pl.braking)){
 spray.visible=true;
 for(let i=0;i<56;i++){
  const t=(i/56+time*2.6)%1,side=pl.braking?(i%2?1:-1):-Math.sign(edge);
  const d=t*pl.speed*.3,w=side*(.22+t*(1.1+.7*Math.sin(87*i)));
  const x=pl.x-d*forward.x-w*forward.z,z=pl.z-d*forward.z+w*forward.x;
  dummy.position.set(x,A.alt(x,z)+.09+t*(1-t)*(2+Math.cos(i)),z);
  dummy.scale.setScalar((1-t)*1.5);dummy.updateMatrix();spray.setMatrixAt(i,dummy.matrix);
 }
 spray.instanceMatrix.needsUpdate=true;
}
if(pl.trip){
 const {stage,eye}=pl.trip;
 const seated=stage==="ride";
 // The seat hanger is central. Offset the eye to the right-hand passenger.
 const right=seated?.58:0;
 camera.position.set(pl.x+right*Math.cos(pl.trip.line.heading),eye,pl.z+right*Math.sin(pl.trip.line.heading));
 hanging.position.copy(camera.position);hanging.rotation.set(.03*Math.sin(time*1.6),-pl.trip.line.heading,0,"YXZ");
 camera.rotation.set(pl.pitch, -pl.heading,0,"YXZ");
 camera.fov=78;camera.updateProjectionMatrix();
}else if(skiing){
 const first=viewMode===1,wide=viewMode===2,speed=pl.speed/36;
 const dist=first?.09:wide?6.75:4.08+.68*speed;
 const aim=pl.heading-(pl.carve||0)*(first?.16:.32);
 const delta=aim-(pl.yaw??aim);
 pl.yaw=(pl.yaw??aim)+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-5.7*dt));
 const dx=Math.sin(pl.yaw),dz=-Math.cos(pl.yaw);
 const pitch=C(Math.atan((A.alt(pl.x+dx*10,pl.z+dz*10)-groundY)/10),-.87,.35);
 pl.look=(pl.look??pitch)+(pitch-(pl.look??pitch))*(1-Math.exp(-5.15*dt));
 const extra=first?1.39-.14*(pl.tuck||0):wide?3.62:1.94;
 const x=pl.x-dx*dist,z=pl.z-dz*dist;
 const y=Math.max(A.alt(x,z)+extra*.65,py+extra-Math.tan(pl.look)*dist);
 camera.position.set(x,y,z);
 const look=first?pl.look-.13:Math.atan2(py+(wide?2.1:1.14)-y,dist);
 camera.rotation.set(look,-pl.yaw,-edge*(first?.104:.043),'YXZ');
 camera.fov=(first?76:wide?62:57)+speed*6;
 camera.updateProjectionMatrix();
}else{
const fp=viewMode===1,dist=fp?0:viewMode===2?10:3.5;
const lift=fp?1.68:viewMode===2?5:2.15;
const blend=1-Math.exp(-dt*9);
const pitch=Math.atan((heightAt(10)-groundY)/10)*.92;
pl.look=(pl.look??pitch)+(pitch-(pl.look??pitch))*blend;
const eye=py+lift;
const behind=Math.max(heightAt(-dist)+1.3,eye-dist*Math.tan(pl.look));
camera.position.set(pl.x,behind,pl.z).addScaledVector(forward,-dist);
camera.position.y=Math.max(camera.position.y,A.alt(camera.position.x,camera.position.z)+1.15);
const ahead=v(pl.x,eye,pl.z).addScaledVector(forward,12);
ahead.y+=12*Math.tan(C(pl.look+(pl.pitch||0)-(fp?.12:.19),-1.07,1.1));
if(!fp)ahead.y=Math.max(ahead.y,heightAt(12)+.7);camera.lookAt(ahead);
camera.fov+=(70-camera.fov)*blend;
camera.updateProjectionMatrix();
}
sun.target.position.set(pl.x,py,pl.z);sun.position.copy(sun.target.position).add(v(-2700,2150,-3600));Object.assign(sun.shadow.camera,{left:-65,right:65,top:65,bottom:-65});sun.shadow.camera.updateProjectionMatrix();scene.fog.density=.000058;
}else{camera.fov=54;camera.updateProjectionMatrix();camera.position.set(focus.x+Math.sin(az)*Math.cos(tilt)*range,focus.y+Math.sin(tilt)*range,focus.z+Math.cos(az)*Math.cos(tilt)*range);camera.position.y=Math.max(camera.position.y,A.alt(camera.position.x,camera.position.z)+6);camera.lookAt(focus);sun.target.position.set(focus.x,focus.y,focus.z);sun.position.copy(sun.target.position).add(v(-8100,6450,-10800));const radius=Math.max(80,range*.8);Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius});sun.shadow.camera.updateProjectionMatrix();scene.fog.density=.000010;}
sky.position.copy(camera.position);for(const move of chairs)move(time);
for(const g of visitorGroup.children){const {origin,offset,rad}=g.userData,a=time*.14+offset;g.position.set(origin.x+Math.cos(a)*rad,0,origin.z+Math.sin(a)*rad);g.position.y=A.alt(g.position.x,g.position.z);g.rotation.y=a;}
camera.updateMatrixWorld();labelUpdate(active);renderer.render(scene,camera);}
return{renderer,render,sync,draft,recenter,overview,zoom,rotate,pan,pick,camera:()=>{viewMode=(viewMode+1)%3;return ["Vue de dos","Première personne","Vue éloignée"][viewMode]},setActive(pl){dirty=true;if(pl){camera.position.copy(world(pl));camera.position.y+=5;}}};
}
G.makeAlpineView=makeView;
})(window);
