// Bella on autopilot: she plays, you watch. Reuses the house, its pathfinding and its light.
import {core} from './house.js';
import {chime,look,el,wipe,setLight,toys,carrying,run,isRunning} from './verse.js';
import {nudgeOff} from './village.js';
import {episodes} from './show-content.js';
import {type} from './typing.js';
const $=s=>document.querySelector(s),app=$('#app'),show=$('#show'),line=$('#shLine'),ticks=$('#shTicks'),{hooks,reduce}=core;
let on=false,paused=false,arrive=null,typing=null,tapped=false,token=0,steps=[];
const prevOpen=hooks.open,prevBusy=hooks.busy,prevEsc=hooks.escape;
hooks.open=id=>{if(on){arrive?.();return true}return prevOpen(id)};hooks.busy=()=>on||prevBusy?.();
hooks.escape=()=>{if(!show.hidden){stop();return true}return prevEsc?.()};
const guard=id=>{if(id!==token)throw'stop'};
const wait=(ms,id)=>new Promise((res,rej)=>{let left=ms,last=performance.now();const f=t=>{if(id!==token){rej('stop');return}if(!paused)left-=t-last;last=t;if(tapped){tapped=false;left=0}left<=0?res():requestAnimationFrame(f)};requestAnimationFrame(f)});
const ops={
 async say(id,text){$('#shRead').textContent=text;tapped=false;let n=0;typing=type(line,text,{alive:()=>id===token,paused:()=>paused,tick:()=>{if(++n%2)chime(420+Math.random()*90)}});line.classList.add('typing');await typing.done;line.classList.remove('typing');guard(id);tapped=false;await wait(1100+text.length*26,id)},
 async walk(id,obj){line.textContent='';core.frame(null);core.lock(false);await new Promise((res,rej)=>{let still=0,tries=0,lx=0,ly=0;const t=setInterval(()=>{if(id!==token){clearInterval(t);rej('stop');return}const p=core.player;still=Math.hypot(p.x-lx,p.y-ly)<1?still+1:0;lx=p.x;ly=p.y;if(still>7){still=0;if(++tries>3){clearInterval(t);res()}else core.walkToObject(obj)}},120);arrive=()=>{clearInterval(t);res()};core.walkToObject(obj)});arrive=null;core.lock(true)},
 cam(id,x,y,w,h){core.frame({x,y,w,h});return wait(500,id)},
 tick(id,t){steps.push(t);const li=document.createElement('li');li.textContent=t;ticks.append(li);chime(659,784);return wait(350,id)},
 async night(id){line.textContent='';setLight('night');await wait(1500,id)},
 lamp(){core.store.lamp=true;core.refresh();chime(523,659,988)},
 hop(id){if(!reduce)$('#glow .body').animate([{transform:'none'},{transform:'translateY(-34px) scale(.92,1.1)'},{transform:'scale(1.16,.82)'},{transform:'translateY(-18px)'},{transform:'none'}],{duration:900,easing:'ease-out'});chime(523,659,784,1046);return wait(1000,id)},
 carry(){look('sleep');carrying(true);core.redraw()},fuss(){look('fuss',252,258)},pip(id,s){look(s,252,256);chime(523)},
 toys(){for(const[,x,y,a]of toys)el('toy',x,y,'div','<svg viewBox="0 0 64 50">'+a+'</svg>')},
 async toss(id){line.textContent='';for(const[i,b]of[...document.querySelectorAll('.toy')].entries()){b.classList.add('out');b.style.left=parseFloat(b.style.left)+(i?170:-20)+'px';b.style.top='470px';chime(500+i*90);await wait(420,id)}},
 lay(){look('sleep',252,256);chime(392,330)},
 breathe(id){const h=el('halo',252,256);h.style.setProperty('--p',100);if(!reduce)h.animate([{scale:.8,opacity:.2},{scale:1.15,opacity:.9},{scale:.8,opacity:.2}],{duration:3400,iterations:3});return wait(600,id)}};
function clean(){wipe();look('sleep');carrying(false);$('#pip').hidden=true}
async function play(n){
 if(isRunning())return;const id=++token,e=episodes[n];core.closeTray();nudgeOff();$('#street').hidden=$('#village').hidden=true;clean();on=true;paused=false;steps=[];app.classList.add('show');show.hidden=false;show.dataset.state='play';$('#shEnd').hidden=true;ticks.replaceChildren();line.textContent='';$('#shPause').textContent='Pause';core.lock(true);core.inset(110);setLight(e.light);
 const T=$('#shTitle');T.innerHTML='<small>Bella shows you</small><b></b>';T.lastChild.textContent=e.title;T.className='in';$('#shPause').focus({preventScroll:true});
 try{core.frame({x:e.script[0][1]>200?e.script[0][1]:760,y:480,w:900,h:620});await wait(2400,id);T.className='';for(let i=0;i<e.script.length;i++){guard(id);$('#shProg i').style.width=(i+1)/e.script.length*100+'%';const[o,...a]=e.script[i];await ops[o](id,...a);guard(id)}ending(n,e)}
 catch(x){if(x!=='stop')console.error(x)}}
function ending(n,e){hooks.light?.('watch');line.textContent='';$('#shRead').textContent='';show.dataset.state='end';core.frame(null);const E=$('#shEnd'),next=(n+1)%episodes.length;E.hidden=false;E.innerHTML='<h2 tabindex="-1"></h2><ul></ul><div></div>';E.querySelector('h2').textContent=e.title;steps.forEach(s=>{const l=document.createElement('li');l.textContent=s;E.querySelector('ul').append(l)});
 E.style.pointerEvents='none';setTimeout(()=>E.style.pointerEvents='',900);
 [['Next: '+episodes[next].title,()=>play(next),1],['My turn to play',()=>{stop();run()}],['All episodes',menu]].forEach(([t,f,m])=>{const b=document.createElement('button');b.textContent=t;b.className=m?'main':'';b.onclick=f;E.lastChild.append(b)});E.querySelector('h2').focus({preventScroll:true});chime(523,659,784)}
function menu(){token++;on=false;clean();core.closeTray();nudgeOff();app.classList.add('show');show.hidden=false;show.dataset.state='menu';core.lock(true);core.inset(0);core.frame(null);line.textContent='';ticks.replaceChildren();$('#shTitle').className='';const E=$('#shEnd');E.hidden=false;E.style.pointerEvents="";E.innerHTML='<h2 tabindex="-1">Put your feet up. Bella’s got this one.</h2><h3>Cook with Bella</h3><div class="cooks"></div><h3>Little lessons</h3><div class="eps"></div>';hooks.cookMenu?.(E.querySelector('.cooks'));
 episodes.forEach((e,i)=>{const b=document.createElement('button');b.innerHTML='<i aria-hidden="true"></i><span><b></b><small></small></span>';b.querySelector('b').textContent=e.title;b.querySelector('small').textContent=e.blurb;b.onclick=()=>play(i);E.lastChild.append(b)});E.querySelector('h2').focus({preventScroll:true})}
function stop(){token++;on=false;arrive=null;clean();show.hidden=true;app.classList.remove('show');core.lock(false);core.frame(null);core.inset(0);core.save();$('#watchBtn').focus({preventScroll:true})}
$('#watchBtn').onclick=menu;$('#shClose').onclick=stop;$('#shPause').onclick=()=>{paused=!paused;$('#shPause').textContent=paused?'Play':'Pause'};
show.addEventListener('click',e=>{if(show.dataset.state!=='play'||e.target.closest('button'))return;if(paused){$('#shPause').click();return}if(typing?.on)typing.skip();else tapped=true});
hooks.show=menu;
hooks.stopShow=stop;
hooks.playShow=id=>play(Math.max(0,episodes.findIndex(e=>e.id===id)));
