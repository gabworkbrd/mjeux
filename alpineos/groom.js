// Spatial index for the terrain material. Each 64 m cell lists the segments
// that can groom it. The fragment uses the actual world position on the DEM.
function pisteFinish(T,A,material){
 const side=512,cell=64,table=new Float32Array(side*side*4);
 function data(buffer,width,height){
  const t=new T.DataTexture(buffer,width,height,T.RGBAFormat,T.FloatType);
  t.needsUpdate=true;
  return t;
 }
 const grid=data(table,side,side),lines={value:null},scale={value:0};
 let previous="";
 function rebuild(items){
  const runs=items.filter(i=>i.kind==="piste");
  const key=JSON.stringify(runs);
  if(previous===key)return;
  previous=key;
  const cells=new Map();
  for(const r of runs)for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i],n=Math.ceil(A.dist(a,b)/28);
   if(!n)continue;
   const seen=new Set();
   for(let j=0;j<=n;j++){
    const x=Math.floor(A.lerp(a.x,b.x,j/n)/cell)+side/2;
    const z=Math.floor(A.lerp(a.z,b.z,j/n)/cell)+side/2;
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
     const k=x+dx+(z+dz)*side;
     if(seen.has(k))continue;
     seen.add(k);
     if(!cells.has(k))cells.set(k,[]);
     cells.get(k).push(a.x,a.z,b.x,b.z);
    }
   }
  }
  table.fill(0);
  let size=0;
  for(const list of cells.values())size+=list.length;
  const rows=Math.max(1,Math.ceil(size/(1024*4))),buffer=new Float32Array(rows*4096);
  let offset=0;
  for(const [k,list] of cells){
   table[4*k]=offset/4;table[4*k+1]=list.length/4;
   buffer.set(list,offset);offset+=list.length;
  }
  grid.needsUpdate=true;
  lines.value?.dispose();lines.value=data(buffer,1024,rows);
 }
 const base=material.onBeforeCompile;
 material.onBeforeCompile=shader=>{
  base(shader);
  Object.assign(shader.uniforms,{pisteGrid:{value:grid},segments:lines,planScale:scale});

  shader.fragmentShader=`
   uniform highp sampler2D pisteGrid;
   uniform highp sampler2D segments;
   uniform float planScale;
   float trailDistance(vec2 p){
    ivec2 bucket=ivec2(floor(p/64.))+ivec2(256);
    vec2 span=texelFetch(pisteGrid,bucket,0).rg;
    float best=1.e6;
    for(int i=0;i<int(span.y);++i){
     int k=int(span.x)+i;
     vec4 ends=texelFetch(segments,ivec2(k%1024,k/1024),0);
     vec2 d=ends.zw-ends.xy,v=p-ends.xy;
     vec2 delta=v-d*clamp(dot(v,d)/max(.001,dot(d,d)),0.,1.);
     best=min(best,dot(delta,delta));
    }
    return sqrt(best);
   }
  `+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`
   #include <color_fragment>
   float lateral=trailDistance(vTerrainWorld.xz);
   float footprint=max(.0001,fwidth(lateral));
  `).replace("#include <roughnessmap_fragment>",`
   float widthM=15.+(drift-.5)*1.5+(coarse-.5)*.65;
   float groom=1.-smoothstep(widthM-1.1,widthM+.7,lateral);
   float comb=sin(57.11987*lateral)*(1.-smoothstep(.022,.08,footprint));
   float pass=cos(1.57*lateral);
   float seam=pow(max(0.,pass),24.)*(1.-smoothstep(.25,1.6,footprint));
   float shoulder=smoothstep(12.7,14.,lateral)*(1.-smoothstep(14.,15.6,lateral));
   float lightness=.90+.14*comb-.14*seam+.035*pass*(1.-smoothstep(.5,2.,footprint))+.09*shoulder+.035*micro;
   vec3 packedSnow=vec3(.78,.93,1.)*lightness;
   diffuseColor.rgb=mix(diffuseColor.rgb,packedSnow,groom);
   // Thin navigation line only at district scale, still part of the terrain.
   float ink=planScale*(1.-smoothstep(2.,min(33.,6.+1.7*footprint),lateral));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.01,.32,.51),ink);
   #include <roughnessmap_fragment>
  `).replace("#include <normal_fragment_maps>",`
   #include <normal_fragment_maps>
   vec3 crossSlope=dFdx(vViewPosition)*dFdx(lateral)+dFdy(vViewPosition)*dFdy(lateral);
   normal=normalize(normal+groom*(.22*comb*crossSlope/max(length(crossSlope),.0001)-.76*(normal-nonPerturbedNormal)));
   roughnessFactor=mix(roughnessFactor,.48,groom);
  `);
 };
 return {rebuild,scale};
}
