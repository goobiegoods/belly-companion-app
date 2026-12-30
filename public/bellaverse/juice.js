// The little things: every tap answers, every room opens from where she touched, every light flies home.
import {core} from './house.js';
import {sound,speakers} from './verse.js';
import {glowS} from './walk.js';
const $=s=>document.querySelector(s),{hooks,reduce}=core,app=$('#app'),TAU=6.2832;
let tap={x:innerWidth/2,y:innerHeight*.6},bits=[],on=false,last=0;
const fx=document.createElement('canvas');fx.id='fx';fx.setAttribute('aria-hidden','true');app.append(fx);const g=fx.getContext('2d');let D=1;
const fit=()=>{D=Math.min(2,devicePixelRatio||1);fx.width=innerWidth*D;fx.height=innerHeight*D};fit();addEventListener('resize',fit);
const wake=()=>{if(!on){on=true;last=performance.now();fx.style.display='block';requestAnimationFrame(frame)}};
const glow=(c,x,y,r,a)=>{if(a<=0)return;g.globalAlpha=Math.min(1,a);g.drawImage(glowS(c).c,x-r,y-r,r*2,r*2)};
function frame(t){const dt=Math.min(.04,Math.max(0,(t-last)/1000));last=t;g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,innerWidth,innerHeight);g.globalCompositeOperation='lighter';for(const b of bits){b.t+=dt;const k=b.t/b.life;if(k<0||k>=1)continue;if(b.kind==='ring'){const e=1-(1-k)**3;g.globalAlpha=(1-k)*.55;g.strokeStyle='#ffdca0';g.lineWidth=2.4*(1-k)+.4;g.beginPath();g.arc(b.x,b.y,8+e*b.r,0,TAU);g.stroke();glow('#ffb45c',b.x,b.y,b.r*1.1,(1-k)*.42)}
  else if(b.kind==='bit'){b.vy+=150*dt;b.vx*=.975;b.x+=b.vx*dt;b.y+=b.vy*dt;glow(b.c,b.x,b.y,b.s*(1-k*.6)*3.4,1-k);g.globalAlpha=1-k;g.fillStyle='#fffbe8';g.beginPath();g.arc(b.x,b.y,b.s*(1-k)*.62,0,TAU);g.fill()}
  else{const e=k<.5?4*k*k*k:1-(-2*k+2)**3/2,q=1-e,x=q*q*b.x+2*q*e*b.mx+e*e*b.tx,y=q*q*b.y+2*q*e*b.my+e*e*b.ty,s=1+Math.sin(k*3.14)*.5;glow('#ff9d45',x,y,44*s,.8);glow('#ffe7a8',x,y,20*s,1);g.globalAlpha=1;g.fillStyle='#fffdf0';g.beginPath();g.arc(x,y,5.5*s,0,TAU);g.fill();if(Math.random()<.7)bits.push({kind:'bit',x,y,vx:(Math.random()-.5)*34,vy:-10,t:0,life:.6,s:2,c:'#ffd58a'})}
  }for(const b of bits)if(b.t>=b.life)b.end?.();bits=bits.filter(b=>b.t<b.life);g.globalCompositeOperation='source-over';g.globalAlpha=1;if(bits.length)requestAnimationFrame(frame);else{on=false;fx.style.display='none'}}
function spark(x,y,n=7,r=38){if(reduce)return;bits.push({kind:'ring',x,y,r,t:0,life:.5});for(let i=0;i<n;i++){const a=i/n*TAU+Math.random()*.6,v=55+Math.random()*85;bits.push({kind:'bit',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,t:0,life:.45+Math.random()*.3,s:1.500+Math.random()*1.900,c:['#ffd58a','#ffb45c','#ffc4d6'][i%3]})}wake()}
function tick(up){if(!sound())return;const a=speakers(),t=a.currentTime,o=a.createOscillator(),v=a.createGain();o.type='sine';o.frequency.setValueAtTime(up?720:520,t);o.frequency.exponentialRampToValueAtTime(up?980:360,t+.05);v.gain.setValueAtTime(.035,t);v.gain.exponentialRampToValueAtTime(.0001,t+.09);o.connect(v).connect(a.destination);o.start(t);o.stop(t+.1)}

/* 1. every tap answers */
app.addEventListener('pointerdown',e=>{tap={x:e.clientX,y:e.clientY};const b=e.target.closest?.('button,summary,a');if(!b||b.disabled||b.id==='uBig'||b.id==='iTouch')return;const big=b.classList.contains('main')||b.classList.contains('big');spark(e.clientX,e.clientY,big?11:6,big?54:34);navigator.vibrate?.(big?12:6);tick(big)},{capture:true,passive:true});
app.addEventListener('click',e=>{if(e.detail===0&&e.target.closest){const b=e.target.closest('button');if(b){const r=b.getBoundingClientRect();tap={x:r.x+r.width/2,y:r.y+r.height/2}}}},true);

/* 2. rooms open like a light coming on, from the place she touched */
const rise=(els,from=0,gap=48)=>{if(reduce)return;[...els].slice(0,14).forEach((el,i)=>{if(!el.animate||el.hidden||el.classList.contains('sr'))return;el.animate([{opacity:0,translate:'0 18px',scale:.97},{opacity:1,translate:'0 0',scale:1}],{duration:460,delay:from+i*gap,easing:'cubic-bezier(.2,1.25,.4,1)',fill:'backwards'})})};
const veil=document.createElement('div');veil.id='veil';veil.setAttribute('aria-hidden','true');app.append(veil);
const rooms=['street','village','notes','show','walk','calm','zen','cook','shop','jar','bump','lens'].map(i=>$('#'+i)).filter(Boolean),cards=['peek','cap','tray','jCard','nSend','gate','nCard','nudge'].map(i=>$('#'+i)).filter(Boolean),inner={shop:'#sGoods>*',notes:'#nCards>*,.folds>*,#nSendOpen,#nTell',bump:'.uIn>*',cook:'',jar:'.jTop>*',street:'.stTop>*,.stCard',village:'.stTop>*,.stCard',lens:'.sheet>*'};
let shut=new Map();
new MutationObserver(list=>{if(reduce)return;const opened=[],closed=[];for(const m of list){const el=m.target,was=m.oldValue!==null;if(was===el.hidden)continue;(el.hidden?closed:opened).push(el)}
 for(const el of new Set(opened)){if(rooms.includes(el)){const r=Math.hypot(Math.max(tap.x,innerWidth-tap.x),Math.max(tap.y,innerHeight-tap.y));el.animate([{clipPath:`circle(0px at ${tap.x}px ${tap.y}px)`,filter:'brightness(1.7)'},{clipPath:`circle(${r}px at ${tap.x}px ${tap.y}px)`,filter:'brightness(1)'}],{duration:560,easing:'cubic-bezier(.45,.05,.25,1)'});if(inner[el.id])rise(el.querySelectorAll(inner[el.id]),160)}
  else{const p=el.querySelector('.jPaper,.gPaper,.nPaper')||el;p.animate([{opacity:0,translate:'0 46px'},{opacity:1,translate:'0 0'}],{duration:440,easing:'cubic-bezier(.2,1.2,.35,1)'})}}
 if(closed.some(e=>rooms.includes(e))&&!opened.some(e=>rooms.includes(e))){veil.style.setProperty('--x',tap.x+'px');veil.style.setProperty('--y',tap.y+'px');veil.animate([{opacity:.92},{opacity:0}],{duration:420,easing:'ease-out'})}
}).observe(app,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true,subtree:true});

/* 3. choices arrive one after another, never all at once */
const feed=new MutationObserver(list=>{const by=new Map();for(const m of list)for(const n of m.addedNodes)if(n.nodeType===1){if(!by.has(m.target))by.set(m.target,[]);by.get(m.target).push(n)}for(const[t,n]of by)rise(n,t.id==='cMenu'?90:30,42)});
for(const s of['#pkBtns','#stBody','#vBody','#cMenu','#activity','#capBtns','#kEnd','#shEnd'])if($(s))feed.observe($(s),{childList:true});

/* 4. a new light flies home to the jar */
const pill=document.createElement('div');pill.id='gotLight';pill.setAttribute('aria-hidden','true');pill.innerHTML='<svg viewBox="0 0 24 24"><path d="M8 3h8M9 3v3c-2 1-3 2.500-3 5v7a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3v-7c0-2.500-1-4-3-5V3"/></svg><b></b>';app.append(pill);let pt=0;
hooks.onLight=total=>{const btn=$('#jarBtn'),r=btn.getBoundingClientRect(),open=rooms.some(e=>!e.hidden)||!$('#firstVisit').hidden;if(!$('#jar').hidden)return;let tx=r.x+r.width/2,ty=r.y+r.height/2;if(open||!r.width){pill.lastChild.textContent=total===1?'Your first light':total+' lights';pill.className='on';clearTimeout(pt);pt=setTimeout(()=>pill.className='',2600);tx=innerWidth/2-34;ty=Math.max(34,pill.offsetTop+22)}if(reduce)return;const x=tap.x,y=Math.min(tap.y,innerHeight*.8);bits.push({kind:'fly',x,y,tx,ty,mx:x+(x<innerWidth/2?-1:1)*90,my:Math.min(y,ty)-10+(y-ty)*.25,t:-.15,life:1.05,end(){spark(tx,ty,12,44);tick(1);(open?pill:btn).animate([{scale:1},{scale:1.22},{scale:1}],{duration:480,easing:'cubic-bezier(.3,1.7,.5,1)'})}});wake()};

/* 5. the house breathes: dust in the lamplight, sparkle where she taps */
$('#viewport')?.addEventListener('pointerup',e=>{const s=e.target.closest?.('#spots button,.spot');if(s){const r=s.getBoundingClientRect();spark(r.x+r.width/2,r.y+r.height/2,12,48)}},true);
if(!reduce){const m=document.createElement('canvas');m.id='motes';m.setAttribute('aria-hidden','true');$('#viewport').append(m);const c=m.getContext('2d'),P=Array.from({length:26},(_,i)=>({x:(i*.618)%1,y:(i*.379)%1,s:.6+(i%5)*.35,w:i*1.7}));let W=0,H=0;const sz=()=>{W=m.width=innerWidth;H=m.height=innerHeight};sz();addEventListener('resize',sz);let skip=0;const float=t=>{requestAnimationFrame(float);if((skip=1-skip)||document.hidden||rooms.some(e=>!e.hidden)||!$('#firstVisit').hidden)return;t/=1000;c.clearRect(0,0,W,H);c.globalCompositeOperation='lighter';for(const p of P){const x=((p.x+t*.006*p.s+Math.sin(t*.23+p.w)*.03)%1.1)*W,y=(1-((p.y+t*.011*p.s)%1.1))*H,a=Math.max(0,Math.sin(t*.7+p.w))*.62,r=7+p.s*7;c.globalAlpha=a;c.drawImage(glowS('#ffdf9a').c,x-r,y-r,r*2,r*2)}c.globalAlpha=1};requestAnimationFrame(float)}
