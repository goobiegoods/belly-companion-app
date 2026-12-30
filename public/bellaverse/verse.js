// V7 · The house that's awake when you are.
// Built on V6: house.js still owns movement, rooms, saves and discoveries.
import {core} from './house.js';
import {objects} from './house-map.js';
import {nights,guesses,notYet,goodbyes,neighbors,label} from './verse-content.js';
const $=s=>document.querySelector(s),app=$('#app'),scene=$('#scene'),pip=$('#pip'),cap=$('#cap'),{hooks,say,reduce}=core;
const el=(cls,x,y,tag='div',html='')=>{const e=document.createElement(tag);e.className=cls;e.style.left=x+'px';e.style.top=y+'px';e.innerHTML=html;scene.append(e);return e};
const face='<div class="pp"><u></u><b></b><div class="fc"><i></i><i></i><i></i><i></i></div></div>';
const nap=ms=>new Promise(r=>setTimeout(r,reduce?Math.min(ms,250):ms));

/* ---------- sound: off until asked for ---------- */
let audio=null,soundOn=false;
function chime(...notes){if(!soundOn)return;notes.forEach((f,i)=>{const t=audio.currentTime+i*.13,o=audio.createOscillator(),g=audio.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.07,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+1.2);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+1.3)})}
hooks.map=()=>{const b=$('#soundBtn'),show=()=>{b.textContent='Sound: '+(soundOn?'on':'off');b.setAttribute('aria-pressed',soundOn)};show();b.onclick=()=>{try{audio??=new AudioContext();audio.resume();soundOn=!soundOn}catch{}show();chime(523,659)};const l=document.createElement('button');l.className='choice';l.textContent='List what’s in this room';l.onclick=()=>core.openTray('near');b.after(l)};

/* ---------- light: the moonlit painting with warm pools cut from the original ---------- */
const warm=$('#house-art'),lights=$('#lights'),RES=.6;
function pool(r){const c=document.createElement('canvas');c.width=c.height=Math.round(r*2*RES);c.style.width=c.style.height=r*2+'px';c.r=r;lights.append(c);return c}
function paint(c,x,y){const g=c.getContext('2d'),n=c.width,r=c.r;c.style.left=x-r+'px';c.style.top=y-r+'px';if(!warm.complete||!warm.naturalWidth)return;const k=warm.naturalWidth/1536;
 g.globalCompositeOperation='source-over';g.clearRect(0,0,n,n);g.drawImage(warm,(x-r)*k,(y-r)*k,r*2*k,r*2*k,0,0,n,n);
 const f=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);f.addColorStop(0,'#000');f.addColorStop(.45,'#000d');f.addColorStop(1,'#0000');g.globalCompositeOperation='destination-in';g.fillStyle=f;g.fillRect(0,0,n,n)}
const lantern=pool(235),nursery=pool(130),living=pool(210),quiet=pool(120);
let lx=-1,ly=-1;
function lamps(){paint(nursery,384,112);paint(living,276,600);paint(quiet,1015,645);living.hidden=!core.store.lamp;lx=-1;core.redraw()}
warm.complete?lamps():warm.addEventListener('load',lamps);
const order=['dusk','night','dawn'],icons={dusk:'M3 18h18M6 14a6 6 0 0 1 12 0M12 4v2M4 8l1.500 1.500M20 8l-1.500 1.500',night:'M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z',dawn:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19'};
function setLight(p){app.dataset.light=p;$('#lightBtn').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[p]+'"/></svg>';lx=-1;core.redraw()}
const hour=new Date().getHours();setLight(hour>=21||hour<5?'night':hour<11?'dawn':'dusk');
$('#lightBtn').onclick=()=>{const n=order[(order.indexOf(app.dataset.light)+1)%3];setLight(n);say({dusk:'Golden hour.',night:'3am. Bella lights the way.',dawn:'Morning. You made it.'}[n])};
hooks.refresh.push(()=>{const d=$('#decor'),s=core.store;for(let i=0;i<Math.min(s.runs,12);i++){const f=document.createElement('i');f.className='fly';f.style.cssText='left:'+(230+i*397%1100)+'px;top:'+(130+i*271%800)+'px;animation-delay:'+-i*1.3+'s';d.append(f)}if(s.shelf){const t=document.createElement('i');t.className='tagring';t.textContent='62';t.style.cssText='left:548px;top:82px';d.append(t)}living.hidden=!s.lamp});

/* ---------- every frame ---------- */
let goal=null,carry=false;
hooks.draw.push((p,cam,view)=>{
 if(app.dataset.light==='night'&&Math.hypot(p.x-lx,p.y-ly)>1.5){lx=p.x;ly=p.y;paint(lantern,p.x,p.y-20)}
 if(carry){pip.style.left=p.x+34+'px';pip.style.top=p.y-46+'px'}
 // Close enough counts: no pixel-perfect drops at 3am.
 if(goal&&arrive&&Math.hypot(p.x-goal.from.x,p.y-goal.from.y)>25&&Math.hypot(p.x-goal.px,p.y-goal.py)<62){const f=arrive;arrive=null;queueMicrotask(f)}
 const a=$('#arrow');if(!goal){a.hidden=true;return}
 const h=view.h-cap.offsetHeight-20,x=goal.x*cam.scale+cam.x,y=goal.y*cam.scale+cam.y,off=x<20||x>view.w-20||y<70||y>h-10;a.hidden=!off;
 if(off){const X=Math.max(40,Math.min(view.w-40,x)),Y=Math.max(100,Math.min(h-40,y));a.style.left=X+'px';a.style.top=Y+'px';a.style.transform='rotate('+Math.atan2(y-Y,x-X)+'rad)'}
});

/* ---------- the 3am run ---------- */
let running=false,abort=null,arrive=null;
const step=f=>new Promise((res,rej)=>{abort=rej;f(res)});
function tell(text,btns=[]){$('#capText').textContent=text;const box=$('#capBtns');box.replaceChildren();btns.forEach(([t,fn,main])=>{const b=document.createElement('button');b.textContent=t;b.className=main?'main':'';b.onclick=fn;box.append(b)});core.inset(cap.offsetHeight+14)}
const next=(text,btn)=>step(res=>tell(text,[[btn,res,1]]));
function look(state,x,y){pip.hidden=false;pip.innerHTML=face;pip.firstChild.className='pp '+state;if(x!=null){carry=false;pip.style.left=x+'px';pip.style.top=y+'px'}}
const wipe=()=>scene.replaceChildren();
async function travel(id,text){core.lock(false);core.frame(null);goal={...objects.find(o=>o.id===id),from:{...core.player}};core.buttons.get(id).classList.add('goal');
 await step(res=>{arrive=res;tell(text,[['Take me there',()=>core.walkToObject(id)]])});core.buttons.get(id).classList.remove('goal');goal=null;arrive=null;core.lock(true);chime(659)}
hooks.open=id=>{if(running){if(goal&&id===goal.id)arrive?.();else say(id==='glow'?'Bella glows a little brighter.':'Pip first. That can wait.');return true}if(id==='lens'){openLens();return true}return false};
hooks.busy=()=>running;
function supply(name){const p=core.player,i=el('item',p.x,p.y-90,'div',name);i.style.width='auto';i.style.padding='0 10px';requestAnimationFrame(()=>requestAnimationFrame(()=>{i.style.top=p.y-20+'px';i.style.scale=.2}));setTimeout(()=>i.remove(),750);chime(784,988)}

async function guess(n){
 look(n.look,252,258);core.frame({x:262,y:262,w:360,h:330});
 await step(res=>{const ask=t=>tell(t,guesses.map(([id,l])=>[l,()=>{if(id===n.id)res();else ask(notYet[id])}]));ask(n.clue+' What do you think?')});
 chime(523,659,784);await next(n.yes,'Pick Pip up');look(n.look);carry=true}

const scenes={
 async hungry(){
  await travel('chair','The good chair is in the quiet room. Bella’s light is all you need.');
  pip.hidden=true;carry=false;core.frame({x:950,y:690,w:330,h:320});
  const halo=el('halo',948,690),b=el('pipBtn',948,690,'button',face),p=b.firstChild;b.setAttribute('aria-label','Hold to feed Pip, let go when he is full');
  const fullAt=4200+Math.random()*2600;let fed=0,held=false,last=0,full=false,over=0,done;
  const loop=t=>{if(!b.isConnected)return;const dt=last?Math.min(60,t-last):0;last=t;if(held){fed+=dt;if(full)over+=dt;halo.style.setProperty('--p',Math.min(100,fed/fullAt*100))}
   if(!full&&fed>=fullAt){full=true;p.className='pp full';tell('Look at his face.')}
   if(full&&over>2600&&held)tell('His mouth is closed and he’s turned away. That’s Pip saying he’s full. Let go.');
   if(full&&!held){done();return}requestAnimationFrame(loop)};
  const hold=v=>{if(held===v)return;held=v;if(!full){p.className='pp '+(v?'feed':'hungry');if(v){tell('Keep holding. Watch Pip, not the clock.');chime(392)}else tell('Little pause. He’s still looking for more, so hold again.')}};
  p.className='pp hungry';tell('Press and hold Pip to feed him. Let go when he tells you he’s done.');
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);hold(true)};b.onpointerup=b.onpointercancel=()=>hold(false);b.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();hold(true)}};b.onkeyup=b.onblur=()=>hold(false);b.oncontextmenu=e=>e.preventDefault();
  await step(res=>{done=res;requestAnimationFrame(loop)});chime(523,659,784);
  await next('You stopped because he told you to. Closed mouth, turned head, soft hands: that’s full.','Carry him back');wipe();look('happy');carry=true},
 async change(){
  await travel('linen','First, wipes from the basket. Get everything before you lay Pip down.');supply('Wipes');
  await travel('caddy','Clean diaper, top drawer.');supply('Diaper');
  await travel('mat','Now you’re ready. Lay Pip on the changing pad.');
  look('fuss',461,140);core.frame({x:461,y:150,w:260,h:230});
  const spots=[[-46,12],[-30,-16],[38,-14],[48,14]].map(([x,y])=>el('smudge',461+x,140+y,'button'));spots.forEach((s,i)=>s.setAttribute('aria-label','Wipe spot '+(i+1)));
  tell('Rub the mess away. In real life, one hand always stays on baby.');
  await step(res=>{let left=4;const rub=s=>{if(!s?.isConnected)return;s.remove();chime(600+left*60);if(!--left)res()};spots.forEach(s=>{s.onclick=()=>rub(s);s.onpointerdown=e=>e.target.releasePointerCapture?.(e.pointerId)});$('#viewport').onpointermove=e=>{if(e.buttons||e.pointerType==='touch')rub(document.elementFromPoint(e.clientX,e.clientY)?.closest('.smudge'))}});
  $('#viewport').onpointermove=null;look('happy',461,140);
  await next('All fresh. You never had to reach away, because it was all right there.','Pick Pip up');carry=true;
  await travel('sink','Last bit: wash your hands, and Pip’s too.');
  look('happy',1240,150);core.frame({x:1300,y:180,w:320,h:280});const tub=el('suds',1313,185,'button');tub.setAttribute('aria-label','Scrub hands');
  tell('Rub in circles until it’s all bubbles.');
  await step(res=>{let far=0,n=0,px=null;const bub=(x,y)=>{const b=el('bub',x,y);b.style.scale=.6+Math.random()*.8;b.style.pointerEvents='none';if(n%4===0)chime(700+n*20);if(++n>=22)res()};tub.onpointerdown=e=>{px=[e.clientX,e.clientY];tub.setPointerCapture(e.pointerId)};tub.onpointermove=e=>{if(!px)return;far+=Math.hypot(e.clientX-px[0],e.clientY-px[1]);px=[e.clientX,e.clientY];while(far>45){far-=45;bub(1313+(Math.random()-.5)*130,185+(Math.random()-.5)*110)}};tub.onpointerup=tub.onpointercancel=()=>px=null;tub.onclick=e=>{for(let i=0;i<3;i++)bub(1313+(Math.random()-.5)*130,185+(Math.random()-.5)*110)}});
  await next('Clean hands. For real ones, 20 seconds is the goal.','Carry him back');wipe();carry=true},
 async cuddle(){
  await travel('cloud','The sofa’s calling. Bring Pip over.');
  pip.hidden=true;carry=false;core.frame({x:300,y:720,w:360,h:330});
  const b=el('pipBtn',300,720,'button',face),p=b.firstChild;p.className='pp fuss';b.setAttribute('aria-label','Rock Pip: use left and right arrow keys');
  tell('Slide Pip side to side. Slow, like breathing out.');
  await step(res=>{let grab=null,side=0,when=0,n=0;const sway=(dx,now)=>{const v=Math.max(-70,Math.min(70,dx));b.style.left=300+v+'px';b.style.top=720-Math.abs(v)*.12+'px';p.style.transform='rotate('+v*.18+'deg)';const s=v>42?1:v<-42?-1:0;if(!s||s===side)return;const fast=when&&now-when<650;side=s;when=now;if(fast){tell('Softer. There’s no rush.');return}n++;chime(s>0?440:523);if(n===2)tell('That’s it. Drop your shoulders too.');if(n===4){p.className='pp sleep';tell('His eyes are getting heavy…')}if(n>=7)res()};
   b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);grab=e.clientX};b.onpointermove=e=>{if(grab!==null)sway(e.clientX-grab,e.timeStamp)};b.onpointerup=b.onpointercancel=()=>{grab=null};b.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(!e.repeat)sway(e.key==='ArrowLeft'?-60:60,e.timeStamp)}}});
  await next('There he goes. And if it’s ever too much, put baby down safely in the crib, step out and take a few minutes. That’s good parenting.','Carry him back');wipe();look('sleep');carry=true}
};
const toys=[['Pillow',206,246,'<path d="M8 12Q32 4 56 12Q62 25 56 40Q32 46 8 40Q2 25 8 12z" fill="#f6e6d4"/><path d="M14 18Q32 12 50 18" stroke="#dcb99f" stroke-width="2" fill="none"/>'],['Blanket',300,274,'<path d="M4 16Q30 6 60 14L56 42Q30 36 8 44z" fill="#b889c4"/><path d="M8 24Q32 16 58 23M8 33Q32 26 57 32" stroke="#e8cdee" stroke-width="3" fill="none"/>'],['Teddy',318,234,'<g fill="#c98d59"><circle cx="20" cy="11" r="6"/><circle cx="44" cy="11" r="6"/><circle cx="32" cy="18" r="13"/><ellipse cx="32" cy="38" rx="15" ry="12"/></g><circle cx="27" cy="17" r="2"/><circle cx="37" cy="17" r="2"/><ellipse cx="32" cy="23" rx="4" ry="3" fill="#f1cfa4"/>']];
async function bedtime(){
 await travel('crib','Back to the crib, nice and slow.');const mood=pip.firstChild.className;pip.hidden=true;carry=false;core.frame({x:258,y:275,w:370,h:350});
 const bs=toys.map(([n,x,y,art])=>{const b=el('toy',x,y,'button','<svg viewBox="0 0 64 50">'+art+'</svg>');b.setAttribute('aria-label','Take out the '+n.toLowerCase());return b});
 tell('Someone left things in here. Toss them out.');
 await step(res=>{let left=3;bs.forEach((b,i)=>{const go=()=>{if(b.classList.contains('out'))return;b.classList.add('out');b.style.left=toys[i][1]+(i?160:40)+'px';b.style.top='470px';chime(500+left*90);if(!--left)res();else tell(left+' to go. Pip’s bed stays empty except for Pip.')};b.onpointerdown=go;b.onclick=go})});
 await nap(600);wipe();const b=el('pipBtn',252,256,'button',face),p=b.firstChild;p.className='pp tummy';b.setAttribute('aria-label','Roll Pip onto his back');
 tell('Pip landed on his tummy. Tap to roll him onto his back.');await step(res=>b.onclick=res);p.className='pp sleep';chime(523,659,784,1046);
 await next('On his back, flat bed, nothing else in there. Goodnight, Pip.','Tiptoe out');wipe();look('sleep',252,256)}
async function run(){
 if(running)return;core.closeTray();running=true;app.classList.add('running');setLight('night');cap.hidden=false;const home={...core.player};
 try{
  core.lock(true);look('fuss',252,258);for(let i=0;i<3;i++)el('cry',252,250);core.frame({x:300,y:290,w:560,h:420});
  await next('It’s 3:07. Pip’s up.','Go to him');core.frame(null);
  await travel('crib','Drag Bella to the crib. She’s your lantern.');wipe();
  const n=nights[core.store.runs%nights.length];await guess(n);await scenes[n.id]();await bedtime();
  core.store.runs++;hooks.light?.('run');core.save();core.refresh();core.frame({x:420,y:260,w:720,h:480});chime(392,523,659,784);
  await step(res=>tell('You did the 3am run. There’s a new light in your jar.',[['See who else is up',()=>{res();setTimeout(openStreet,50)},1],['Log my real night',()=>{res();setTimeout(()=>hooks.notes?.(),50)}],['Stay in',res]]));
 }catch(e){if(e!=='quit')console.error(e)}
 running=false;arrive=goal=abort=null;carry=false;wipe();$('#viewport').onpointermove=null;pip.hidden=true;cap.hidden=true;$('#arrow').hidden=true;app.classList.remove('running');core.buttons.forEach(b=>b.classList.remove('goal'));core.lock(false);core.frame(null);core.inset(0);core.save()}
$('#quit').onclick=()=>abort?.('quit');$('#runBtn').onclick=run;
$('#enterRun').onclick=()=>{$('#enter').click();$('#toast').classList.remove('show');run()};

/* ---------- the night street ---------- */
const street=$('#street'),windows=$('#windows'),card=$('#stBody'),lan=$('#lanterns');let mine={x:0,y:0},relay=6;
function rng(s){return()=>(s=Math.imul(s^s>>>15,s|1),s^=s+Math.imul(s^s>>>7,s|61),((s^s>>>14)>>>0)/4294967296)}
function drawStreet(){
 const c=$('#sky'),w=street.clientWidth,h=street.clientHeight,d=Math.min(2,devicePixelRatio||1),g=c.getContext('2d'),R=rng(77);c.width=w*d;c.height=h*d;g.scale(d,d);
 let f=g.createLinearGradient(0,0,0,h);[[0,'#150d2c'],[.4,'#33215a'],[.62,'#74406f'],[.8,'#a85a62']].forEach(a=>f.addColorStop(...a));g.fillStyle=f;g.fillRect(0,0,w,h);
 for(let i=0;i<26;i++){g.fillStyle='rgba('+(R()>.5?'255,170,150':'120,90,200')+',.035)';g.beginPath();g.ellipse(R()*w,h*(.15+R()*.5),w*(.1+R()*.22),h*(.02+R()*.06),0,0,7);g.fill()}
 for(let i=0;i<w*h/3600;i++){g.fillStyle='rgba(255,244,220,'+(.25+R()*.7)+')';g.beginPath();g.arc(R()*w,R()*h*.5,R()*1.4+.3,0,7);g.fill()}
 const mx=w*.8,my=h*.2,mr=Math.min(w,h)*.065;f=g.createRadialGradient(mx,my,mr*.6,mx,my,mr*4);f.addColorStop(0,'#ffeec855');f.addColorStop(1,'#ffeec800');g.fillStyle=f;g.fillRect(0,0,w,h);g.fillStyle='#fff0d0';g.beginPath();g.arc(mx,my,mr,0,7);g.fill();g.fillStyle='#e8cfb466';[[-.3,-.2,.22],[.25,.2,.28],[.1,-.5,.14]].forEach(([a,b,r])=>{g.beginPath();g.arc(mx+a*mr,my+b*mr,mr*r,0,7);g.fill()});
 const small=w<560,H=h-(small?225:150),B=Math.max(84,Math.min(170,w*.13)),spots=[];
 const tree=(x,y,s,col)=>{g.fillStyle=col;g.fillRect(x-s*.04,y-s*.5,s*.08,s*.5);for(let i=0;i<9;i++){g.globalAlpha=.75;g.beginPath();g.ellipse(x+(R()-.5)*s*.55,y-s*(.5+R()*.5),s*(.13+R()*.12),s*(.11+R()*.1),0,0,7);g.fill()}g.globalAlpha=1};
 const lit=(x,y,a,b,on)=>{if(on){const q=g.createRadialGradient(x,y,0,x,y,a*3.4);q.addColorStop(0,'#ffc46a99');q.addColorStop(1,'#ffc46a00');g.fillStyle=q;g.fillRect(x-a*4,y-a*4,a*8,a*8)}g.fillStyle=on?'#ffd98f':'#1d1538';g.beginPath();g.roundRect(x-a/2,y-b/2,a,b,[a/2,a/2,2,2]);g.fill();g.strokeStyle=on?'#a8603f':'#3b2d5c';g.lineWidth=Math.max(1,a*.08);g.beginPath();g.moveTo(x,y-b/2);g.lineTo(x,y+b/2);g.moveTo(x-a/2,y);g.lineTo(x+a/2,y);g.stroke()};
 const home=(x,y,s,body,roof,on)=>{const a=s*.8,b=s*.62,t=y-b;g.fillStyle=roof;g.fillRect(x+a*.2,t-s*.62,s*.12,s*.4);g.fillStyle=body;g.beginPath();g.moveTo(x-a/2,y);g.lineTo(x-a/2+2,t);g.lineTo(x,t-s*.42);g.lineTo(x+a/2-1,t);g.lineTo(x+a/2,y);g.fill();g.fillStyle='#ffffff0d';g.fillRect(x-a/2,t,a*.18,b);g.strokeStyle=roof;g.lineWidth=s*.1;g.lineJoin=g.lineCap='round';g.beginPath();g.moveTo(x-a*.62,t+s*.06);g.lineTo(x,t-s*.47);g.lineTo(x+a*.62,t+s*.06);g.stroke();g.strokeStyle='#ffffff14';g.lineWidth=s*.02;g.beginPath();g.moveTo(x-a*.62,t+s*.03);g.lineTo(x,t-s*.51);g.stroke();
  g.fillStyle='#1d1538';g.beginPath();g.roundRect(x-s*.32,y-s*.36,s*.18,s*.36,[s*.09,s*.09,0,0]);g.fill();lit(x+s*.14,y-s*.3,s*.24,s*.28,on);lit(x,t-s*.12,s*.13,s*.15,on===2);return[x+s*.14,y-s*.3]};
 const S=small?138:Math.max(150,Math.min(230,H*.33)),rows=[[.46,.42,'#6b4a80','#4f3569','#57397a'],[.62,.55,'#5b3d72','#432b5e','#4a3066'],[.77,.8,'#4d3266','#2f1f4c','#3a2557']];
 rows.forEach(([yy,k,body,roof,hill],ri)=>{const y=H*yy,s=B*k,n=Math.max(4,Math.floor(w/(s*1.35)));g.fillStyle=hill;g.beginPath();g.moveTo(0,h);g.lineTo(0,y+6);for(let x=0;x<=w+20;x+=20)g.lineTo(x,y+Math.sin(x/w*7+ri*2)*7);g.lineTo(w,h);g.fill();
  for(let i=0;i<n;i++){const x=(i+.5)*w/n+(R()-.5)*s*.2,base=y+Math.sin(x/w*7+ri*2)*7+3,clear=ri<2||Math.abs(x-w/2)>S*1.45,on=(i+ri)%2===(ri?0:1)&&clear&&x>26&&x<w-26&&spots.length<8;tree(x+s*.62,base,s*.8,roof);const p=home(x,base,s*(.9+R()*.2),body,roof,on);if(on)spots.push(p)}});
 const y=H*1.0;g.fillStyle='#251741';g.beginPath();g.moveTo(0,h);g.lineTo(0,y-10);g.quadraticCurveTo(w/2,y-34,w,y-6);g.lineTo(w,h);g.fill();tree(w/2-S*1.05,y-8,S*.6,'#1c1134');tree(w/2+S*1.05,y-6,S*.7,'#1c1134');
 const p=home(w/2,y-12,S,'#7a4766','#3c2350',2);mine={x:p[0],y:p[1]};
 const N=document.createElement('canvas');N.width=N.height=180;const q=N.getContext('2d'),im=q.createImageData(180,180);for(let i=0;i<im.data.length;i+=4){im.data[i]=im.data[i+1]=im.data[i+2]=R()*255;im.data[i+3]=20}q.putImageData(im,0,0);g.globalCompositeOperation='overlay';g.fillStyle=g.createPattern(N,'repeat');g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';
 windows.replaceChildren();spots.forEach((p,i)=>{const b=document.createElement('button');b.style.left=p[0]+'px';b.style.top=p[1]+'px';b.style.animationDelay=-i*.7+'s';b.setAttribute('aria-label','Sample neighbor: '+neighbors[i].join(', '));b.onclick=()=>visit(i,b);windows.append(b)});
 const me=document.createElement('button');me.className='mine';me.style.left=mine.x+'px';me.style.top=mine.y+'px';me.setAttribute('aria-label','Your window');me.onclick=porch;windows.append(me);$('#stTitle').textContent=spots.length+1+' windows are lit.'}
function ask(text,small,btns,cls='row'){card.innerHTML='<p></p><div class="'+cls+'"></div>';card.firstChild.textContent=text;if(small){const s=document.createElement('small');s.textContent=small;card.firstChild.append(s)}btns.forEach(([t,f,m])=>{const b=document.createElement('button');b.textContent=t;b.className=m?'main':'';b.onclick=f;card.lastChild.append(b)})}
function porch(){ask('A lantern is waiting on your porch.','Tap a lit window to send some light, or open what someone left you.',[['Open the lantern',openLantern,1],['Leave one for the next mom',write],['Walk to the village',()=>hooks.village?.()]])}
function visit(i,b){const [a,t]=neighbors[i];ask(a+'.',t,[['Send her a little light',async()=>{const o=document.createElement('i');o.className='beam';lan.append(o);const x=parseFloat(b.style.left),y=parseFloat(b.style.top);if(!reduce&&o.animate)await o.animate([{left:mine.x+'px',top:mine.y+'px'},{left:(mine.x+x)/2+'px',top:Math.min(mine.y,y)-110+'px',offset:.55},{left:x+'px',top:y+'px'}],{duration:1500,easing:'ease-in-out'}).finished;o.remove();b.classList.add('hit');chime(784,988,1175);ask('Her window just got brighter.','No message, no reply to owe. She’d only know someone was up too.',[['Back to my porch',porch]])},1],['Not now',porch]])}
function rise(x,y){const o=document.createElement('i');o.className='lan';o.style.left=x+'px';o.style.top=y+'px';lan.append(o);if(reduce||!o.animate){setTimeout(()=>o.remove(),900);return}o.animate([{transform:'translate(0,0) scale(.6)'},{transform:'translate(40px,-'+y*.45+'px) scale(1)',offset:.5},{transform:'translate(-20px,-'+(y+80)+'px) scale(.5)'}],{duration:6500,easing:'ease-in-out'}).finished.then(()=>o.remove())}
async function openLantern(){const real=await hooks.nextLantern?.();if(real){chime(523,784);ask('“'+real.text+'”','From a mom who was up '+real.when+'.',[['Leave one for the next mom',write,1],['Back to my porch',porch]]);return}if(hooks.live?.lanterns){ask('No new lanterns yet.','You could be the first one up. Leave a light for the next mom.',[['Leave one',write,1],['Back to my porch',porch]]);return}ask('“'+goodbyes[relay%goodbyes.length]+'”','Sample lantern, passed along '+relay+' times. At ten, it becomes a star.',[['Pass it on',()=>{relay++;rise(mine.x,mine.y);chime(523,784);if(relay>=10){relay=0;ask('It’s a star now.','Ten moms kept it going. Look up.',[['Back to my porch',porch]]);star()}else ask('Off it goes, to whoever’s up next.',10-relay+' more and it becomes a star.',[['Open another',openLantern,1],['Back to my porch',porch]])},1],['Keep it tonight',porch]])}
function star(){const s=document.createElement('i');s.className='beam';s.style.left='38%';s.style.top='26%';lan.append(s)}
function write(){ask('What should it say?','',goodbyes.map((t,i)=>[t,()=>{core.store.lanterns++;hooks.light?.('lantern');hooks.sendLantern?.(i);core.save();rise(mine.x,mine.y);chime(523,659,988);ask('Your light’s on its way up.',hooks.live?.lanterns?'The next mom who wakes up will find it on her porch.':'In the real thing, the next mom who wakes will find it on her porch.',[['Back to my porch',porch]])}]),'lines')}
function openStreet(){core.closeTray();street.hidden=false;drawStreet();porch();if(hooks.live?.lanterns){$('#stTitle').textContent='The lights are on.';$('#stNote').textContent='Every lantern here comes from a real mom. No names, just light.'}hooks.awake?.().then(n=>{if(n>=3&&!street.hidden)$('#stTitle').textContent=n+' moms are up right now.'});$('#stTitle').focus({preventScroll:true})}
$('#streetBtn').onclick=openStreet;$('#stBack').onclick=()=>{street.hidden=true;$('#streetBtn').focus()};addEventListener('resize',()=>{if(!street.hidden)drawStreet()});

/* ---------- Belly Lens ---------- */
const lens=$('#lens'),ing=$('#ing'),chips=$('#chips');let scanId=0;ing.innerHTML=label.map(l=>'<li>'+l[0]+'</li>').join('');
function score(v){$('#num').textContent=Math.round(v);$('#arc').style.strokeDasharray=v+' 100'}
function lensBtns(list){const b=$('#lensBtns');b.replaceChildren();list.forEach(([t,f,m])=>{const e=document.createElement('button');e.textContent=t;e.className=m?'main':'';e.onclick=f;b.append(e)})}
function openLens(){scanId++;core.closeTray();lens.hidden=false;lens.classList.remove('scan');score(0);chips.replaceChildren();$('#why').textContent='Point at a label and watch Bella read it, line by line.';$('#lensTitle').textContent='Belly Lens';$('#found').textContent='Label found';[...ing.children].forEach(l=>l.className='');lensBtns([['Scan this bottle',scan,1]]);$('#lensTitle').focus({preventScroll:true})}
async function scan(){const id=++scanId,ok=()=>id===scanId&&!lens.hidden;lensBtns([]);chips.replaceChildren();score(0);[...ing.children].forEach(l=>l.className='');lens.classList.remove('scan');void lens.offsetWidth;lens.classList.add('scan');$('#lensTitle').textContent='Reading the label…';$('#why').textContent='';await nap(900);
 for(let i=0;i<label.length;i++){if(!ok())return;const [n,why,flag]=label[i];ing.children[i].className=flag?'look':'on';$('#found').textContent=i+1+' of '+label.length+' read';chime(flag?440:660+i*30);const b=document.createElement('button');b.textContent=n;b.className=flag?'look':'';b.setAttribute('aria-pressed','false');b.onclick=()=>{[...chips.children].forEach(c=>c.setAttribute('aria-pressed',c===b));$('#why').textContent=why};chips.append(b);await nap(290)}
 if(!ok())return;$('#lensTitle').textContent='2 things worth a look';const t0=performance.now();const up=t=>{if(!ok())return;const k=reduce?1:Math.min(1,(t-t0)/900);score(62*(1-(1-Math.max(0,k))**3));if(k<1)requestAnimationFrame(up)};requestAnimationFrame(up);chime(523,659,784);chips.children[5].click();
 lensBtns([['Put it on the shelf',()=>{core.store.shelf=true;core.save();core.refresh();closeLens();say('On the nursery shelf, with its score.')},1],['Scan again',scan]])}
function closeLens(){scanId++;lens.hidden=true;$('#findBtn').focus({preventScroll:true})}
$('#lensBack').onclick=closeLens;
addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!lens.hidden)closeLens();else if(hooks.escape?.())return;else if(!street.hidden)$('#stBack').click();else if(running)$('#quit').click()});
core.refresh();

export {chime,rng,run,look,el,wipe,setLight,face,toys};
export const carrying=v=>{carry=v};
export const sound=()=>soundOn;
export const speakers=()=>{try{audio??=new AudioContext();audio.resume()}catch{}return audio};
export function toggleSound(){try{audio??=new AudioContext();audio.resume();soundOn=!soundOn}catch{}chime(523,659);return soundOn}
export const isRunning=()=>running;
