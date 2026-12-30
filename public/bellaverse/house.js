import {worldSize,spawn,rooms,objects,walkable,nearest,pathfind,roomAt,clamp} from './house-map.js';
import {discoveries} from './house-content.js';
import {renderActivity,escape} from './house-activities.js';
import {saved} from './bridge.js';
const $=s=>document.querySelector(s),world=$('#world'),viewport=$('#viewport'),glow=$('#glow'),tray=$('#tray'),activity=$('#activity');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY='bellyworld-house-v6';
const initial={entered:false,seen:[],completed:[],notes:{},lunch:[],lamp:false,watered:false,runs:0,shelf:false,lanterns:0,pos:spawn};
let store={...initial};try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v==='object'){store={...initial,...v};store.seen=Array.isArray(v.seen)?v.seen.filter(i=>i in discoveries):[];store.completed=Array.isArray(v.completed)?v.completed.filter(i=>i==='glow'||i in discoveries):[];store.notes=typeof v.notes==='object'&&v.notes!==null&&!Array.isArray(v.notes)?v.notes:{};store.pos=v.pos&&Number.isFinite(v.pos.x)&&Number.isFinite(v.pos.y)&&walkable(v.pos.x,v.pos.y)?v.pos:spawn}}catch{}
let player={...store.pos},camera={x:0,y:0,scale:1},view={w:1,h:1},route=[],destination=null,grab=null,seenNear=null,blocked=null,frame=0,last=0,started=!!store.entered,currentView=null,previousFocus=null,toastTick=0,keys=new Set(),currentRoom='';
const buttons=new Map();
// V7 hooks: verse.js layers light, scenes and the street on top of this file without rewriting it.
const hooks={draw:[],open:null,refresh:[]};
let focus=null,locked=false,inset=0,baseScale=1;
function say(s){const t=$('#toast');t.textContent=s;t.classList.add('show');clearTimeout(toastTick);toastTick=setTimeout(()=>t.classList.remove('show'),3100)}
function save(){store.pos={...player};store.savedAt=Date.now();saved(store);try{localStorage.setItem(KEY,JSON.stringify(store));return true}catch{return false}}
function refresh(){
 for(const [id,b] of buttons)b.classList.toggle('seen',store.seen.includes(id));
 const num=store.seen.length;$('#gardenCount').textContent='✿ '+(num?num+' little discoveries':'Your little garden');
 const decor=$('#decor');decor.replaceChildren();hooks.refresh.forEach(f=>f());
 if(store.lamp){let el=document.createElement('i');el.className='lightDot';el.style.left='276px';el.style.top='580px';decor.append(el)}
 if(store.watered||num){let leaves=store.watered?['✿','❀','✧']:['✿'];const coords=[[1230,676],[1403,747],[1432,900]];leaves.forEach((flower,i)=>{let e=document.createElement('span');e.className='decorFlower';e.style.left=coords[i][0]+'px';e.style.top=coords[i][1]+'px';e.style.color=i%2?'#f2bea3':'#ffe0a0';e.textContent=flower;decor.append(e)})}
}
const api={changed(){save();refresh()},done(id){if(!store.completed.includes(id)){store.completed.push(id);save()}},keep(id,word){store.notes[id]=word;if(save())say('Tucked into your pocket book.');else say('Couldn’t save on this device.');refresh()},close:closeTray};
function clearMotion(){route=[];destination=null;keys.clear();clearContact();if(grab){const g=grab;grab=null;if(glow.hasPointerCapture(g.id))glow.releasePointerCapture(g.id)}} 
function openTray(id){
 if(!started)return;
 if(hooks.open?.(id)){clearMotion();return}
 if(!tray.hidden&&currentView!==id)clearMotion();if(tray.hidden)previousFocus=document.activeElement;
 tray.hidden=false;currentView=id;clearMotion();$('#toast').classList.remove('show');
 const obj=discoveries[id];$('#trayEyebrow').textContent=obj?.tag||({map:'Walk anywhere',journal:'Your own little record',near:'This room',glow:'Just for you'}[id]||'The little house');
 if(obj){if(!store.seen.includes(id)){store.seen.push(id);save();refresh()}renderActivity(activity,id,store,api)}
 else if(id==='map'){
  activity.innerHTML='<h2 class="activityTitle" tabindex="-1">The little house</h2><div class="mapmini"><span style="left:'+player.x/worldSize.w*100+'%;top:'+player.y/worldSize.h*100+'%"></span></div><div class="cardgrid" style="margin:10px 0">'+rooms.map(r=>'<button data-room="'+r.id+'"><strong>'+r.name+'</strong>Walk with Bella</button>').join('')+'</div><p class="muted">Drag Bella directly, tap the floor to walk, or use these shortcuts.</p><div class="softRow"><button class="choice" id="soundBtn" aria-pressed="false">Sound: off</button></div>';
  activity.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>{let r=rooms.find(v=>v.id===b.dataset.room);closeTray();go(r.x,r.y,null);say('Off to the '+r.name.toLowerCase()+'…')});hooks.map?.();
 }else if(id==='journal'){
  const entries=Object.entries(store.notes).filter(([id,t])=>typeof t==='string'&&id in discoveries);
  activity.innerHTML='<h2 class="activityTitle" tabindex="-1">Pocket book</h2><p class="activityText">Your discoveries stay here on this device. Nothing to catch up on.</p><div class="journalList">'+(entries.length?entries.map(([id,t])=>'<div><strong>'+escape(discoveries[id].title)+'</strong><small>'+escape(t)+'</small><button class="choice" data-remove="'+id+'">Remove</button></div>').join(''):'<p class="muted">Save something from a room to put it here.</p>')+'</div><p class="muted">'+store.seen.length+' little discoveries so far. No scores or streaks.</p><div class="softRow"><button class="choice" id="clearLocal">Clear saved house progress</button></div>';
  activity.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{delete store.notes[b.dataset.remove];save();openTray('journal')});
  $('#clearLocal').onclick=()=>{if($('#clearLocal').dataset.confirm==='yes'){store={...initial,log:store.log,entered:true,seen:[],completed:[],notes:{},lunch:[],pos:{...player}};save();refresh();openTray('journal');say('Pocket book cleared.')}else{$('#clearLocal').dataset.confirm='yes';$('#clearLocal').textContent='Confirm clear this device’s progress'}};
 }else if(id==='near'){
  const rid=roomAt(player.x,player.y),subset=objects.filter(o=>o.room===rid);const choices=subset.length?subset:objects.slice().sort((a,b)=>d(player,{x:a.px,y:a.py})-d(player,{x:b.px,y:b.py})).slice(0,5);
  activity.innerHTML='<h2 class="activityTitle" tabindex="-1">Look around</h2><p class="activityText">Choose an object to walk there and discover it, no dragging needed.</p><div class="cardgrid">'+choices.map(o=>'<button data-spot="'+o.id+'"><strong>'+escape(discoveries[o.id].title)+'</strong>'+escape(discoveries[o.id].tag)+(store.seen.includes(o.id)?' · visited':'')+'</button>').join('')+'</div>';
  activity.querySelectorAll('[data-spot]').forEach(b=>b.onclick=()=>{closeTray();walkToObject(b.dataset.spot)});
 }else renderActivity(activity,'glow',store,api);
 tray.scrollTop=0;activity.querySelector('h2')?.focus({preventScroll:true});updateCamera(true);requestDraw();
}
function closeTray(){if(tray.hidden)return;tray.hidden=true;currentView=null;updateCamera(true);requestDraw();if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});else glow.focus({preventScroll:true});}
$('#closeTray').onclick=closeTray;$('#mapBtn').onclick=()=>openTray('map');$('#journalBtn').onclick=()=>openTray('journal');$('#findBtn').onclick=()=>openTray('near');
function d(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function go(x,y,object){const target=nearest(x,y);if(!target)return false;const p=pathfind(player,target);if(!p.length){say('There’s a wall in the way. Try the hall.');return false}route=p;destination=object;requestDraw();return true}
function walkToObject(id){let o=objects.find(x=>x.id===id);if(!o)return;if(go(o.px,o.py,id)&&!hooks.busy?.())say('Bella is curious…')}
for(const o of objects){
 const b=document.createElement('button');b.className='spot';b.style.left=o.x+'px';b.style.top=o.y+'px';b.dataset.id=o.id;b.setAttribute('aria-label','Explore '+discoveries[o.id].title);b.innerHTML='<span aria-hidden="true">✦</span><span class="spotName" aria-hidden="true">'+escape(discoveries[o.id].title)+'</span>';
 b.onclick=e=>{e.stopPropagation();if(started&&!tray.hidden&&currentView===o.id)return;if(!tray.hidden)closeTray();walkToObject(o.id)};$('#spots').append(b);buttons.set(o.id,b);
}
function resize(){view={w:viewport.clientWidth,h:viewport.clientHeight};const fit=Math.min(view.w/worldSize.w,view.h/worldSize.h);baseScale=view.w<690?Math.max(.64,fit,Math.min(1,view.h/worldSize.h)):Math.max(fit,Math.min(.9,Math.max(.75,view.w/1400)));updateCamera(true);draw()}
function updateCamera(snap=false){
 const sh=tray.hidden?inset:Math.min(tray.offsetHeight,view.h*.64),effective=view.h-sh;
 // A scene may borrow the camera: it frames a box of the painting above the caption card.
 const want=focus?Math.max(effective/worldSize.h,Math.min(2.1,view.w/focus.w,(effective-60)/focus.h)):baseScale;
 camera.scale=snap||reduce||Math.abs(want-camera.scale)<.003?want:camera.scale+(want-camera.scale)*.12;
 const eye=focus||player;
 let targetX=view.w/2-eye.x*camera.scale,targetY=(focus?effective*.54:effective*.48)-eye.y*camera.scale;
 const width=worldSize.w*camera.scale,height=worldSize.h*camera.scale;
 targetX=width<=view.w?(view.w-width)/2:clamp(targetX,view.w-width,0);
 targetY=height<=effective?(effective-height)/2:clamp(targetY,effective-height,0);
 if(grab&&!snap){
  // Allow the player to travel within the visible zone before panning.
  const px=player.x*camera.scale+camera.x,py=player.y*camera.scale+camera.y;
  targetX=px<view.w*.17||px>view.w*.83?targetX:camera.x;
  targetY=py<effective*.16||py>effective*.82?targetY:camera.y;
 }
 camera.x=snap||reduce?targetX:camera.x+(targetX-camera.x)*.19;
 camera.y=snap||reduce?targetY:camera.y+(targetY-camera.y)*.19;
 const settled=Math.abs(camera.x-targetX)+Math.abs(camera.y-targetY)<1&&camera.scale===want;if(settled){camera.x=targetX;camera.y=targetY}
 return settled;
}
function draw(){world.style.transform='translate('+camera.x.toFixed(2)+'px,'+camera.y.toFixed(2)+'px) scale('+camera.scale+')';glow.style.left=player.x+'px';glow.style.top=player.y+'px';let rid=roomAt(player.x,player.y);if(rid!==currentRoom){currentRoom=rid;$('#roomLabel').textContent=rooms.find(r=>r.id===rid)?.name||'The little house'}let near=objects.filter(o=>d(player,{x:o.px,y:o.py})<90).sort((a,b)=>d(player,{x:a.px,y:a.py})-d(player,{x:b.px,y:b.py}))[0]?.id;for(const f of hooks.draw)f(player,camera,view);if(near!==seenNear){if(seenNear)buttons.get(seenNear)?.classList.remove('near');seenNear=near;if(near)buttons.get(near)?.classList.add('near')}}
function advance(target,max){
 let u=target.x-player.x,v=target.y-player.y,dist=Math.hypot(u,v);if(dist<1)return false;
 let step=Math.min(dist,max),dx=u/dist*step,dy=v/dist*step,old={...player};
 if(walkable(player.x+dx,player.y))player.x+=dx;if(walkable(player.x,player.y+dy))player.y+=dy;
 return d(old,player)>.001;
}
let contactId=null;
function clearContact(){if(contactId)buttons.get(contactId)?.classList.remove('contact');contactId=null}
function detectBump(target){
 if(!grab)return false;
 const finger={x:(grab.x-camera.x)/camera.scale,y:(grab.y-camera.y)/camera.scale};
 const hit=objects.filter(o=>d(finger,o)<60&&(d(player,{x:o.px,y:o.py})<75||d(player,o)<96)).sort((a,b)=>d(finger,a)-d(finger,b))[0];
 grab.contact=hit?.id||null;if(contactId!==grab.contact){clearContact();contactId=grab.contact;if(contactId)buttons.get(contactId)?.classList.add('contact')}
 return false;
}
function pointerTarget(){return {x:(grab.x-camera.x)/camera.scale-grab.offsetX,y:(grab.y-camera.y)/camera.scale-grab.offsetY}}
// Respond to each actual pointer sample, not only the next animation frame.
// Short increments prevent tunneling through walls even during a fast swipe.
function directPull(target){
 let moved=false;
 for(let i=0;i<90&&d(player,target)>1;i++){
  if(!advance(target,Math.min(9,d(player,target)))){detectBump(target);break;}
  moved=true;
 }
 detectBump(target);return moved;
}
function tick(now){
 frame=0;const dt=Math.min(.033,(now-last)/1000||.016);last=now;let moving=false;
 if(started&&tray.hidden&&!locked){
   if(grab?.drag){
     const target=pointerTarget();
     moving=advance(target,dt*580);
     detectBump(target);
   }else if(keys.size){route=[];destination=null;const dx=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0),dy=(keys.has('ArrowDown')?1:0)-(keys.has('ArrowUp')?1:0);if(dx||dy)moving=advance({x:player.x+dx*200,y:player.y+dy*200},dt*300)}
   else if(route.length){const p=route[0];if(d(player,p)<2){route.shift();if(!route.length){const id=destination;destination=null;save();if(id)openTray(id)}}else {moving=advance(p,dt*620);if(!moving){route=[];destination=null;save();say('A little furniture detour. Try another spot.')}}}
 }
 const settled=updateCamera();draw();
 glow.classList.toggle('held',!!grab?.drag);glow.classList.toggle('moving',moving);
 if(grab||route.length||keys.size||!settled)requestDraw();else last=0;
}
function requestDraw(){if(!frame)frame=requestAnimationFrame(tick)}
function screenPoint(e){const r=viewport.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
glow.onpointerdown=e=>{if(!started||locked||e.button!==0||!tray.hidden)return;e.stopPropagation();const p=screenPoint(e);clearMotion();grab={id:e.pointerId,x:p.x,y:p.y,sx:p.x,sy:p.y,offsetX:(p.x-camera.x)/camera.scale-player.x,offsetY:(p.y-camera.y)/camera.scale-player.y,drag:false};glow.setPointerCapture(e.pointerId);requestDraw()};
glow.onpointermove=e=>{if(!grab||e.pointerId!==grab.id)return;const p=screenPoint(e);grab.x=p.x;grab.y=p.y;if(Math.hypot(p.x-grab.sx,p.y-grab.sy)>5)grab.drag=true;if(grab.drag){directPull(pointerTarget());draw()}requestDraw()};
function endGrab(e,cancel=false){if(!grab||grab.id!==e.pointerId)return;let g=grab;
 if(g.drag&&!cancel){const p=screenPoint(e);g.x=p.x;g.y=p.y;directPull(pointerTarget());}
 grab=null;clearContact();if(glow.hasPointerCapture(e.pointerId))glow.releasePointerCapture(e.pointerId);glow.classList.remove('held');
 if(g.drag){save();if(!cancel&&g.contact)openTray(g.contact);else requestDraw()}else if(!cancel)openTray('glow')
}
glow.onpointerup=e=>endGrab(e);glow.onpointercancel=e=>endGrab(e,true);glow.onlostpointercapture=e=>endGrab(e,true);glow.onclick=e=>{if(e.detail===0&&tray.hidden)openTray('glow')};
viewport.addEventListener('click',e=>{if(!started||locked||!tray.hidden||e.target.closest('button'))return;const p=screenPoint(e);go((p.x-camera.x)/camera.scale,(p.y-camera.y)/camera.scale,null)});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!tray.hidden){closeTray();return}if(!tray.hidden||!started||locked)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();keys.add(e.key);requestDraw()}else if(e.key.toLowerCase()==='e'){e.preventDefault();if(seenNear)walkToObject(seenNear);else openTray('near')}});
window.addEventListener('keyup',e=>{keys.delete(e.key);save();requestDraw()});window.addEventListener('blur',()=>{clearMotion();save();requestDraw()});document.addEventListener('visibilitychange',()=>{if(document.hidden){clearMotion();save()}else requestDraw()});
$('#enter').onclick=()=>{started=store.entered=true;$('#firstVisit').hidden=true;save();glow.focus({preventScroll:true});requestDraw()};
$('#firstVisit').hidden=started;
window.addEventListener('resize',resize);refresh();resize();requestDraw();

export const core={hooks,say,save,refresh,openTray,closeTray,walkToObject,buttons,reduce,redraw:requestDraw,
 get store(){return store},get player(){return player},get started(){return started},
 frame(f){focus=f;requestDraw()},lock(v){locked=v;clearMotion();requestDraw()},inset(n){inset=n;requestDraw()}};
