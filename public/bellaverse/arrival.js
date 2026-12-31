// First fifteen seconds: a dark room, one small light, and someone who's glad she's here.
import {core} from './house.js';
import {chime,rng,run,setLight} from './verse.js';
import {orb} from './walk.js';
import {type} from './typing.js';
import {seasons,season} from './tonight.js';
import {start,emit,hostSeason} from './bridge.js';
const $=s=>document.querySelector(s),box=$('#firstVisit'),cv=$('#ic'),g=cv.getContext('2d'),{hooks,reduce}=core;
function go(){if(start==='outside')hooks.walk();else if(start==='calm')hooks.calm('cave');else if(start==='run')run();else if(start==='watch')hooks.show();else return false;return true}
// She's been here before, or tapped before everything had loaded: take her straight to where the button promised.
if(core.started)go();else{
 let W=0,H=0,D=1,T=0,last=0,lit=0,litTo=0,open=0,openTo=0,token=0,parts=[],alive=true,step=0;const R=rng(12),stars=Array.from({length:130},()=>[R(),R(),R()*1.5+.4,R()*6]);
 const size=()=>{D=Math.min(2,devicePixelRatio||1);W=box.clientWidth;H=box.clientHeight;cv.width=W*D;cv.height=H*D};size();addEventListener('resize',size);
 const cy=()=>H*.4;
 function frame(t){if(!alive)return;const dt=Math.min(.05,(t-last)/1000||0);last=t;T+=dt;lit+=(litTo-lit)*Math.min(1,dt*2.4);open+=(openTo-open)*Math.min(1,dt*1.7);g.setTransform(D,0,0,D,0,0);g.globalCompositeOperation='source-over';g.fillStyle='#0f0820';g.fillRect(0,0,W,H);const m=Math.min(W,H),x=W/2,y=cy(),b=.5+.5*Math.sin(T*1.5);
  for(const[a,c,s,p]of stars){g.globalAlpha=(.15+.55*Math.abs(Math.sin(T*.6+p)))*(.45+lit*.55);g.fillStyle='#fff2dc';g.beginPath();g.arc(a*W,c*H,s,0,7);g.fill()}g.globalAlpha=1;const q=g.createRadialGradient(x,y,0,x,y,m*(.16+lit*.95));q.addColorStop(0,'rgba(255,180,92,'+(.34+lit*.34+b*.06)+')');q.addColorStop(.45,'rgba(176,82,96,'+lit*.36+')');q.addColorStop(1,'rgba(60,30,90,0)');g.fillStyle=q;g.fillRect(0,0,W,H);
  if(lit<.5){g.globalAlpha=1-lit*2;g.fillStyle='#ffe3a0';g.beginPath();g.arc(x,y,m*(.021+b*.006),0,7);g.fill();if(step===1){g.strokeStyle='#ffd98a';g.lineWidth=2;for(let i=0;i<2;i++){const k=(T*.5+i*.5)%1;g.globalAlpha=(1-k)*.6;g.beginPath();g.arc(x,y,m*(.04+k*.13),0,7);g.stroke()}}g.globalAlpha=1}
  if(lit>.03){const k=reduce?1:Math.min(1,lit*1.25),pop=1+Math.sin(Math.min(1,lit*1.3)*Math.PI)*.18;g.globalAlpha=Math.min(1,lit*3);orb(g,x,y,m*.145*k*pop,['#ffeeb4','#fbc04f','#ec6a30'],T,{dy:.3});g.globalAlpha=1}
  for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=22*dt;p.vx*=.985;p.l-=dt*.55;if(p.l<=0)continue;g.globalAlpha=Math.min(1,p.l);g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,p.s,0,7);g.fill()}parts=parts.filter(p=>p.l>0);g.globalAlpha=1;
  if(open>.002){g.globalCompositeOperation='destination-out';const r=open*Math.hypot(W,H)*.75,f=g.createRadialGradient(x,y,r*.72,x,y,r);f.addColorStop(0,'#000');f.addColorStop(1,'#0000');g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,7);g.fill()}requestAnimationFrame(frame)}
 requestAnimationFrame(frame);
 const wait=ms=>new Promise(r=>setTimeout(r,reduce?ms/4:ms)),say=(t,cps=30)=>{const id=++token;$('#iRead').textContent=t;return type($('#iLine'),t,{alive:()=>alive&&id===token,cps}).done};
 const chips=list=>new Promise(res=>{const B=$('#iBtns');B.replaceChildren(...list.map(([t,v])=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{B.replaceChildren();res(v)};return b}))});
 let entered=false;function enter(){if(entered)return;entered=true;alive=false;token++;core.store.visits=1;core.save();if(!go())setTimeout(()=>hooks.suggest(true),900)}
 $('#enter').addEventListener('click',enter);$('#enterRun').onclick=()=>{$('#enter').click();run()};
 const touched=new Promise(r=>{$('#iTouch').onclick=r});
 (async()=>{emit('arrive');await wait(700);const h=new Date().getHours();await say(h>=21||h<5?'You’re up late.':h<11?'Good morning, mama.':'Hi, mama.');await wait(750);if(!alive)return;step=1;await Promise.race([touched,say('Touch the light.')]);$('#iTouch').focus({preventScroll:true});await Promise.race([touched,new Promise(r=>setTimeout(r,9000))]);$('#iTouch').hidden=true;if(!alive)return;step=2;litTo=1;chime(262,330,392,523,659);navigator.vibrate?.(18);for(let i=0;i<(reduce?8:70);i++){const a=Math.random()*6.28,v=50+Math.random()*250;parts.push({x:W/2,y:cy(),vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,s:1.5+Math.random()*3.5,l:.7+Math.random()*1.4,c:['#ffe3a0','#ffb45c','#ffc4d6','#d9c2ff'][i%4]})}await wait(1300);await say('I’m Bella. I’m so glad you’re here.');await wait(700);if(!alive)return;
  if(!hostSeason){await say('Where are you right now?');const s=await chips(Object.entries(seasons).map(([k,t])=>[t,k]));if(!alive)return;hooks.season(s);chime(523,784);emit('season_set');await say({pregnant:'Hi to you and your baby.',trying:'Then we’ll go gently.',new:'You did it, mama. I’m here for the late nights.',little:'Busy day? Sit with me a second.',me:'Good. Tonight’s all yours.'}[s]);await wait(1100)}
  if(!alive)return;await say('Come in.');setLight(h>=20||h<5?'night':h<11?'dawn':'dusk');box.classList.add('go');openTo=1;await wait(1250);if(alive)$('#enter').click()})();
}
