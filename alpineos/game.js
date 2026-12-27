(function(){
"use strict";
const A=Alpine,$=id=>document.getElementById(id),fmt=new Intl.NumberFormat("fr-FR"),money=n=>fmt.format(Math.round(n))+" €",storageKey="alpine-os-3v-v1";let s;
try{s=A.restore(JSON.parse(localStorage.getItem(storageKey)))}catch{s=A.fresh()}
let mode="manage", tool=null, points=[], pl=null, view, mapDirty=true, auto=false, autoId, toastId, tickLast=0, hudLast=0, time=0, mapTime=0;
const keys=new Set(), pointerKeys=new Map(), down=k=>keys.has(k)||[...pointerKeys.values()].includes(k);
const colors={Verte:"#1cca86",Bleue:"#369bff",Rouge:"#ff6b73",Noire:"#242735"};
const labels={village:"⌂ Village",hotel:"▤ Hôtel",chalet:"⌂ Chalets",restaurant:"♨ Restaurant",shop:"▣ Commerce",parking:"P Parking",lift:"↗ Remontée",piste:"❄ Piste"};
function save(){try{localStorage.setItem(storageKey,JSON.stringify(s))}catch{}}
function notice(msg){$("notice").textContent=msg;$("notice").classList.add("show");clearTimeout(toastId);toastId=setTimeout(()=>$("notice").classList.remove("show"),3700)}
function el(tag,txt,cls){let e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
function update(){liftMenu();const k=A.stats(s);
$("pulse").textContent=s.visitors+" visiteurs   ·   "+k.km.toFixed(1)+" km   ·   "+k.beds+" lits";
$("goal").textContent=!k.villages?"1 / 3   Fonde ton village sur une pente douce":!k.lifts?"2 / 3   Place un télésiège près du village":!k.connected?"3 / 3   Relie les gares par une descente":"Domaine relié · "+k.connected+" liaison(s) · Développe les services";
$("money").textContent=money(s.cash);$("profit").textContent="Jour "+s.day+" · "+(s.day===1?"Fondation":(s.profit>=0?"+":"")+money(s.profit)+" / jour");$("profit").style.color=s.profit<0?"#f7b19e":"";$("visitors").textContent=fmt.format(s.visitors);$("km").textContent=k.km.toFixed(1)+" km";$("snow").textContent=s.snow+" %";$("beds").textContent=fmt.format(k.beds);$("itemCount").textContent=s.items.length;$("priceValue").textContent=s.price+" €";$("stationName").value=s.name;
const old=$("runSelect").value;$("runSelect").replaceChildren();const runs=s.items.filter(i=>i.kind==="piste");if(!runs.length){let o=el("option","Aucune piste construite");o.value="";$("runSelect").append(o)}else for(const i of runs){let o=el("option",i.name+" · "+i.level);o.value=i.id;$("runSelect").append(o)}if(runs.some(i=>i.id===old))$("runSelect").value=old;$("startSki").disabled=!runs.length;
$("inventory").replaceChildren();for(const i of s.items){const r=el("div",undefined,"inventoryrow"),t=el("span",i.name+(i.kind==="piste"?" · "+i.level:"")),zoom=el("button","Voir"),remove=el("button","×");zoom.title="Recentrer";zoom.onclick=()=>view.recenter(i.points[0],i.kind==="lift"?85:i.kind==="piste"?380:105);remove.title="Démolir (rembourse 35 %)";remove.onclick=()=>{if(confirm("Démolir "+i.name+" ? Récupération de 35 % du prix.")){A.remove(s,i.id);changed();}};r.append(t,zoom,remove);$("inventory").append(r)}
$("discoverText").textContent=s.discovered.length+" / "+A.places.length+" lieux découverts";$("discovered").replaceChildren(...s.discovered.map(x=>el("div","✓ "+x,"hint good")));mapDirty=true;view?.sync(s,mode);save()}
function tab(build){
 $("worksPane").hidden=!build;$("booksPane").hidden=build;
 $("works").classList.toggle("selected",build);$("books").classList.toggle("selected",!build);
 document.querySelector(".left").scrollTop=0;
}
$("works").onclick=()=>tab(true);$("books").onclick=()=>tab(false);
$("undo").onclick=()=>{points.pop();updateDraft()};
function changed(){update();updateDraft()}
function setTool(type){tool=type;points=[];$("itemName").value=type?A.kinds[type].name:"";for(const b of document.querySelectorAll(".build"))b.classList.toggle("selected",b.dataset.kind===tool);updateDraft();if(type)document.querySelector(".left").scrollTop=0;if(type&&mode!=="manage")setMode("manage")}
function updateDraft(){
$("itemName").hidden=!tool;$("finish").parentElement.hidden=!tool;
$("undo").hidden=points.length<1||!["lift","piste"].includes(tool);
$("goal").hidden=!!tool;view?.draft(points);mapDirty=true;const info=$("buildInfo"),btn=$("finish");info.className="hint";btn.disabled=true;btn.textContent="Construire";
if(!tool){info.textContent="Choisis un outil puis touche le terrain ou le plan."; $("toolStatus").textContent=mode==="manage"?"MODE GESTION · Clique sur le terrain pour construire.":mode==="explore"?"1976 · Montagne sans infrastructure.":"SKI · Choisis une piste.";return}
if(!points.length){info.textContent=tool==="lift"?"Clique la gare aval puis la gare amont.":tool==="piste"?"Clique le départ en altitude, puis trace des points jusqu’en bas.":"Clique un emplacement sur le terrain ou la mini-carte.";$("toolStatus").textContent=A.kinds[tool].name+" · Choisis un emplacement.";return}
const angle=points.length>1?A.lineData(points).maxSlope:A.slope(points[0]);
const grade=" · "+(points.length>1?"max. ":"")+Math.round(angle)+"°";
let q=A.quote(s,tool,points);if(q.error){info.textContent=q.error+grade;info.classList.add("bad");}else{info.textContent=money(q.cost)+grade+(q.len?" · "+Math.round(q.len)+" m · "+(tool==="piste"?q.level+" · D− "+Math.round(q.drop)+" m":"D+ "+Math.round(-q.drop)+" m"):"")+" · altitude "+Math.round(A.alt(points[0].x,points[0].z))+" m";if(s.cash<q.cost){info.textContent+=" · Budget insuffisant";info.classList.add("bad")}else{info.classList.add("good");btn.disabled=false;btn.textContent="Construire · "+money(q.cost)}}$("toolStatus").textContent=A.kinds[tool].name+" · "+points.length+" point"+(points.length>1?"s":"");}
function selectPoint(p){if(!p||!A.within(p))return;$("cursorInfo").textContent=Math.round(A.alt(p.x,p.z))+" m · Pente "+Math.round(A.slope(p))+"°";if(mode!=="manage"||!tool){view.recenter(p,2200);return}if(tool==="piste"){if(points.length>=80){notice("Trace limité à 80 points.");return}if(points.length&&A.dist(points.at(-1),p)<40){notice("Espace tes points d’au moins 40 m.");return}points.push(p)}
else if(tool==="lift"){if(points.length>=2)points=[];points.push(p)}else points=[p];
updateDraft();}
for(const [kind,k] of Object.entries(A.kinds)){const b=el("button",undefined,"build");b.dataset.kind=kind;b.append(el("b",labels[kind]),el("small",(kind==="piste"||kind==="lift"?"Dès ":"")+money(k.cost)));b.onclick=()=>setTool(kind);$("buildgrid").append(b)}
$("finish").onclick=()=>{if(!tool)return;const r=A.build(s,tool,points,$("itemName").value);if(r.error){notice(r.error);return}notice("Construction terminée · "+money(r.cost));let p=points[0];setTool(null);changed();view.recenter(p,r.len?Math.min(r.len*1.4,5500):125);};
$("cancel").onclick=()=>setTool(null);$("nextDay").onclick=()=>{const r=A.nextDay(s);notice(r.visitors?fmt.format(r.visitors)+" visiteurs · "+(r.profit>=0?"+":"")+money(r.profit):"Aucun visiteur : relie un village à une remontée et une piste descendante.");changed()};
$("auto").onclick=()=>{auto=!auto;$("auto").textContent=auto?"Ⅱ Pause":"▶ Auto";clearInterval(autoId);if(auto)autoId=setInterval(()=>$("nextDay").click(),2300)};
$("price").value=s.price;$("price").oninput=e=>{s.price=Number(e.target.value);$("priceValue").textContent=s.price+" €";save()};$("stationName").onchange=e=>{s.name=e.target.value.trim()||"Ma station";save()};
for(const p of A.places){for(const id of ["focusPlace","spawnPlace"]){if(id==="spawnPlace"&&!A.places.slice(-3).includes(p))continue;let o=el("option",p.name);o.value=p.name;$(id).append(o)}}$("focusPlace").value="Méribel";$("spawnPlace").value="Cime Caron";
$("focusPlace").onchange=()=>{let p=A.places.find(p=>p.name===$("focusPlace").value);view.recenter(p)};
$("viewHome").onclick=()=>view.overview();$("zoomOut").onclick=()=>view.zoom(1.3);$("zoomIn").onclick=()=>view.zoom(.74);$("camera").onclick=()=>notice(view.camera());
$("help").onclick=()=>$("helpDialog").showModal();$("closeHelp").onclick=()=>$("helpDialog").close();
let finishPoint=null;
function options(select,items,empty,origin){
 const old=select.value;
 select.replaceChildren();
 if(!items.length)select.add(new Option(empty,""));
 items.forEach((item,i)=>{
  const distance=origin?" · "+Math.round(A.dist(origin,item.points[0]))+" m":"";
  select.add(new Option((i+1)+" · "+item.name+(item.level&&item.kind==="piste"?" · "+item.level:"")+distance,item.id));
 });
 if(items.some(i=>i.id===old))select.value=old;
 select.disabled=!items.length;
}
function liftMenu(){
 const lifts=stationLinks(A,s.items,finishPoint,false);
 options($("liftSelect"),lifts,finishPoint?"Aucune gare proche":"Aucune remontée",finishPoint);
 $("boardLift").disabled=!lifts.length;
 $("allLifts").hidden=!finishPoint;
 $("liftSelect").onchange=()=>{
  const item=lifts.find(i=>i.id===$("liftSelect").value);
  const count=item?stationLinks(A,s.items,item.points.at(-1),true).length:0;
  $("liftHint").textContent=!item?(finishPoint?"Aucune gare à moins de 450 m de l’arrivée.":"Construis une remontée en gestion."):(finishPoint?"Depuis l’arrivée · ":"")+(count?count+" départ(s) à la gare haute":"Montée panoramique · aucune piste à moins de 350 m en haut");
 };
 $("liftSelect").onchange();
}
$("allLifts").onclick=()=>{finishPoint=null;liftMenu()};
function resetTrip(){
 $("rideControls").hidden=true;
 document.body.classList.remove("riding");
}
function face(p,q){return Math.atan2(q.x-p.x,p.z-q.z)}
function stage(name,caption){
 const t=pl.trip;
 t.stage=name;
 t.elapsed=0;
 $("tripStatus").textContent=caption;
 $("summitChoice").hidden=name!=="summit"||!t.runs.length;
 $("travelButtons").hidden=name==="summit";
 $("fastLift").textContent=t.fast?"Vitesse normale":"Accélérer ×12";
 $("ascent").hidden=name==="summit";

}
function transfer(to,eye,stageName,label){
 const t=pl.trip;
 t.from={x:pl.x,z:pl.z,y:t.eye};t.to={x:to.x,z:to.z,y:eye};
 t.duration=Math.max(1.25,A.dist(t.from,to)/5,Math.abs(t.eye-eye)/3);
 pl.heading=A.dist(t.from,to)>1?face(pl,to):t.line.heading;
 t.forward=pl.heading;
 stage(stageName,label);
}
$("boardLift").onclick=()=>{
 const item=stationLinks(A,s.items,finishPoint,false).find(i=>i.id===$("liftSelect").value);
 if(!item)return;
 const line=cableJourney(A,item),p=finishPoint||item.points[0];
 startPlayer(p,line.heading);
 pl.trip={line,item,eye:A.alt(p.x,p.z)+1.65,fast:false,runs:stationLinks(A,s.items,item.points.at(-1),true)};
 document.body.classList.add("riding");
 $("rideControls").hidden=false;$("touch").hidden=true;
 $("skiFinish").hidden=true;
 const base=item.points[0];
 transfer(base,A.alt(base.x,base.z)+1.65,"station","Vers la gare · embarquement automatique");
 finishPoint=null;liftMenu();
};
$("fastLift").onclick=()=>{
 const t=pl.trip;t.fast=!t.fast;
 $("fastLift").textContent=t.fast?"Vitesse normale":"Accélérer ×12";
};
$("lookAhead").onclick=()=>{pl.heading=pl.trip.forward;pl.pitch=-.12};
$("leaveLift").onclick=()=>{
 const t=pl.trip,i=t.runs.find(i=>i.id===$("summitRuns").value);
 if(!i||t.stage!=="summit")return;
 t.run=i;
 const end=t.item.points.at(-1);
 transfer(end,A.alt(end.x,end.z)+1.65,"lower","Sortie de la gare");
};
function travel(dt,elapsed){
 const t=pl.trip,line=t.line;
 pl.heading+=(Number(down("right"))-Number(down("left")))*dt*1.7;
 pl.pitch=A.clamp(pl.pitch+(Number(down("up"))-Number(down("down")))*dt,-1.35,1.15);
 // Use the same clock as every visible chair, even when fast forwarding.
 const step=elapsed*(t.fast?12:1);
 time+=step-dt;t.elapsed+=step;
 let progress=0;
 if(t.stage==="wait"){
  const remaining=t.boardAt-time;
  if(remaining<=0){
   stage("ride","Montée · glisse pour regarder autour de toi");
   pl.pitch=-.04;
  }else $("tripStatus").textContent="Sur le quai · prochain siège dans "+Math.ceil(remaining)+" s";
 }
 if(t.stage==="ride"){
  const d=Math.min(line.arrival,(time-t.boardAt)*line.speed),p=line.rider(d);
  pl.x=p.x;pl.z=p.z;t.eye=p.y;
  progress=d/line.arrival;
  $("tripStatus").textContent="Montée · "+Math.ceil((line.arrival-d)/line.speed)+" s avant la gare haute";
  if(d>=line.arrival){
   const end=t.item.points.at(-1);
   transfer(end,p.y+.4,"exit","Débarquement à la gare haute");
  }
 }else if(t.stage==="summit")progress=1;
 else if(t.stage!=="wait"){
  progress=Math.min(1,t.elapsed/t.duration);
  const u=progress*progress*(3-2*progress);
  pl.x=A.lerp(t.from.x,t.to.x,u);pl.z=A.lerp(t.from.z,t.to.z,u);
  const ground=p=>A.alt(p.x,p.z);
  const height=p=>p.y-ground(p);
  t.eye=ground(pl)+A.lerp(height(t.from),height(t.to),u);
  if(progress>=1){
   if(t.stage==="station"){
    transfer(t.item.points[0],line.rider(0).y+.4,"platform","Accès au quai");
   }else if(t.stage==="platform"){
    const base=line.rider(0);
    transfer(base,base.y,"approach","Embarquement automatique");
   }else if(t.stage==="lower"){
    const p=t.run.points[0];
    transfer(p,A.alt(p.x,p.z)+1.6,"link","Liaison vers "+t.run.name);
   }else if(t.stage==="approach"){
    t.forward=pl.heading=line.heading;
    t.boardAt=time+(line.spacing-line.shift(time))/line.speed;
    stage("wait","En attente du siège");
   }else if(t.stage==="exit"){
    pl.heading=t.forward=line.heading+Math.PI;pl.pitch=-.22;t.fast=false;
    options($("summitRuns"),t.runs,"Aucun départ",t.item.points.at(-1));
    stage("summit",t.runs.length?"Gare haute · choisis ta descente puis valide":"Gare haute · aucun départ à moins de 350 m. Reviens à la carte pour tracer une piste.");
   }else{
    $("runSelect").value=t.run.id;resetTrip();$("startSki").click();return;
   }
  }
 }
 $("ascent").value=progress;
 $("live").textContent=Math.round(t.eye)+" m · "+(t.stage==="ride"?Math.round(progress*100)+" %":t.item.name);
 $("toolStatus").textContent=t.stage==="summit"?"Gare haute":"Glisser ou flèches · F ×12 · C recentrer";
}
function stopPlay(){resetTrip();pl=null;keys.clear();pointerKeys.clear();document.body.classList.remove("playing");$("touch").hidden=true;$("returnMap").hidden=true;view?.overview();mapDirty=true}
function setMode(m){if(mode===m&&!pl)return;finishPoint=null;stopPlay();mode=m;setTool(null);for(const b of document.querySelectorAll("[data-mode]"))b.classList.toggle("selected",b.dataset.mode===mode);for(const [k,id]of Object.entries({manage:"managePanel",explore:"explorePanel",ski:"skiPanel"}))$(id).hidden=k!==mode;
$("era").textContent=mode==="explore"?"EXPLORATION / 1976":"LA STATION / 2026";$("modeTitle").textContent=mode==="manage"?"Bâtis ta station.":mode==="explore"?"Avant les pistes.":"À toi la descente.";
$("subtitle").textContent=mode==="manage"?"Un vrai massif. Une montagne vierge, tout un avenir.":mode==="explore"?"Une montagne sauvage dans une histoire alternative.":"Teste en skiant le domaine que tu as dessiné.";
if(mode==="explore")preview();if(mode!=="manage"&&auto)$("auto").click();update();updateDraft();}
for(const b of document.querySelectorAll("[data-mode]"))b.onclick=()=>setMode(b.dataset.mode);
$("returnMap").onclick=stopPlay;
function startPlayer(p,heading=0){pl={x:p.x,z:p.z,heading,speed:0,stamina:100,gain:0,air:0,pitch:0,startAlt:A.alt(p.x,p.z),time:0,top:0,climb:false};document.body.classList.add("playing");$("touch").hidden=false;$("returnMap").hidden=false;document.activeElement?.blur();$("live").textContent="";$("touch").querySelector(`[data-key="down"]`).textContent=mode==="ski"?"Frein":"Recul";$("touch").querySelector(`[data-key="jump"]`).textContent=mode==="ski"?"Saut":"Grimpe";view.setActive(pl);keys.clear();return pl}
// Select a playable rising line by sampling the DEM every ten metres.
function expedition(){
 const sector=A.places.find(p=>p.name===$("spawnPlace").value),climb=$("mission").selectedIndex===1;
 let best;
 for(let i=0;i<64;i++){
  const angle=i*Math.PI/32,dx=Math.sin(angle),dz=-Math.cos(angle);
  const at=d=>({x:sector.x+d*dx,z:sector.z+d*dz});
  for(let j=0;j<=230;j+=30){
   const target=at(j),length=climb?100:200,start=at(j+length);
   let sum=0,peak=0,prev=A.alt(target.x,target.z);
   for(let k=10;k<=length;k+=10){
    const p=at(j+k),h=A.alt(p.x,p.z),g=(prev-h)/10;
    sum+=g;peak=Math.max(peak,g);prev=h;
   }
   const score=Math.abs(sum*10/length-(climb?.88:.32))+Math.max(0,peak-(climb?1.52:.56))*4+j*.0004;
   if(!best||score<best.score)best={score,start,target,climb,length,heading:Math.atan2(-dx,dz),gain:Math.round(sum*10),peak};
  }
 }
 return best;
}
function preview(){
 const r=expedition(),p=r.start;
 $("exploreAlt").textContent=Math.round(A.alt(p.x,p.z))+" m";
 $("brief").textContent="Départ → objectif · "+r.length+" m · D+ "+r.gain+" m · max. "+Math.round(Math.atan(r.peak)*180/Math.PI)+"°";
 view.recenter(p,1100);
}
$("spawnPlace").onchange=$("mission").onchange=preview;
$("startExplore").onclick=()=>{
 const r=expedition();startPlayer(r.start,r.heading);
 pl.goal=r.target;$("touch").querySelector('[data-key="jump"]').textContent=r.climb?"Marche":"Grimpe";pl.climb=r.climb;
 $("climbToggle").textContent=pl.climb?"Randonnée":"Escalade";
 notice("Rejoins le repère · Glisse pour regarder autour de toi");
};
function toggleClimb(){if(!pl||mode!=="explore"){notice("Lance d'abord l'exploration.");return}pl.climb=!pl.climb;$("touch").querySelector('[data-key="jump"]').textContent=pl.climb?"Marche":"Grimpe";$("climbToggle").textContent=pl.climb?"Randonnée":"Escalade";notice(pl.climb?"Mode escalade · pentes plus raides":"Mode randonnée")}
$("climbToggle").onclick=toggleClimb;
function route(points){let d=[0];for(let i=1;i<points.length;i++)d.push(d.at(-1)+A.dist(points[i-1],points[i]));return{points,d,len:d.at(-1)}}
function routePoint(r,d){let i=1;while(i<r.d.length-1&&r.d[i]<d)i++;const a=r.points[i-1],b=r.points[i],diff=r.d[i]-r.d[i-1]||1,f=A.clamp((d-r.d[i-1])/diff,0,1);return {x:A.lerp(a.x,b.x,f),z:A.lerp(a.z,b.z,f),dx:(b.x-a.x)/diff,dz:(b.z-a.z)/diff}}
$("startSki").onclick=()=>{const i=s.items.find(i=>i.id===$("runSelect").value&&i.kind==="piste");if(!i){notice("Construis une piste en mode gestion.");return}const r=route(i.points),p=routePoint(r,0);startPlayer(p,Math.atan2(p.dx,-p.dz));Object.assign(pl,{route:r,id:i.id,run:i.name,progress:0,offset:0,speed:3,vAir:0});$("skiFinish").hidden=true;notice(i.name+" · Tourne, schuss et freine !")};
function endSki(){const r={time:pl.time,speed:pl.top*3.6,id:pl.id};s.records.push(r);s.records=s.records.slice(-50);save();$("skiFinish").textContent="ARRIVÉE · "+pl.run+" · "+displayTime(pl.time)+" · vitesse max "+Math.round(r.speed)+" km/h";$("skiFinish").hidden=false;notice("Arrivée ! Temps : "+displayTime(pl.time));finishPoint={x:pl.x,z:pl.z};stopPlay();liftMenu();
 $("liftHint").textContent="Arrivée · "+displayTime(r.time)+" · "+$("liftHint").textContent;
 document.querySelector(".left").scrollTop=0;}
function displayTime(n){let m=Math.floor(n/60),seconds=Math.floor(n%60);return m+":"+String(seconds).padStart(2,"0")}
function walk(dt){let turn=Number(down("right"))-Number(down("left")),mv=Number(down("up"))-Number(down("down"));pl.heading+=turn*dt*1.75;const dx=Math.sin(pl.heading)*mv,dz=-Math.cos(pl.heading)*mv,g=A.gradient(pl.x,pl.z),slope=Math.atan(g[0]*dx+g[1]*dz),max=pl.climb?1.12:.60;
let speed=mv===0?0:pl.climb?.95:down("sprint")?5.3:2.25; if(slope>max)speed=0;if(mv&&pl.stamina<1)speed*=.2;if(slope>.3)speed*=.6;let nx=A.clamp(pl.x+dx*speed*dt,-A.W/2+20,A.W/2-20),nz=A.clamp(pl.z+dz*speed*dt,-A.L/2+20,A.L/2-20),change=A.alt(nx,nz)-A.alt(pl.x,pl.z);pl.gain+=Math.max(0,change);pl.stamina=A.clamp(pl.stamina+(mv?-(pl.climb?.95:.16)*dt-Math.max(0,change)*.055:2.5*dt),0,100);pl.x=nx;pl.z=nz;pl.speed=speed;pl.time+=dt;
for(const p of A.places)if(A.dist(pl,p)<180&&!s.discovered.includes(p.name)){s.discovered.push(p.name);notice("Découverte : "+p.name);update();}}
function ski(dt){const r=pl.route,p=routePoint(r,pl.progress),steer=Number(down("right"))-Number(down("left")),schuss=down("up"),brake=down("down");
// Versant's edging, tuck and drag operate in the local frame of the drawn run.
const blend=k=>1-Math.exp(-k*dt);
pl.tuck=(pl.tuck||0)+(Number(schuss&&!brake)-(pl.tuck||0))*blend(7);
pl.brake=(pl.brake||0)+(Number(brake)-(pl.brake||0))*blend(10);
pl.edge=(pl.edge||0)+(steer-(pl.edge||0))*blend(9);
pl.braking=brake;
pl.impact=Math.max(0,(pl.impact||0)-dt*3.1);
const soft=A.clamp((Math.abs(pl.offset)-14)/5,0,1);
const guide=Math.atan2(-pl.offset,9+pl.speed*.34);
const target=pl.edge*(1.04-.18*pl.tuck)+(1-Math.abs(pl.edge))*guide*.78;
pl.carve=(pl.carve||0)+(target-(pl.carve||0))*blend(pl.air?1:3.7+pl.brake);
const [gx,gz]=A.gradient(pl.x,pl.z,1.2);
const grade=A.clamp(gz*Math.cos(pl.heading)-gx*Math.sin(pl.heading),-1.6,1.6);
if(!pl.air){
 const drag=(.0059-.00255*pl.tuck+.0033*soft+.004*Math.abs(pl.edge))*pl.speed**2;
 const acc=9.81*grade/Math.hypot(1,grade)-.32-.46*soft+1.2*pl.tuck-drag-12*pl.brake;
 pl.speed=A.clamp(pl.speed+acc*dt,brake?0:Math.min(2.6,pl.speed+dt*1.65),39);
}
const distance=pl.speed*dt/Math.hypot(1,grade);
pl.offset=A.clamp(pl.offset+Math.sin(pl.carve)*distance,-32,32);
pl.progress=Math.min(r.len,pl.progress+distance*Math.cos(pl.carve));
const n=routePoint(r,pl.progress),radius=9+.3*pl.speed;
const far=routePoint(r,Math.min(r.len,pl.progress+radius)),back=routePoint(r,Math.max(0,pl.progress-radius));
const axis=Math.atan2(far.x-back.x,back.z-far.z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
pl.axis=(pl.axis??axis)+wrap(axis-(pl.axis??axis))*blend(12);
pl.x=A.clamp(n.x+Math.cos(pl.axis)*pl.offset,-A.W/2+20,A.W/2-20);
pl.z=A.clamp(n.z+Math.sin(pl.axis)*pl.offset,-A.L/2+20,A.L/2-20);
pl.heading+=wrap(pl.axis+pl.carve-pl.heading)*blend(12);
if(down("jump")&&!pl.air&&!pl.held&&pl.speed>3){pl.vAir=4.6+.041*pl.speed;pl.air=.01}
pl.held=down("jump");
if(pl.air){pl.vAir-=9.81*dt;pl.air+=pl.vAir*dt;if(pl.air<=0){pl.impact=1;pl.air=pl.vAir=0}}
pl.time+=dt;pl.top=Math.max(pl.top,pl.speed);if(pl.progress>=r.len){endSki();}}
function hud(){if(!pl||pl.trip)return;
if(pl.goal){
 const d=A.dist(pl,pl.goal),a=Math.atan2(pl.goal.x-pl.x,pl.z-pl.goal.z)-pl.heading;
 const arrow="↑↗→↘↓↙←↖"[(Math.round(a*4/Math.PI)%8+8)%8];
 if(d<12&&!pl.won){pl.won=true;notice("Objectif atteint · Profite du panorama !")}
 $("live").textContent=(pl.climb?"Grimpe":"Marche")+" · "+(pl.won?"✓":arrow+" "+Math.round(d)+" m")+" · "+Math.round(A.alt(pl.x,pl.z))+" m · "+Math.round(pl.stamina)+" %";
}else $("live").textContent=Math.round(pl.speed*3.6)+" km/h   ·   "+displayTime(pl.time)+"   ·   "+Math.round(pl.progress/pl.route.len*100)+" %"+(Math.abs(pl.offset)>15?" · Hors-piste":"");
const alt=Math.round(A.alt(pl.x,pl.z))+" m";if(mode==="explore"){$("exploreAlt").textContent=alt;$("stamina").textContent=Math.round(pl.stamina)+" %";$("gain").textContent=Math.round(pl.gain)+" m";$("toolStatus").textContent=(pl.climb?"ESCALADE":"RANDONNÉE")+" · "+alt+" · "+Math.round(pl.speed*3.6)+" km/h"}else{$("speed").textContent=Math.round(pl.speed*3.6)+" km/h";$("timer").textContent=displayTime(pl.time);$("skiAlt").textContent=alt;$("skiProgress").textContent=pl.run+" · "+Math.round(pl.progress/pl.route.len*100)+" % · "+(Math.abs(pl.offset)>15?"Hors-piste":"Piste damée");$("toolStatus").textContent="SKI · "+Math.round(pl.route.len-pl.progress)+" m restants";}}
const codes={ArrowUp:"up",KeyW:"up",KeyZ:"up",ArrowDown:"down",KeyS:"down",ArrowLeft:"left",KeyA:"left",KeyQ:"left",ArrowRight:"right",KeyD:"right",Space:"jump",ShiftLeft:"sprint",ShiftRight:"sprint"};
window.addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.metaKey||e.ctrlKey||e.altKey)return;if(!pl&&mode==="ski"&&e.code==="KeyB"&&!e.repeat){$("boardLift").click();return}
if(pl&&codes[e.code]){e.preventDefault();keys.add(codes[e.code])}if(pl?.trip&&e.code!=="Escape"){
 if(!e.repeat&&e.code==="Enter"&&pl.trip.stage==="summit"&&pl.trip.runs.length&&e.target.tagName!=="BUTTON"){e.preventDefault();$("leaveLift").click()}
 if(!e.repeat&&e.code==="KeyF"&&pl.trip.stage!=="summit")$("fastLift").click();
 if(!e.repeat&&e.code==="KeyC")$("lookAhead").click();
 return;
}if(!e.repeat&&e.code==="KeyC")notice(view.camera());if(pl&&!e.repeat&&e.code==="KeyE"&&mode==="explore")toggleClimb();if(pl&&e.code==="Escape")stopPlay();if(pl&&e.code==="KeyR"&&mode==="ski")$("startSki").click()});
window.addEventListener("keyup",e=>{if(codes[e.code])keys.delete(codes[e.code])});window.addEventListener("blur",()=>{keys.clear();pointerKeys.clear()});document.addEventListener("visibilitychange",()=>{keys.clear();pointerKeys.clear();tickLast=0});
for(const b of document.querySelectorAll("[data-key]")){b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(b.dataset.key==="jump"&&mode==="explore"){toggleClimb();return}pointerKeys.set(e.pointerId,b.dataset.key);b.classList.add("held")});for(const ev of["pointerup","pointercancel","lostpointercapture"])b.addEventListener(ev,e=>{pointerKeys.delete(e.pointerId);b.classList.remove("held")})}
const map=$("map"),ctx=map.getContext("2d"),base=document.createElement("canvas");base.width=map.width;base.height=map.height;const bc=base.getContext("2d");
const mapX=x=>(x/A.W+.5)*map.width,mapY=z=>(z/A.L+.5)*map.height;
function mapBack(){let img=bc.createImageData(base.width,base.height);for(let y=0;y<base.height;y++)for(let x=0;x<base.width;x++){let wx=(x/base.width-.5)*A.W,wz=(y/base.height-.5)*A.L,h=A.alt(wx,wz),g=A.gradient(wx,wz,60),l=A.clamp(.82+(g[0]+g[1])*.21,.48,1.14),snow=A.clamp((h-850)/1450,0,1);let k=(y*base.width+x)*4;img.data[k]=(43+snow*190)*l;img.data[k+1]=(83+snow*158)*l;img.data[k+2]=(91+snow*156)*l;img.data[k+3]=255}bc.putImageData(img,0,0)}mapBack();
function mapDraw(){ctx.clearRect(0,0,map.width,map.height);ctx.drawImage(base,0,0);if(mode!=="explore")for(let i of s.items){ctx.strokeStyle=i.kind==="piste"?colors[i.level]:i.kind==="lift"?"#dd9750":"#152b36";ctx.fillStyle=i.kind==="village"?"#d2802e":"#4d6c78";if(i.points.length===1){const p=i.points[0];ctx.fillRect(mapX(p.x)-2,mapY(p.z)-2,5,5)}else{ctx.lineWidth=i.kind==="piste"?2.7:1.7;ctx.setLineDash(i.kind==="lift"?[4,3]:[]);ctx.beginPath();i.points.forEach((p,j)=>j?ctx.lineTo(mapX(p.x),mapY(p.z)):ctx.moveTo(mapX(p.x),mapY(p.z)));ctx.stroke();ctx.setLineDash([])}}if(points.length){ctx.strokeStyle="#fdbd31";ctx.fillStyle="#ffcc5d";ctx.lineWidth=3;ctx.beginPath();points.forEach((p,i)=>{i?ctx.lineTo(mapX(p.x),mapY(p.z)):ctx.moveTo(mapX(p.x),mapY(p.z))});ctx.stroke();for(const p of points){ctx.beginPath();ctx.arc(mapX(p.x),mapY(p.z),3,0,7);ctx.fill()}}
ctx.font="bold 9px system-ui";ctx.textAlign="center";for(const p of A.places.filter(p=>!["Mottaret","Saulire","Cime Caron","Pointe de la Masse"].includes(p.name))){let x=mapX(p.x),y=mapY(p.z);ctx.fillStyle="#163543";ctx.fillRect(x-2,y-2,4,4);ctx.strokeStyle="#e0edf1";ctx.lineWidth=2;ctx.strokeText(p.name==="Saint-Martin-de-Belleville"?"St-Martin":p.name,x,y-5);ctx.fillStyle="#133847";ctx.fillText(p.name==="Saint-Martin-de-Belleville"?"St-Martin":p.name,x,y-5)}
if(pl){ctx.beginPath();ctx.arc(mapX(pl.x),mapY(pl.z),4.5,0,7);ctx.fillStyle="#f54b35";ctx.fill();ctx.strokeStyle="white";ctx.lineWidth=1.5;ctx.stroke()}ctx.textAlign="left";ctx.font="bold 10px sans-serif";ctx.fillStyle="#173845";ctx.fillText("↑ N",7,14);mapDirty=false}
map.addEventListener("pointerup",e=>{if(pl)return;const r=map.getBoundingClientRect();const p={x:((e.clientX-r.left)/r.width-.5)*A.W,z:((e.clientY-r.top)/r.height-.5)*A.L};selectPoint(p)});
function fallback(canvas){let c=canvas.cloneNode(true);canvas.replaceWith(c);const cx=c.getContext("2d");let focus={x:0,z:0},range=28000;return{recenter(p,z){focus={x:p.x,z:p.z};range=z||6000},overview(){focus={x:0,z:0};range=28000},zoom(f){range=A.clamp(range*f,220,49000)},rotate(){},pan(dx,dy){focus.x-=dx*range/c.clientWidth;focus.z-=dy*range/c.clientWidth},camera(){return "Vue carte 2D"},setActive(){},draft(){},sync(){},pick(x,y){const r=c.getBoundingClientRect(),scale=c.clientWidth/range;return{x:focus.x+(x-r.left-r.width/2)/scale,z:focus.z+(y-r.top-r.height/2)/scale}},render(state,mode,p){const w=c.clientWidth,h=c.clientHeight;if(c.width!==w||c.height!==h){c.width=w;c.height=h}if(p){focus={x:p.x,z:p.z};range=1000}let scale=w/range;cx.fillStyle="#172f40";cx.fillRect(0,0,w,h);cx.drawImage(mode==="explore"?base:map,w/2+(-A.W/2-focus.x)*scale,h/2+(-A.L/2-focus.z)*scale,A.W*scale,A.L*scale);if(p){cx.fillStyle="#ff5a37";cx.beginPath();cx.arc(w/2,h/2,7,0,7);cx.fill()}}}}
try{view=makeAlpineView($("scene"))}catch(e){console.warn("Mode 2D de secours",e);view=fallback($("scene"));$("renderState").textContent="Carte 2D"}
$("liveCam").onclick=()=>notice(view.camera());
let drag=null;function bindCanvas(){const canvas=$("scene");canvas.addEventListener("pointerdown",e=>{if(pl&&!pl.trip&&mode!=="explore")return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,move:0,pan:e.shiftKey||e.button===2}});canvas.addEventListener("pointermove",e=>{if(!drag)return;let dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;drag.move+=Math.hypot(dx,dy);if(pl){pl.heading-=dx*.005;pl.pitch=A.clamp(pl.pitch+dy*.004,-.92,.92)}else if(drag.move>5){if(drag.pan)view.pan(dx,dy);else view.rotate(dx,dy)}drag.lastX=e.clientX;drag.lastY=e.clientY});canvas.addEventListener("pointerup",e=>{if(!drag)return;if(!pl&&drag.move<8)selectPoint(view.pick(e.clientX,e.clientY));drag=null});canvas.addEventListener("pointercancel",()=>drag=null);canvas.addEventListener("contextmenu",e=>e.preventDefault());canvas.addEventListener("wheel",e=>{if(!pl){e.preventDefault();view.zoom(Math.exp(e.deltaY*.0015))}},{passive:false});}bindCanvas();
function frame(now){const elapsed=tickLast?Math.min((now-tickLast)/1000,.25):.016,dt=Math.min(elapsed,.065);tickLast=now;time+=dt;if(pl){if(pl.trip)travel(dt,elapsed);else if(mode==="explore")walk(dt);else ski(dt);if(now-hudLast>110){hud();hudLast=now}}
if(mapDirty||now-mapTime>450){mapDraw();mapTime=now}
try{view.render(s,mode,pl,time,dt)}catch(e){console.warn("Rendu indisponible",e);$("renderState").textContent="Carte 2D";view=fallback($("scene"));view.sync(s,mode);bindCanvas();}
requestAnimationFrame(frame)}
update();updateDraft();view.overview();requestAnimationFrame(frame);
})();
