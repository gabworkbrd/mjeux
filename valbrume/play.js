'use strict';
(()=>{
const V=Vale,$=id=>document.getElementById(id),key='valbrume-expedition-v1';
let loaded,available=true;
try{loaded=JSON.parse(localStorage.getItem(key))}catch{available=false}
const game=V.create(loaded),s=game.s;
let keys={},touch=new Map(),playing=false,cab=false,yaw=0,pitch=0,drag=null,draw,activeMap=false;
function save(){
 if(!playing)return;
 try{localStorage.setItem(key,JSON.stringify(s))}catch{available=false}
}
const pad=x=>String(x).padStart(2,'0');
const base=document.createElement('canvas');base.width=base.height=650;
const pen=base.getContext('2d');
function prepareMap(){
 const pixels=pen.createImageData(650,650);
 for(let j=0;j<650;j+=2)for(let i=0;i<650;i+=2){
  const x=(i-325)/2.5,z=(j-325)/2.5,h=V.height(x,z),b=V.bank(x,z);
  const shade=V.clamp(.91+(h-V.height(x+.6,z+.7))*.34,.48,1.4);
  let color=b<0?[55,136,158]:b<2?[179,159,111]:[61+h*1.44,102+h,72+h];
  if(h%5<.35&&b>2)color=color.map(n=>n*.8);
  for(const k of [0,1,650,651])pixels.data.set([...color.map(n=>n*shade),255],4*(i+j*650+k));
 }
 pen.putImageData(pixels,0,0);
 pen.translate(325,325);pen.scale(2.5,2.5);pen.fillStyle='#162e2670';
 for(const t of V.trees){pen.beginPath();pen.arc(t.x,t.z,1.4,0,7);pen.fill()}
 pen.lineCap='round';pen.lineJoin='round';
 for(const list of V.routes){
  pen.beginPath();for(const [x,z] of list)pen.lineTo(x,z);
  pen.strokeStyle='#493f31';pen.lineWidth=4;pen.stroke();pen.strokeStyle='#e4cda0';pen.lineWidth=2.5;pen.stroke()
 }
}
prepareMap();
function map(c,follow){
 const ctx=c.getContext('2d'),p=game.pos(),q=game.goal();
 ctx.save();ctx.fillStyle='#142a24';ctx.fillRect(0,0,c.width,c.height);
 if(follow){
  const factor=Math.max(c.width,c.height)/330;
  ctx.translate(c.width/2,c.height/2);ctx.scale(factor,factor);ctx.translate(-325-p.x*2.5,-325-p.z*2.5);
 }
 ctx.drawImage(base,0,0);ctx.translate(325,325);
 ctx.fillStyle=s.stage>=4?'#a39163':'#254853';ctx.fillRect(-8,-28,16,56);
 for(const i of [0,1,2,3,4,6,8]){
  const site=V.sites[i],x=site.x*2.5,z=site.z*2.5;
  ctx.fillStyle='#fff6df';ctx.beginPath();ctx.arc(x,z,4,0,7);ctx.fill();
  if(follow&&i!==s.stage)continue;
  ctx.font='bold 17px system-ui';ctx.textAlign=x<0?'right':'left';
  const tx=x+(x<0?-9:9),label=site.name;
  ctx.strokeStyle='#112921';ctx.lineWidth=4;ctx.strokeText(label,tx,z-6);ctx.fillText(label,tx,z-6)
 }
 if(q){ctx.strokeStyle='#ffce67';ctx.lineWidth=4;ctx.beginPath();ctx.arc(q.x*2.5,q.z*2.5,14,0,7);ctx.stroke()}
 if(s.walker){ctx.fillStyle='#ff6e28';ctx.fillRect(s.car.x*2.5-6,s.car.z*2.5-6,12,12)}
 ctx.translate(p.x*2.5,p.z*2.5);ctx.rotate(p.yaw);
 ctx.fillStyle='white';ctx.strokeStyle='#162f30';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(9,10);ctx.lineTo(0,5);ctx.lineTo(-9,10);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()
}
function fallback(){
 $('view').hidden=true;$('rescue').hidden=false;
 $('camera').hidden=true;
 $("quality").hidden=true;
 draw=null;
}
try{draw=wilderness($('view'),game)}catch(e){console.warn('Vue carte',e);fallback()}
$('view').addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
$('begin').textContent=loaded?'Reprendre la route':'Partir en expédition';
$('saveState').textContent=(draw?'':'Mode carte 2D · ')+(available?(loaded?'Étape '+s.stage+' / 10 · Sauvegarde locale':'Sauvegarde automatique sur cet appareil'):'Stockage local indisponible');
function clear(){keys={};touch.clear();drag=null;document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))}
function open(atlas){
 clear();save();activeMap=atlas;
 $('atlas').hidden=!atlas;$('menu').hidden=atlas;
 $('objective').textContent=game.goal()?game.goal().name+' · '+game.goal().action:'Réseau rétabli · Exploration libre';
 $('summary').textContent=s.stage+' / 10 objectifs · '+s.km.toFixed(2)+' km parcourus · '+s.wood+' bois · '+s.iron+' fers';
 $('store').textContent=available?'Progression enregistrée dans ce navigateur.':'Stockage indisponible. La progression ne sera pas conservée.';
 if(atlas)map($('map'),false);
 if(!$('sheet').open)$('sheet').showModal();
}
function action(k){
 if(!playing)return;
 if(k==='close'){$('sheet').close();return}
 if(k==='m'||k==='p'){
  if($('sheet').open&&activeMap===(k==='m'))$('sheet').close();else open(k==='m');return
 }
 if($('sheet').open)$('sheet').close();
 if(k==='c'){if(!s.walker)cab=!cab;yaw=pitch=0}
 else{
  game.action(k);
  if(k==='e'||k==='r'){yaw=pitch=0;clear()}
  save();
 }
 ui();
}
$('begin').onclick=()=>{playing=true;$('welcome').hidden=true;document.querySelector('main').hidden=false;ui();save()};
document.querySelectorAll('[data-do]').forEach(b=>b.onclick=()=>action(b.dataset.do));
const controls={KeyW:'up',KeyZ:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',KeyQ:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'brake',ShiftLeft:'fast'};
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(!playing){if(e.code==='Enter')$('begin').click();return}
 if(e.code==='Escape'){e.preventDefault();action($('sheet').open?'close':'p');return}
 const key=controls[e.code];
 if(key&&!$('sheet').open){e.preventDefault();keys[key]=true}
 if(!e.repeat&&/^Key[EFCHLRMTP]$/.test(e.code))action(e.code.slice(-1).toLowerCase());
});
window.addEventListener('keyup',e=>delete keys[controls[e.code]]);
for(const b of document.querySelectorAll('[data-hold]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch.set(e.pointerId,b.dataset.hold);b.classList.add('held')};
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>{touch.delete(e.pointerId);b.classList.remove('held')}
}
$('view').onpointerdown=e=>{
 if(!playing)return;
 $('view').setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId}
};
$('view').onpointermove=e=>{
 if(drag?.id!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(s.walker)s.walker.yaw-=dx*.006;else yaw-=dx*.006;
 pitch=V.clamp(pitch+dy*.005,-.79,.83);
 drag.x=e.clientX;drag.y=e.clientY
};
$('view').onlostpointercapture=()=>drag=null;
window.addEventListener('blur',()=>{clear();save()});
window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();save();if(playing&&!$('sheet').open)open(false)}});
function ui(){
 const goal=game.goal(),p=game.pos(),d=goal?V.dist(goal,p):0;
 $('stage').textContent=goal?'MISSION '+pad(s.stage+1)+' / 10':'RÉSEAU RÉTABLI';
 $('progress').style.setProperty('--p',s.stage*10+'%');
 $('title').textContent=V.missions[s.stage]||'Exploration libre';
 const a=goal?Math.atan2(goal.x-p.x,p.z-goal.z)-p.yaw-(draw?yaw:0):0;
 $('direction').style.transform='rotate('+a+'rad)';$('direction').hidden=!goal;
 $('target').textContent=goal?goal.name+' · '+Math.ceil(d)+' m':'Les deux rives sont reliées';
 $('clock').textContent=pad(Math.floor(s.clock))+':'+pad(Math.floor(s.clock%1*60))+'  ·  '+(game.weather()>.3?'Averse':s.clock>19||s.clock<6?'Nuit':'Clair');
 $('velocity').textContent=Math.round(Math.abs(game.speed)*3.6);
 $('gear').textContent=s.walker?'À PIED':game.speed<-.05?'R':s.low?'4L':'4H';
 $('bag').textContent=s.wood+' bois  ·  '+s.iron+' fers'+(!draw?' · 2D':'');
 $('exit').textContent=s.walker&&V.dist(p,s.car)>3.8?'4×4 · '+Math.ceil(V.dist(p,s.car))+' m':(s.walker?'Remonter':'Descendre')+' · E';
 $('use').hidden=!goal||d>6.8||!s.walker;
 $('use').textContent=goal?.action+' · F';
 $('brake').textContent=s.walker?'Courir':'Frein';
 $('camera').textContent=(s.walker?'Vue':cab?'Suivi':'Cabine')+' · C';
 $('message').hidden=!game.msg;$('message').textContent=game.msg;
}
let last=0,tick=0,autosave=0;
function loop(now){
 const dt=V.clamp((now-last)*.001,0,.09);last=now;
 if(!$('sheet').open&&!document.hidden){
  if(playing){
   const k={...keys};for(const v of touch.values())k[v]=true;
   if(s.walker&&k.brake)k.fast=true;
   const steps=Math.ceil(dt*90);
   for(let i=0;i<steps;i++)game.step(dt/steps,k);
   if(!drag&&Math.abs(game.speed)>.1&&!s.walker){yaw*=Math.exp(-dt*2.6);pitch*=Math.exp(-dt*2.6)}
   if(now-tick>90){ui();tick=now}
   if(now-autosave>2500){save();autosave=now}
  }
  if(draw){
   try{
    const marker=draw(dt,cab,playing?yaw:-.48,playing?pitch:-.115);
    $('pin').hidden=!marker||!playing;
    if(marker){$('pin').style.left=(50+50*marker.x)+'%';$('pin').style.top=(50-50*marker.y)+'%'}
   }catch(e){console.warn('Mode carte',e);fallback()}
  }else{
   const c=$('rescue');if(c.width!==innerWidth||c.height!==innerHeight){c.width=innerWidth;c.height=innerHeight}
   $('pin').hidden=true;map(c,true)
  }
 }
 requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
})();
