'use strict';
function wilderness(canvas,game){
 const T=THREE,V=Vale,{sin,cos,max,min,abs,PI,hypot}=Math,{smooth,noise,clamp,mix}=V;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.07,1400);
 const small=matchMedia('(pointer:coarse)').matches;
 const renderer=new T.WebGLRenderer({canvas,antialias:!small,powerPreference:'high-performance'});
 const quality=document.getElementById('quality');
 let mode=small?1:2;
 try{const saved=localStorage.getItem('valbrume-quality');if(/^[012]$/.test(saved))mode=+saved}catch{}
 const wetness={value:0},mirrorWeight={value:0};
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const vec=(...args)=>new T.Vector3(...args),color=n=>new T.Color(n);
 let seed=713;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const temp=new T.Object3D(),cube=new T.BoxGeometry();
 const lam=o=>new T.MeshLambertMaterial(o);
 function mesh(geo,mat,parent=scene){
  const o=new T.Mesh(geo,mat);o.receiveShadow=o.castShadow=true;parent.add(o);return o
 }
 function group(parent=scene){const g=new T.Group();parent.add(g);return g}
 function batch(root=scene,geo=cube,material=lam({})){
  const entries=[];
  function add(col,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(rx,ry,rz,'YXZ');temp.updateMatrix();
   entries.push([temp.matrix.clone(),color(col)]);
  }
  add.end=()=>{
   const m=new T.InstancedMesh(geo,material,entries.length);
   entries.forEach(([a,c],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,c)});
   m.castShadow=m.receiveShadow=true;root.add(m);return m;
  };
  return add;
 }
 const loader=new T.TextureLoader();
 const texture=path=>{const t=loader.load(path);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;return t};
 const granite=texture('../dustline/granite.webp'),soil=texture('../dustline/mud.webp');
 scene.fog=new T.FogExp2(0xf2c7a4,.0036);
 const sun=new T.DirectionalLight(0xffd39b,2.65),ambient=new T.HemisphereLight(0xcde6ff,0x917565,1.25);
 scene.add(sun,sun.target,ambient);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-39,right:39,bottom:-39,top:39,near:2,far:230});
 sun.shadow.mapSize.setScalar(small?1024:2048);sun.shadow.bias=-.00022;sun.shadow.normalBias=.045;
 const uniforms={sunDir:{value:vec()},horizon:{value:color(0xffc891)},zenith:{value:color(0x376691)},t:{value:0},light:{value:1}};
 const sky=mesh(new T.SphereGeometry(990,32,20),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms,
  vertexShader:'varying vec3 ray;void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 ray;uniform vec3 horizon,zenith,sunDir;uniform float t,light;
  float hash(vec2 x){return fract(sin(dot(x,vec2(32.19,81.51)))*3827.3);}
  float n(vec2 x){vec2 i=floor(x),f=smoothstep(0.,1.,fract(x));return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  void main(){
   vec3 d=normalize(ray);float v=max(0.,d.y);
   vec3 c=mix(horizon,zenith,smoothstep(.04,.86,v));
   vec2 uv=d.xz*2.8/(.12+v)+t*.004;
   float clouds=n(uv)*.53+n(uv*2.4)*.27+n(uv*5.)*.15+n(uv*12.)*.05;
   c=mix(c,mix(horizon,vec3(1.),.24)*(.55+clouds*.58),smoothstep(.50,.76,clouds)*smoothstep(.04,.21,v)*.77);
   float s=max(dot(d,sunDir),0.);
   c+=vec3(1.,.57,.19)*light*(.54*pow(s,9.)+.5*pow(s,155.)+2.2*pow(s,1480.));
   c+=smoothstep(.99973,.99981,s)*light*vec3(3.,2.2,1.6);
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }));sky.castShadow=sky.receiveShadow=false;sky.renderOrder=-5;
 // Folded ridges on the horizon. The inner valley uses the driving height field.
 function mountain(x,z){
  const r=hypot(x,z),a=Math.atan2(x,-z);
  const ridge=1-abs(noise(x*.018,z*.018)*2-1);
  return 24+smooth(111,270,r)*(33+54*noise(x*.009,z*.009)+ridge*31+26*sin(a*8+2)+23*sin(a*17+1.2))+noise(x*.09,z*.09)*13+noise(x*.23,z*.23)*4;
 }
 function land(far){
  const size=far?1030:340,n=far?(small?150:230):340;
  const g=new T.PlaneGeometry(size,size,n,n);g.rotateX(-PI/2);
  const p=g.attributes.position,paint=[],data=[];
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),r=max(abs(x),abs(z));
   const d=far?90:V.nearest(x,z).d;
   let y=far?mix(-26,mountain(x,z),smooth(136,185,r)):V.height(x,z,d);
   if(!far&&r>153)y-=smooth(153,170,r)*45;
   p.setY(i,y);
   const a=noise(x*.13,z*.13),b=noise(x*.036,z*.036);
   const lane=d+.26*(a-.5);
   const path=(1-smooth(2.64,3.6,lane));
   const c=color(far?0x797675:0x40562e).lerp(color(far?0xa09587:0xb39a4f),b*.74+a*.28);
   if(!far){
    c.lerp(color(0xbba484),1-smooth(.7,4,V.bank(x,z)));
    c.lerp(color(0xb99264),path);
    c.multiplyScalar(.75+noise(x*.72,z*.72)*.38);
   }
   data.push(d,path,far?1:0);paint.push(c.r,c.g,c.b);
  }
  g.computeVertexNormals();
  const normal=g.attributes.normal;
  for(let i=0;i<p.count;i++){
   const slope=normal.getY(i),y=p.getY(i),x=p.getX(i),z=p.getZ(i);
   const c=new T.Color().fromArray(paint,i*3);
   c.lerp(color(0x6c6762),1-smooth(.56,.85,slope));
   const snow=smooth(78,122,y+noise(x*.09,z*.09)*21)*smooth(.36,.73,slope);
   c.lerp(color(0xfffcf7),snow);c.toArray(paint,i*3)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(paint,3));
  g.setAttribute('track',new T.Float32BufferAttribute(data,3));
  // Horizon occlusion from eight terrain profiles, baked once in vertex space.
  if(!far){
   for(let z=8;z<=n-8;z++)for(let x=8;x<=n-8;x++){
    const i=z*(n+1)+x,y=p.getY(i);
    let occ=0;
    for(const step of [1,-1,n+1,-n-1,n,-n,n+2,-n-2]){
     let horizon=0;
     for(let r=1;r<=8;r*=2)horizon=max(horizon,(p.getY(i+r*step)-y)/r);
     occ+=horizon/Math.sqrt(1+horizon*horizon);
    }
    data[3*i+2]=occ/8;
   }
   g.attributes.track.array.set(data);
   for(let i=0;i<p.count;i++)g.attributes.uv.setXY(i,p.getX(i)/4,-p.getZ(i)/4);
  }
  const mat=far?lam({vertexColors:true,flatShading:true}):new T.MeshStandardMaterial({
   vertexColors:true,normalMap:earth.normalMap,normalScale:new T.Vector2(.91,.91)
  });
  mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{wetness,earthMap:{value:earth.map},stoneMap:{value:granite},dirtMap:{value:soil}});
   s.vertexShader="attribute vec3 track; varying vec3 w,road;\n"+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nw=position;road=track;');
   s.fragmentShader="uniform float wetness;uniform sampler2D earthMap,dirtMap,stoneMap;varying vec3 w,road;\n"+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uv=w.xz*.129+w.y*.031;
    vec3 mud=texture2D(dirtMap,uv).rgb;
    vec3 weights=abs(normalize(cross(dFdx(w),dFdy(w))));
    weights*=weights;
    float detail=dot(weights,vec3(texture2D(stoneMap,w.zy*.27).b,
     texture2D(stoneMap,w.xz*.19).b,texture2D(stoneMap,w.xy*.27).b));
    float grains=texture2D(dirtMap,w.xz*.86).g;
    diffuseColor.rgb*=mix(.53+.94*grains,1.,smoothstep(8.,39.,distance(w,cameraPosition)));
    float rut=1.-smoothstep(.12,.41,abs(road.x-.86+.12*sin(w.z*.63)));
    diffuseColor.rgb*=mix(.44+1.4*detail,.55+1.1*mud.b,road.y);
    diffuseColor.rgb*=1.-rut*.33*road.y;
    diffuseColor.rgb*=.72+.51*texture2D(stoneMap,uv*.17).b;
   `);
   if(!far)s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec2 loam=texture2D(earthMap,w.xz*vec2(.25,-.25)).rg;
    float patchiness=texture2D(earthMap,w.xz*.043).r;
    float damp=clamp(wetness*.87+.66*(1.-smoothstep(.2,2.4,w.y))+.18*rut*road.y
      +(.7-patchiness)*1.6+(.64-loam.r)*.63,0.,1.);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.33,.29),damp)*(.19+1.02*loam.r)*mix(.94,.77,road.y);
    roughnessFactor=mix(.98,.21,damp*damp)*loam.g;
   `).replace('#include <aomap_fragment>',`
    reflectedLight.indirectDiffuse*=clamp(1.-road.z*1.35-.57*max(0.,.67-loam.r),.28,1.);
    reflectedLight.indirectSpecular*=1.-road.z*.8;
   `);
  };
  const m=mesh(g,mat);m.castShadow=false;
 }
 const earth=surface("loam");land(true);land(false);
 // Tileable relief fields. Red drives value, green roughness, finite differences supply normals.
 function surface(kind){
  const n=256,values=new Float32Array(n*n),rgb=new Uint8Array(n*n*4),norm=rgb.slice();
  function tile(u,v,a,b){
   const x=u*a,z=v*b;
   return mix(mix(noise(x,z),noise(x-a,z),u),mix(noise(x,z-b),noise(x-a,z-b),u),v);
  }
  for(let i=0;i<n*n;i++){
   const u=(i%n)/n,v=Math.floor(i/n)/n;
   const fleck=noise(u*211,v*211)-.5,warp=tile(u,v,5,4)-.5;
   const knot=hypot((u-.38)*2,v-.6),swirl=.052*Math.exp(-knot*15);
   const vein=v+(kind==='pine'?.133:.046)*warp+swirl;
   const seam=abs(sin(PI*(vein*13+tile(u,v,7,9))));
   values[i]=kind==='loam'?.08+.37*tile(u,v,4,4)+.24*tile(u,v,13,13)+.18*tile(u,v,34,34)+.11*tile(u,v,91,91)+fleck*.19:
    kind==='pine'?.51+.35*warp+.11*sin(vein*PI*86)+.21*tile(u,v,9,130)-.36*Math.exp(-seam*9)-swirl*6+fleck*.12:
    kind==='bark'?.16+.74*tile(u+.013*warp,v,47,5)+.23*tile(u,v,97,14)+fleck*.23:
    .36+.56*warp+.32*tile(u,v,23,37)-.25*Math.exp(-seam*8)+.06*sin((vein+.09*warp)*PI*36)+fleck*.4;
  }
  for(let i=0;i<n*n;i++){
   const f=values[i],j=i*4;
   rgb.set([clamp(.17+f)*255,clamp(1.05-f*.36)*255,255,255],j);
   const dx=values[i%256===255?i-255:i+1]-f,dy=values[(i+n)%values.length]-f;
   const normal=vec(-dx*3,-dy*3,1).normalize();
   norm.set([127+127*normal.x,127+127*normal.y,127+127*normal.z,255],j);
  }
  function map(data){
   const t=new T.DataTexture(data,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;
   t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
  }
  const albedo=map(rgb),mat=new T.MeshStandardMaterial({map:albedo,normalMap:map(norm),roughnessMap:albedo});
  mat.onBeforeCompile=s=>s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= pow(texture2D(map,vMapUv).rrr,vec3(1.65))*1.65;');
  return mat;
 }
 const timber=surface('pine'),rind=surface('bark'),cliffMat=surface('gneiss');
 rind.map.repeat.y=rind.normalMap.repeat.y=4;
 const bark=batch(scene,new T.CylinderGeometry(.47,1,1,9),rind);
 const needles=texture('../vtt/fir.webp');needles.colorSpace=T.SRGBColorSpace;
 const treeGeo=new T.PlaneGeometry(1,1,1,14);treeGeo.translate(0,.5,0);
 for(let i=0;i<treeGeo.attributes.uv.count;i++){
  const uv=treeGeo.attributes.uv,t=uv.getY(i),u=mix(.009,t<.27?.267:t<.42?.291:t<.58?.306:.316,uv.getX(i));
  uv.setX(i,u);treeGeo.attributes.position.setX(i,(u-.162)*3.27);
 }
 const treeMat=lam({map:needles,side:T.DoubleSide,alphaTest:.37});
// Thin foliage approximation, strongest when looking towards the sun.
 function translucent(mat){
  mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,uniforms);
   s.fragmentShader='uniform vec3 sunDir;uniform float light;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 incoming=mat3(viewMatrix)*sunDir;
    float back=pow(max(0.,dot(incoming,-normalize(vViewPosition))),4.);
    outgoingLight+=diffuseColor.rgb*vec3(1.13,1.22,.51)*light*back*(.22+.79*max(0.,-dot(normal,incoming)));
    #include <opaque_fragment>
   `);
  };return mat;
 }
 translucent(treeMat);
 const chunks=new Map();
 for(const {x,y,z,h,t} of V.trees){
  if(max(abs(x),abs(z))>152)continue;
  const k=Math.floor(x/44)*40+Math.floor(z/44);
  if(!chunks.has(k))chunks.set(k,batch(scene,treeGeo,treeMat));
  const pine=chunks.get(k),angle=PI*random(),w=h*(.32+.14*random());
  const hue=t>.88?0xf6bc62:t>.5?0xa5cda9:0xe3edcb;
  for(let i=0;i<2;i++)pine(hue,x,y-.58,z,w,h,1,0,angle+i*PI/2);
  bark(0x71513b,x,y+h*.23,z,.14+h*.009,h*.61,.14+h*.009);
 }
 for(const b of chunks.values())b.end();bark.end();
 // Offset and shear successive rings, keeping the bedding almost horizontal.
 function outcrop(seed){
  const g=new T.CylinderGeometry(.67,.89,2,8,5),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const k=.82+.48*noise(x*2+seed,z*2+y*.65)+.08*sin(y*11);
   p.setXYZ(i,x*k+.18*y,y*.89+x*.16+.24*noise(x*3,z+seed),z*k-.12*y);
  }
  g.computeVertexNormals();return g;
 }
 cliffMat.onBeforeCompile=s=>{
  s.uniforms.granite={value:granite};
  s.vertexShader='varying vec3 strata;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstrata=(instanceMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader='uniform sampler2D granite;varying vec3 strata;\n'+s.fragmentShader.replace('#include <map_fragment>', `
   float veins=texture2D(map,vMapUv).r;
   vec2 st=strata.xz*.39+strata.y*vec2(.17,.43);
   float stone=texture2D(granite,st).b;
   float tintNoise=texture2D(granite,st*.28).g;
   diffuseColor.rgb*=mix(vec3(.48,.43,.38),vec3(1.09,1.08,1.05),tintNoise)*(.28+1.55*stone)*(.44+.86*veins);
  `);
 };
 const blocks=[7,23,51].map(i=>batch(scene,outcrop(i),cliffMat));
 function stones(...args){blocks[Math.floor(random()*3)](...args)}
 for(const {x,z,y,r} of V.stones)if(max(abs(x),abs(z))<=152)stones(0xa69b8a,x,y,z,r,r*(.54+random()*.59),r*.95,random()*.32,random()*6,random()*.28);
 for(let i=0;i<400;i++){
  const sign=random()<.5?-1:1,x=sign*(120+random()*25),z=random()*260-130;
  const h=5+random()*21;
  stones(0x978c7d,x,V.height(x,z),z,5+random()*6,h,5+random()*5,.15,random()*.5,sign*.17);
 }
 blocks.forEach(b=>b.end());
 const grassGeo=new T.BufferGeometry(),blades=[];
 for(let i=0;i<14;i++){
  let x=random()-.5,z=random()-.5,h=.35+random()*.78;
  const a=i*2.4,dx=cos(a),dz=sin(a),width=.017+.012*h;
  blades.push(x-width*dz,-.14,z+width*dx,x+width*dz,-.14,z-width*dx,x+.29*dx,h,z+.29*dz);
 }
 grassGeo.setAttribute('position',new T.Float32BufferAttribute(blades,3));grassGeo.computeVertexNormals();
 const grass=batch(scene,grassGeo,translucent(lam({side:T.DoubleSide})));
 const gravel=batch(scene,new T.IcosahedronGeometry(1,0));
 for(let i=0;i<20000;i++){
  let x=random()*184-92,z=random()*208-108,d=V.nearest(x,z).d;
  if(d>18||V.bank(x,z)<1.6)continue;
  if(d>3.1&&noise(x*.18,z*.18)>.58){
   const r=.045+random()**3*.23;
   gravel(random()<.5?0x998474:0x696359,x,V.height(x,z),z,r,r*.57,r*.81,.24,random()*6);
  }
  const y=V.height(x,z,d),h=.21+random()*.47;
  if(d>2.9)grass(random()>.66?0xc0a465:0x829049,x,y-.11,z,h*1.6,h,h*1.6,0,random()*6);
  else if(random()<.49)gravel(0x887355,x,y+.025,z,h*.19,h*.08,h*.13,0,random()*6);
 }
 grass.end().castShadow=false;gravel.end().castShadow=false;
 // Mirror the distant bank at a lower resolution, then distort the reflection in world space.
 const rt=new T.WebGLRenderTarget(small?300:512,small?180:288),mirror=camera.clone();
 const waterGeo=new T.PlaneGeometry(330,54,330,54);waterGeo.rotateX(-PI/2);
 const depths=[],wp=waterGeo.attributes.position;
 for(let i=0;i<wp.count;i++)depths.push(-V.height(wp.getX(i),wp.getZ(i)));
 waterGeo.setAttribute('depth',new T.Float32BufferAttribute(depths,1));
 const shoreline=[new T.Plane(vec(0,1,0),.02)];
 const water=mesh(waterGeo,new T.ShaderMaterial({
  uniforms:{...uniforms,mirrorWeight,reflection:{value:rt.texture},projector:{value:new T.Matrix4()},waves:{value:soil}},
  vertexShader:`attribute float depth;varying float bed;varying vec4 clip;varying vec3 w;uniform mat4 projector;void main(){bed=depth;w=position;clip=projector*vec4(w,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);}`,
  fragmentShader:`varying float bed;varying vec4 clip;varying vec3 w;uniform sampler2D reflection,waves;uniform float t,light,mirrorWeight;uniform vec3 sunDir,horizon,zenith;
  void main(){
   vec2 uv=w.xz*vec2(.049,.19);
   vec2 ripple=texture2D(waves,uv+vec2(.089*t,.031*t)).rg+texture2D(waves,uv*1.73-vec2(.054*t,.01*t)).gr-1.;
   ripple+=.13*vec2(sin(w.z*13.+w.x*2.+t*3.),sin(w.x*5.-w.z*7.+t*2.));
   vec3 eye=normalize(cameraPosition-w);
   vec3 N=normalize(vec3(ripple.x*.19,1.,ripple.y*.24));
   vec2 projected=clip.xy/max(.001,clip.w)*.5+.5+ripple*.032;
   vec2 border=min(projected,1.-projected);
   vec3 refl=mix(horizon,zenith,smoothstep(.04,.82,reflect(-eye,N).y));
   refl=mix(refl,texture2D(reflection,clamp(projected,.001,.999)).rgb,
    mirrorWeight*smoothstep(0.,.055,min(border.x,border.y)));
   float f=.14+.81*pow(1.-max(dot(eye,N),0.),3.);
   float spec=pow(max(dot(reflect(-eye,N),sunDir),0.),110.);
   vec3 pool=mix(vec3(.22,.31,.23),vec3(.009,.10,.126),smoothstep(.0,1.9,bed));
   vec3 c=mix(pool*(.3+light*.78),refl,f)+vec3(1.,.68,.30)*spec*light*3.;
   float foam=(1.-smoothstep(.0,.37,bed+sin(t*2.+w.x*4.)*.055))*smoothstep(-.06,.22,ripple.y);
   gl_FragColor=vec4(mix(c,vec3(.7,.82,.78)*light,foam*.7),smoothstep(-.03,.39,bed)*.33+.67);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,transparent:true
 }));
 water.receiveShadow=water.castShadow=false;
 // Expedition pickup, body and suspension are independent.
 // Clear coat and smoked glass sample the same changing sky and sun as the river.
 function enamel(roughness,metalness,opacity=1){
  const m=new T.MeshStandardMaterial({roughness,metalness,transparent:opacity<1,opacity,depthWrite:opacity===1});
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,uniforms);
   s.fragmentShader='uniform vec3 horizon,zenith,sunDir;uniform float light;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    vec3 env=mix(horizon,zenith,smoothstep(.02,.85,R.y))*smoothstep(-.05,.14,R.y);
    env+=vec3(1.,.72,.4)*light*pow(max(0.,dot(R,sunDir)),64.)*1.6;
    float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),4.);
    outgoingLight+=env*(.12+rim*.74)*(1.-roughnessFactor);
    #include <opaque_fragment>
   `);
  };
  return m;
 }
 const truck=group(),body=group(truck),paint=batch(body,cube,enamel(.29,.26)),trim=batch(body,cube,enamel(.68,.13)),orange=0xec611c,black=0x171c21,grey=0x52626b,cream=0xffda92;
 function B(c,...args){(c===orange?paint:trim)(c,...args)}
 const glass=batch(body,cube,enamel(.09,.32,.32));
 glass(0x456479,0,1.79,-.903,1.79,.69,.012,.31);
 glass(0x526576,0,1.81,.788,1.8,.59,.016);
 for(const side of [-1,1]){
  glass(0x456479,side*.928,1.775,-.009,.013,.66,1.53);
  B(black,side*.946,1.423,-.01,.087,.07,1.63);
  B(black,side*.985,.96,.04,.019,.66,.017);
  B(black,side*.987,.96,-.91,.019,.66,.017);
  B(black,side*.987,.96,.81,.019,.66,.017);
  B(grey,side*.986,.83,.03,.021,.061,1.61);
  B(black,side*.52,1.49,-1.62,.24,.055,.59);
  for(let i=0;i<5;i++)B(grey,side*.52,1.524,-1.8+i*.091,.22,.014,.021);
  B(black,side*.78,1.26,-2.116,.44,.33,.09);
  B(grey,side*.71,.541,-2.25,.17,.14,.12);
  B(black,side*.74,1.31,2.095,.43,.45,.06);
  B(cream,side*.83,1.28,2.156,.19,.038,.015);
  B(black,side*.71,2.36,.04,.073,.29,1.38);
  B(grey,side*.71,2.511,.04,.075,.022,1.38);
 }
 glass.end().castShadow=false;
 for(const side of [-1,1]){
  B(grey,side*.73,.56,1.37,.078,.52,.078,0,0,side*.32);
  B(grey,side*.73,.56,-1.37,.078,.52,.078,0,0,side*.32);
 }
 B(black,0,.55,0,1.84,.28,4.32);
 // Stamped side panels with open wheel wells, bevelled sills and tapered nose.
 const archMaterial=new T.MeshStandardMaterial({color:0x282e31,roughness:.72});
 const flank=new T.Shape();
 flank.moveTo(-2.06,1.05);flank.lineTo(-1.86,1.38);flank.lineTo(-.92,1.46);
 flank.lineTo(.79,1.45);flank.lineTo(.95,1.36);flank.lineTo(2.07,1.36);
 flank.lineTo(2.07,.69);
 for(const z of [1.38,-1.38]){
  flank.lineTo(z+.61,.69);
  flank.bezierCurveTo(z+.47,1.28,z-.47,1.28,z-.61,.69);
 }
 flank.lineTo(-2.06,.69);flank.closePath();
 const panel=new T.ExtrudeGeometry(flank,{depth:.15,bevelSegments:3,bevelSize:.034,bevelThickness:.03});
 panel.rotateY(-PI/2);
 const lacquer=new T.MeshStandardMaterial({color:orange,metalness:.38,roughness:.27});
 for(const sign of [-1,1]){
  const side=mesh(panel,lacquer,body);side.position.x=sign*.878+.075;
  for(const z of [-1.38,1.38]){
   const lip=mesh(new T.TorusGeometry(.581,.065,7,24,PI*.83),archMaterial,body);
   lip.rotation.set(0,PI/2,PI*.085);lip.position.set(sign*1.003,.535,z);
  }
  B(black,sign*.53,1.17,.003,.61,.18,.61);
  for(let i=0;i<5;i++)B(0x704838,sign*.47+(i-2)*.085,1.54,.168,.079,.51,.08,-.17);
  B(grey,sign*.911,1.416,-.42,.022,.024,.48);
  for(let i=0;i<4;i++)B(black,sign*.905,1.354,-.54+i*.056,.03,.067,.024);
  for(let i=0;i<6;i++)B(0x343e45,sign*(.09+i*.116),1.365,1.5,.04,.031,1.03);
  B(0xe9d5a5,sign*.992,1.244,.045,.009,.038,1.52);
 }

 B(black,0,.79,0,1.46,.44,4.1);
 B(orange,0,1.15,-1.54,1.56,.36,1.085);
 B(orange,0,1.12,1.46,1.56,.41,1.2);
 B(black,0,1.24,-.16,.245,.31,1.16);
 B(grey,0,1.426,-.35,.067,.21,.067,-.26);
 B(black,0,1.53,-.32,.109,.079,.098);
 for(let i=-3;i<=3;i++)B(grey,.43+i*.039,1.461,-.827,.013,.082,.026);
 const hood=new T.BoxGeometry(1.86,.159,1.16,8,1,6),hp=hood.attributes.position;
 for(let i=0;i<hp.count;i++){
  const x=hp.getX(i),z=hp.getZ(i);
  hp.setXYZ(i,x*(.97+.052*z),hp.getY(i)+.094*z-.073*x**4,z);
 }
 hood.computeVertexNormals();mesh(hood,lacquer,body).position.set(0,1.398,-1.505);
 for(const j of [-1,1])B(black,j*.395,1.486,-.999,.638,.019,.025,0,.086);
 B(black,0,1.18,-2.105,1.42,.45,.12);
 for(let i=-4;i<=4;i++)B(grey,.115*i,1.2,-2.18,.022,.34,.05);
 for(const sign of [-1,1]){
  B(black,sign*.71,.72,-2.28,.28,.126,.046);
  B(0xd05b21,sign*.71,.698,-2.31,.155,.066,.029);
  B(black,sign*.768,1.283,-2.208,.394,.016,.018);
  B(black,sign*.65,1.507,-1.62,.023,.022,.68,-.08);
 }
 B(grey,0,.92,-2.19,1.09,.041,.045);
 B(cream,0,1.202,-2.22,.138,.072,.036);
 B(black,0,2.085,-.01,1.82,.047,1.54);
 B(black,0,1.285,-.799,1.73,.16,.142);
 B(orange,0,2.15,-.022,2,.11,1.73);
 B(black,0,1.39,.86,1.95,.34,.14);
 B(black,0,1.33,1.5,1.87,.045,1.12);
 B(orange,0,1.48,2.02,1.94,.37,.12);
 B(black,0,1.33,2.1,1.55,.09,.045);
 B(cream,0,.92,2.1,.49,.16,.055);
 for(let i=-2;i<=2;i++)B(black,i*.067,.94,2.14,.029,.083,.01);
 B(black,0,1.36,-.977,1.9,.22,.256);
 // Rolled canvas and roof basket
 const roll=mesh(new T.CylinderGeometry(.151,.151,1.53,16),new T.MeshStandardMaterial({color:0x566149}),body);
 roll.rotation.z=PI/2;roll.position.set(0,2.39,.499);
 for(let i=-3;i<=3;i++)B(black,0,2.249,i*.207,1.82,.045,.041);
 for(let i=-1;i<=1;i++)B(0x414d45,.49*i,2.365,-.195,.456,.221,.713);
 for(let i=-3;i<=3;i++)B(black,i*.24,2.19,-.11,.06,.08,1.68);
 for(const side of [-1,1]){
  const x=side*.93;
  B(orange,x,1.76,-.91,.106,.8,.1,.31);
  for(const z of [.02,.79])B(orange,x,1.73,z,.12,.82,.13);
  B(orange,x,1.45,1.48,.11,.35,1.14);
  B(black,x,1.63,1.51,.13,.06,1.18);
  B(black,side*1.04,.68,.07,.21,.09,1.92);
  B(black,side*1.12,1.64,-.73,.35,.23,.16);
  B(0xa4b5b7,side*1.15,1.64,-.64,.24,.16,.025);
  B(black,x,2.28,-.14,.075,.14,1.86);
  B(0x513828,x*.65,2.37,0,.106,.31,1.42);
  B(black,side*.47,1.45,.32,.62,.84,.24,-.17);
  B(black,side*.47,1.91,.39,.36,.24,.18);
  B(black,0,.67,side*2.16,2.08,.25,.21);
  for(const z of [-.13,.65])B(black,side*.994,1.18,z,.06,.08,.21);
 }
 B(0xa42b19,.53,1.67,1.51,.36,.55,.63);
 B(black,.53,1.96,1.51,.22,.095,.24);
 B(0x997042,.01,1.55,1.26,.57,.42,.57);
 B(black,.01,1.55,1.26,.60,.1,.60);
 B(black,-.99,1.96,.87,.05,1.52,.05);
 B(black,0,1.54,2.09,.39,.09,.04);
 B(grey,0,.74,2.27,.91,.06,.12);
 B(black,0,1.40,-.954,1.81,.24,.22);
 B(grey,0,1.449,-.839,1.68,.016,.018);
 paint.end();trim.end();
 const wheelMat=new T.MeshStandardMaterial({color:0x15191b,roughness:.93}),rims=enamel(.34,.56);
 function tire(parent,spare){
  const root=group(parent);
  const tire=mesh(new T.CylinderGeometry(.455,.455,.35,24),wheelMat,root);
  tire.rotation.z=PI/2;
  const hub=mesh(new T.CylinderGeometry(.26,.26,.38,16),rims,root);
  hub.rotation.z=PI/2;
  const lugs=batch(root);
  for(let i=0;i<23;i++){
   const a=i*2*PI/23;
   for(const j of [-1,1])lugs(0x26292a,j*.092,.451*cos(a),.451*sin(a),.195,.059,.089,a,j*.26,0);
  }
  for(let j of [-1,1]){
   const ring=mesh(new T.TorusGeometry(.322,.021,5,28),wheelMat,root);
   ring.rotation.y=PI/2;ring.position.x=j*.17;
   lugs(black,.198*j,0,0,.05,.17,.17);
   for(let i=0;i<6;i++){
    const a=PI*i/3+.26;
    lugs(0xd0bea1,.212*j,.091*cos(a),.091*sin(a),.033,.025,.025,a);
    lugs(0x52565a,.194*j,.181*cos(a+.25),.181*sin(a+.25),.017,.148,.038,a+.25);
   }
   for(let i=0;i<6;i++)lugs(black,j*.193,.18*cos(i*PI/3),.18*sin(i*PI/3),.02,.085,.065,i*PI/3);
  }
  lugs.end();return root;
 }
 const spare=tire(body);spare.rotation.y=PI/2;spare.position.set(-.43,1.46,2.29);
 const wheels=[];for(let x of [-.94,.94])for(let z of [-1.38,1.38]){
  const axle=group(truck);axle.position.set(x,.48,z);wheels.push({axle,tire:tire(axle),x,z});
 }
 const axles=batch(body);
 for(const z of [-1.38,1.38])axles(black,0,.46,z,1.9,.13,.14);
 axles.end();
 const steering=mesh(new T.TorusGeometry(.20,.025,6,24),wheelMat,body);steering.position.set(-.46,1.516,-.727);steering.rotation.x=-.32;
 const spokes=batch(steering);
 spokes(black,0,0,0,.39,.037,.038);spokes(grey,0,-.093,0,.04,.18,.022);
 spokes(black,0,0,.02,.128,.088,.034);spokes.end();
 const gauge=document.createElement('canvas');gauge.width=512;gauge.height=160;
 const ctx=gauge.getContext('2d'),dial=new T.CanvasTexture(gauge);dial.colorSpace=T.SRGBColorSpace;
 const dash=mesh(new T.PlaneGeometry(.45,.141),new T.MeshBasicMaterial({map:dial}),body);
 dash.position.set(.026,1.468,-.824);dash.rotation.x=-.35;dash.castShadow=false;
 let lastDial='';
 function instruments(){
  const speed=Math.round(abs(game.speed)*3.6),gear=game.s.low?'4L':'4H',id=speed+gear;
  if(id===lastDial)return;
  lastDial=id;ctx.fillStyle='#111b20';ctx.fillRect(0,0,512,160);
  ctx.fillStyle='#ffcb73';ctx.font='bold 92px monospace';ctx.fillText(String(speed).padStart(2,'0'),24,102);
  ctx.font='bold 39px monospace';ctx.fillText('km/h',160,99);ctx.fillText(gear,407,99);
  for(let i=0;i<30;i++){ctx.fillStyle=i<=speed*.42?'#ffc86a':'#4b565a';ctx.fillRect(24+16*i,125,11,14)}
  dial.needsUpdate=true;
 }
 const lamps=new T.MeshBasicMaterial({color:0xfff2cf}),red=new T.MeshBasicMaterial({color:0xff3922});
 for(const side of [-1,1]){
  mesh(new T.BoxGeometry(.33,.216,.047),rims,body).position.set(side*.79,1.27,-2.167);
  for(const dx of [-.066,.066]){
   const lens=mesh(new T.SphereGeometry(.061,12,8),lamps,body);
   lens.position.set(side*.79+dx,1.278,-2.194);lens.scale.z=.44;
  }
  mesh(new T.BoxGeometry(.296,.023,.02),lamps,body).position.set(side*.79,1.187,-2.197);
  mesh(new T.BoxGeometry(.205,.35,.055),red,body).position.set(side*.84,1.29,2.116);
 }
 const beam=new T.SpotLight(0xffe3aa,690,40,.56,.56,1.6);beam.position.set(0,1.39,-2.3);beam.target.position.set(0,.1,-14);body.add(beam,beam.target);
 const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=96;
 const sc=shadeCanvas.getContext('2d'),gradient=sc.createRadialGradient(48,48,0,48,48,48);
 gradient.addColorStop(0,'#000d');gradient.addColorStop(.57,'#0009');gradient.addColorStop(1,'#0000');
 sc.fillStyle=gradient;sc.fillRect(0,0,96,96);
 const shade=mesh(new T.PlaneGeometry(3.8,6.3,12,18),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),truck);
 shade.geometry.rotateX(-PI/2);shade.castShadow=false;
 const rubberContact=new T.MeshBasicMaterial({color:0x100b06,alphaMap:softMask(),transparent:true,
  depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 for(const wheel of wheels){
  wheel.contact=mesh(new T.PlaneGeometry(1.05,1.48,4,6).rotateX(-PI/2),rubberContact,truck);
  wheel.contact.position.set(wheel.x,0,wheel.z);wheel.contact.castShadow=false;
 }
 // Bridge, timber yard, survey stations and successive camp buildings.
 const builds=Array.from({length:11},()=>group());
 function lumber(root){
  const planks=batch(root,cube,timber),fixtures=batch(root);
  function put(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   if([grey,black,orange,cream,0x434e51].includes(c))fixtures(c,x,y,z,w,h,d,rx,ry,rz);
   else if(h>max(w,d))planks(c,x,y,z,h,w,d,rx,ry,rz+PI/2);
   else if(d>w)planks(c,x,y,z,d,h,w,rx,ry+PI/2,rz);
   else planks(c,x,y,z,w,h,d,rx,ry,rz);
  }
  put.end=()=>{planks.end();fixtures.end()};return put;
 }
 const stock=lumber(builds[0]),bridge=lumber(builds[4]);
 const wood=0x956034,log=0x60432b;
 for(let x of [-3.22,3.22]){
  stock(wood,x,1.81,0,.29,.47,34);
  bridge(wood,x,2.82,0,.16,.18,34);
  for(let z=-16;z<=16;z+=3.2)bridge(log,x,1.43,z,.28,3.53,.28);
 }
 for(let i=-31;i<=31;i++){
  const z=i*.536,h=mix(2.12,V.height(0,z),smooth(13,17,abs(z)));
  (abs(z)>12?stock:bridge)(i%3?0xa37a4f:0xb58a5b,0,h-.09,z,6.55,.19,.509);
 }
 for(let i of [0,2,3,4,6,8]){
  const {x,z}=V.sites[i],y=V.height(x,z);
  if(i===4||i===8){
   for(let a of [-1,1]){
    stock(grey,x+a*.51,y+4,z,.13,8,.13);
    for(let j=1;j<8;j++)stock(grey,x,y+j,z,.09,1.52,.08,0,0,a*.76);
   }
   stock(orange,x,y+8.4,z,.94,1.23,.43);
   stock(cream,x,y+6.4,z,2.62,.11,.1);
   const signal=mesh(new T.SphereGeometry(.31),new T.MeshBasicMaterial({color:0x56ffb4}),builds[i+1]);signal.position.set(x,y+9.3,z);
  }else{
   for(let j=0;j<4;j++)stock(i===2?grey:wood,x,y+.19+j*.35,z,2.51,.32,1.35);
   for(let dx of [-.74,.74])stock(black,x+dx,y+.73,z,.088,1.48,1.42);
  }
 }
 for(let [x,z,stage] of [[9,55,2],[-9,57,8],[-72,52,0]]){
  const b=lumber(builds[stage]),y=V.height(x,z);
  for(let a of [-1,1]){
   b(log,x+2.45*a,y+1,z,.24,4,.22);
   b(0x434e51,x+1.5*a,y+3.62,z,3.52,.21,5.25,0,0,-a*.45);
   b(log,x+2.49*a,y+1,z,.16,3.74,4.22);
   b(cream,x+2.59*a,y+1.84,z,.05,.89,1.35);
   b(wood,x+a*1.85,y+1,z-2.11,1.18,3.9,.19);
   if(a===1)for(let i=0;i<13;i++)b(i%2?wood:0x88532a,x,y-.75+i*.31,z+2.12,5.06,.3,.18);
  }
  b(0x6e482a,x,y-.41,z,5,1,4.12);
  if(stage===8)b(orange,x,y+1.4,z-2.13,2.2,2.91,.16);
  b.end();
 }
 for(let x of [6,-5]){
  const z=x===6?54:16,y=V.height(x,z);
  stock(wood,x,y+1,z,.16,2.7,.16);stock(orange,x,y+2.1,z,1.36,.39,.18);
 }
 stock(log,6,6.4,57,.13,5,.13);stock(orange,6.55,8.52,57,1,.63,.06);
 stock.end();bridge.end();
 const radio=batch(builds[6]);radio(black,8,10,55,.13,7,.13);radio(cream,8,13,55,3,.14,.11);radio.end();
 const reward=batch(builds[10]);reward(orange,8,12,55,.86,1,.5);reward.end();
 // Local wind drift and ballistic splash, recycled vertices.
 const count=240,positions=new Float32Array(count*3),life=new Float32Array(count);
 const particles=new T.BufferGeometry(),points=new T.BufferAttribute(positions,3);
 particles.setAttribute('position',points);
 const puff=new T.Points(particles,new T.PointsMaterial({transparent:true,depthWrite:false,
  alphaMap:softMask(),size:.46,opacity:.29,color:0xdbb589}));
 function softMask(){
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32);
  g.addColorStop(0,'white');g.addColorStop(1,'black');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return new T.CanvasTexture(c);
 }
 scene.add(puff);puff.frustumCulled=false;
 let cursor=0;
 function spray(dt,c,h,wet){
  const limit=[36,108,count][mode],splash=wet>.41||(!V.deck(c.x,c.z)&&V.bank(c.x,c.z)<3);
  puff.material.color.set(splash?0xd4e7ef:0xd9b088);puff.material.size=splash?.124:.52;
  particles.setDrawRange(0,limit);
  for(let i=0;i<limit;i++){
   life[i]-=dt;
   if(life[i]<=0){positions[i*3+1]=-999;continue}
   positions[i*3]+=dt*(.24+sin(i)*.78);
   positions[i*3+1]+=dt*(splash?10*life[i]-3:.49);
   positions[i*3+2]+=dt*cos(i);
  }
  if(!game.s.walker&&abs(game.speed)>1.3){
   const emit=abs(game.speed)*dt*(mode+1)*2.8;
   for(let j=0;j<Math.floor(emit+random());j++){
    const i=cursor++%limit,x=i%2?.96:-.96,z=game.speed>0?1.87:-1.87;
    life[i]=splash?.61:.58+.64*random();
    points.setXYZ(i,c.x+x*cos(c.yaw)-z*sin(c.yaw),h+.16+random()*.2,c.z+x*sin(c.yaw)+z*cos(c.yaw));
   }
  }
  points.needsUpdate=true;
 }
 const rainG=new T.BufferGeometry(),drops=[];
 for(let i=0;i<740;i++){
  const x=random()*49-24,z=random()*49-24,y=random()*30;drops.push(x,y,z,x+.07,y+.58,z);
 }
 rainG.setAttribute('position',new T.Float32BufferAttribute(drops,3));
 const rain=new T.LineSegments(rainG,new T.LineBasicMaterial({color:0xe7f5ff,transparent:true}));scene.add(rain);
 // Capture the actual procedural sky in linear HDR, then prefilter for PBR.
 const dome=new T.Scene(),shell=new T.Mesh(sky.geometry,sky.material);
 shell.scale.setScalar(.08);dome.add(shell);
 const hdr=renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float');
 const generator=hdr?new T.PMREMGenerator(renderer):null;
 let env,envTime=-100,envRain=-1;
 function lighting(clock,wet){
  if(!mode||!generator){scene.environment=null;return}
  if(abs(clock-envTime)>.8||abs(wet-envRain)>.43){
   const old=env;
   env=generator.fromScene(dome,0,.1,120);
   old?.dispose();envTime=clock;envRain=wet;
  }
  scene.environment=env.texture;
 }
 const post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const film=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType});
 const sunUV=new T.Vector3(),blur={value:0},shafts={value:0};
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{pixel:{value:new T.Vector2()},source:{value:film.texture},sunUV:{value:sunUV},blur,shafts},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 v;uniform sampler2D source;uniform vec2 pixel;uniform vec3 sunUV;uniform float blur,shafts;
  void main(){
   vec2 r=v-.5;
   vec3 c=texture2D(source,v).rgb;
   if(pixel.x>0.){
    vec2 h=vec2(pixel.x,0.),k=vec2(0.,pixel.y);
    vec3 ew=texture2D(source,v-h).rgb+texture2D(source,v+h).rgb;
    vec3 ns=texture2D(source,v-k).rgb+texture2D(source,v+k).rgb;
    vec3 diff=abs(c-.25*(ew+ns));
    c=mix(c,.25*(ew+ns),.33*smoothstep(.04,.31,length(diff)));
   }
   if(blur>0.){
    vec2 dv=r*blur*smoothstep(.22,.62,length(r));
    c=(c*2.+texture2D(source,v-dv).rgb+texture2D(source,v+dv).rgb+
       texture2D(source,v-dv*.48).rgb+texture2D(source,v+dv*.48).rgb)/6.;
   }
   // Screen-space scattering from bright openings along the solar direction.
   if(shafts>0.){
    vec2 d=sunUV.xy-v;
    float sum=0.;
    for(int i=1;i<=12;i++){
     vec3 tap=texture2D(source,v+d*float(i)*.047).rgb;
     sum+=smoothstep(.65,1.8,dot(tap,vec3(.27,.64,.09)));
    }
    c+=vec3(1.,.75,.43)*shafts*sum*.022*exp(-3.7*length(d));
   }
   float mid=dot(c,vec3(.2126,.7152,.0722));
   c=mix(vec3(mid),c,.94)*mix(vec3(.94,1.,1.06),vec3(1.035,1.,.95),smoothstep(.04,.77,mid));
   gl_FragColor=vec4(c*(1.-.26*dot(r,r)),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }));
 post.add(quad);
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
 let scale=1,avg=.025,samples=0;
 function settings(){
  quality.textContent='Rendu · '+['Léger','Équilibré','Élevé'][mode];
  const size=[512,1024,2048][mode];
  if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
  sun.shadow.mapSize.setScalar(size);
  const width=[1,288,640][mode];rt.setSize(width,Math.ceil(width*.6));
  mirrorWeight.value=0;viewKey='';scale=1;samples=0;
  rainG.setDrawRange(0,[320,820,1480][mode]);
  resize();
 }
 quality.onclick=()=>{
  mode=(mode+1)%3;settings();
  try{localStorage.setItem('valbrume-quality',mode)}catch{}
 };
 let frame=0,viewKey='',look=vec(),time=0;
 function resize(){
  const w=innerWidth,h=innerHeight;
  renderer.setPixelRatio(scale*min(devicePixelRatio,[1,1.25,1.65][mode],Math.sqrt([490000,930000,1780000][mode]/(w*h))));
  renderer.setSize(w,h,false);if(mode)film.setSize(canvas.width,canvas.height);
  quad.material.uniforms.pixel.value.set(mode===2?1/canvas.width:0,1/canvas.height);camera.aspect=w/h;camera.updateProjectionMatrix();
 }

 settings();
 window.addEventListener('resize',resize);
 function draw(dt,inside,yaw,pitch){
  avg=mix(avg,dt,.065);
  if(++samples>=100){
   const next=clamp(scale+(avg>.041?-.1:avg<.021?.05:0),.66,1);
   if(next!==scale){scale=next;resize()}
   samples=0;
  }
  time+=dt;uniforms.t.value=time;const s=game.s,p=game.pos(),c=s.car;
  const wet=game.weather(),a=(s.clock-6)/12*PI,e=sin(a),day=smooth(-.36,.25,e);
  const light=clamp(day*(1-wet*.68),.04,1);
  const dir=uniforms.sunDir.value.set(-.49, max(.095,e*.8+.31),cos(a)).normalize();
  uniforms.light.value=light;
  const warm=smooth(-.2,.1,e)*(1-smooth(.05,.52,e));
  uniforms.horizon.value.copy(color(0x314561)).lerp(color(0xe4effc),day).lerp(color(0xffb374),warm).lerp(color(0x778796),wet*.87);
  uniforms.zenith.value.copy(color(0x0c1531)).lerp(color(0x467fc1),day).lerp(color(0x344657),wet);
  scene.fog.color.copy(uniforms.horizon.value);scene.fog.density=.00308+wet*.0044;
  lighting(s.clock,wet);wetness.value=wet;
  sun.color.copy(color(0xfffcdf)).lerp(color(0xffac64),warm);
  sun.intensity=light*3.48;ambient.intensity=.57+day*1.41;
  timber.roughness=.91-wet*.5;cliffMat.roughness=.96-wet*.6;
  ambient.groundColor.set(0xa28978);
  sun.target.position.set(p.x,game.level(p.x,p.z),p.z);
  sun.position.copy(sun.target.position).addScaledVector(dir,112);
  rain.visible=wet>.02;rain.material.opacity=.45*wet;rain.position.set(p.x,sun.target.position.y-9-(time*16)%7,p.z);
  builds.forEach((g,i)=>g.visible=s.stage>=i);
  const h=game.level(c.x,c.z);truck.position.set(c.x,h,c.z);truck.rotation.y=-c.yaw;
  spray(dt,c,h,wet);
  const shadow=shade.geometry.attributes.position;
  if(shade.userData.x!==c.x||shade.userData.z!==c.z||shade.userData.yaw!==c.yaw||shade.userData.stage!==s.stage){
   Object.assign(shade.userData,{x:c.x,z:c.z,yaw:c.yaw,stage:s.stage});
   for(let i=0;i<shadow.count;i++){
    const x=shadow.getX(i),z=shadow.getZ(i);
    shadow.setY(i,.035+game.level(c.x+x*cos(c.yaw)-z*sin(c.yaw),c.z+x*sin(c.yaw)+z*cos(c.yaw))-h);
   }
   shadow.needsUpdate=true;
   for(const {contact} of wheels){
    const patch=contact.geometry.attributes.position;
    for(let i=0;i<patch.count;i++){
     const x=contact.position.x+patch.getX(i),z=contact.position.z+patch.getZ(i);
     patch.setY(i,.018+game.level(c.x+x*cos(c.yaw)-z*sin(c.yaw),c.z+x*sin(c.yaw)+z*cos(c.yaw))-h);
    }
    patch.needsUpdate=true;
   }
  }
  const heights=wheels.map(({x,z,axle,tire})=>{
   const y=game.level(c.x+x*cos(c.yaw)-z*sin(c.yaw),c.z+x*sin(c.yaw)+z*cos(c.yaw))-h;
   axle.position.y=y+.483;axle.rotation.y=z<0?-game.steer*.48:0;tire.rotation.x=-game.roll;return y;
  });
  const [fl,bl,fr,br]=heights,k=1-Math.exp(-dt*13);
  body.position.y=mix(body.position.y,(fl+bl+fr+br)/4,k);
  body.rotation.x=mix(body.rotation.x,Math.atan((fl+fr-bl-br)/5.52),k);
  body.rotation.z=mix(body.rotation.z,Math.atan((fr+br-fl-bl)/3.76)-game.steer*min(.055,abs(game.speed)*.006),k);
  steering.rotation.z=-game.steer;beam.intensity=s.lights||e<.12?184:0;
  lamps.color.set(beam.intensity?0xfff2cf:0x8e999b);
  if(inside)instruments();
  const foot=!!s.walker,fp=foot||inside;
  const theta=p.yaw+yaw,forward=vec(sin(theta),0,-cos(theta));
  const eye=vec(p.x,game.level(p.x,p.z),p.z);
  const key=foot?'walk':fp?'cab':'out';
  const snap=key!==viewKey||eye.distanceTo(camera.position)>24;
  if(fp){
   if(foot){camera.position.copy(eye);camera.position.y+=1.68+sin(time*11)*min(.041,abs(game.speed)*.009)}
   else camera.position.copy(body.localToWorld(vec(-.46,1.832,-.102)));
   camera.rotation.set((foot?-.085:body.rotation.x-.114)+pitch,-theta,foot?0:body.rotation.z*.61,'YXZ');
  }else{
   const desired=eye.clone().addScaledVector(forward,-7.5);
   desired.y=max(eye.y+3.15+pitch*6,game.level(desired.x,desired.z)+1.55);
   camera.position.lerp(desired,snap?1:1-Math.exp(-dt*7.4));
   const target=eye.addScaledVector(forward,4.1);target.y+=1.65;
   look.lerp(target,snap?1:1-Math.exp(-dt*12));camera.lookAt(look);
  }
  viewKey=key;camera.fov=fp?80:camera.aspect<1?72:62+min(9,abs(game.speed)*.5);camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
  if(mode&&(snap||frame++%(mode===2?2:5)===0)&&abs(p.z)<100){
   mirrorWeight.value=1;
   const aim=camera.getWorldDirection(vec());aim.y*=-1;
   mirror.position.copy(camera.position);mirror.position.y*=-1;
   mirror.aspect=camera.aspect;mirror.fov=camera.fov;mirror.updateProjectionMatrix();
   mirror.lookAt(aim.add(mirror.position));mirror.updateMatrixWorld();
   water.material.uniforms.projector.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
   water.visible=puff.visible=false;sky.position.copy(mirror.position);rain.visible=false;
   renderer.shadowMap.autoUpdate=false;
   renderer.clippingPlanes=shoreline;
   renderer.setRenderTarget(rt);renderer.render(scene,mirror);renderer.setRenderTarget(null);
   renderer.clippingPlanes=[];rain.visible=wet>.02;
   renderer.shadowMap.autoUpdate=true;water.visible=puff.visible=true;sky.position.copy(camera.position);
  }
  if(mode){
   camera.updateMatrixWorld();
   sunUV.copy(camera.position).addScaledVector(dir,300).project(camera).multiplyScalar(.5).addScalar(.5);
   shafts.value=mode===2&&sunUV.z<1?light*(1-smooth(.39,.5,max(abs(sunUV.x-.5),abs(sunUV.y-.5)))):0;
   blur.value=fp||snap||reduce.matches?0:.012*smooth(4,18,abs(game.speed));
   renderer.setRenderTarget(film);renderer.render(scene,camera);renderer.setRenderTarget(null);
   renderer.render(post,screen);
  }else renderer.render(scene,camera);
  const goal=game.goal();if(!goal)return null;
  const q=vec(goal.x,V.height(goal.x,goal.z)+2.6,goal.z).project(camera);
  return q.z<1&&q.z>0&&abs(q.x)<.94&&abs(q.y)<.85?q:null;
 }
 return draw;
}
