// What happens when you touch things in the house. No panels: it either happens right there, or Bella offers one good thing.
import {core} from './house.js';
import {objects} from './house-map.js';
import {chime,el,run} from './verse.js';
import {type} from './typing.js';
import {words} from './calm-content.js';
const $=s=>document.querySelector(s),{hooks,reduce}=core,peek=$('#peek');let id=0,wi=Math.floor(Math.random()*words.length),timer=0;
const at=k=>objects.find(o=>o.id===k);
function hide(){id++;peek.hidden=true;clearTimeout(timer)}
function offer(line,btns=[],ms=0){const me=++id;clearTimeout(timer);$('#nudge').hidden=true;peek.hidden=false;$('#toast').classList.remove('show');$('#pkRead').textContent=line;const Q=$('#pkLine');Q.style.minHeight='';Q.textContent=line;Q.style.minHeight=Q.offsetHeight+'px';type($('#pkLine'),line,{alive:()=>me===id,cps:44});const B=$('#pkBtns');B.replaceChildren();btns.forEach(([t,f,m])=>{const b=document.createElement('button');b.textContent=t;b.className=m?'main':'';b.onclick=()=>{hide();f?.()};B.append(b)});if(!btns.length||ms)timer=setTimeout(()=>{if(me===id)hide()},ms||3800+line.length*30)}
const go=(line,t,f)=>offer(line,[[t,f,1],['Not now']]);
function bits(x,y,n,cls,spread,up){if(reduce)n=Math.min(n,3);for(let i=0;i<n;i++){const e=el('bitty '+cls,x+(Math.random()-.5)*36,y+(Math.random()-.5)*20);const dx=(Math.random()-.5)*spread,dy=-Math.random()*up,s=.6+Math.random()*.8;e.animate?.([{transform:'translate(-50%,-50%) scale('+s*.3+')',opacity:0},{transform:'translate(calc(-50% + '+dx*.6+'px),calc(-50% + '+dy+'px)) scale('+s+') rotate('+dx+'deg)',opacity:1,offset:.35},{transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+(dy*.4+40)+'px)) scale('+s+') rotate('+dx*3+'deg)',opacity:0}],{duration:1500+Math.random()*1100,easing:'ease-out',fill:'both'});setTimeout(()=>e.remove(),2700)}}
const hop=()=>{if(!reduce)$('#glow .body').animate([{transform:'none'},{transform:'translateY(-26px) scale(.93,1.09)'},{transform:'scale(1.15,.84)'},{transform:'none'}],{duration:620,easing:'ease-out'})};
let squish=0;
const does={
 lamp(){const s=core.store;s.lamp=!s.lamp;core.save();core.refresh();chime(...(s.lamp?[523,784]:[392,262]));offer(s.lamp?'There. Cozy.':'Lights out.')},
 cloud(){const o=at('cloud');bits(o.x,o.y+30,16,'fluff',240,150);hop();chime([392,440,523,587][squish%4]);offer(['Fwump.','Again. Again.','This pillow has heard everything.','Okay, one more.'][squish++%4])},
 sink(){const o=at('sink');bits(o.x,o.y,20,'suds2',190,170);chime(784,988,1175);offer('Bubbles. The best part of washing up.')},
 garden(){const s=core.store,o=at('garden');s.blooms=Math.min(24,(s.blooms||0)+2);s.watered=true;core.save();core.refresh();bits(o.x-40,o.y-60,14,'drip',120,30);chime(523,659,784);offer(s.blooms>=24?'It’s a whole garden now. You grew that.':'Look, two new flowers.')},
 bunny(){const o=at('bunny');bits(o.x,o.y-50,7,'heart',110,110);chime(659,784);go('Bunny’s good at this. Want to practice reading baby’s signals?','Show me',()=>hooks.playShow('cues'))},
 glow(){hop();bits(core.player.x,core.player.y-20,6,'heart',120,90);chime(587,784);offer(words[wi++%words.length])},
 lunch(){go('Ooh, lunch jars. I’ll cook, you watch. Or cook with me.','Make lunch with Bella',()=>hooks.cook('jar'))},
 fridge(){go('I’m seeing oats, peanut butter and chocolate chips. You know what that means.','Make snack bites',()=>hooks.cook('bites'))},
 mug(){offer('Have you had any water today, mama?',[['Just did',()=>{hooks.logOne('water');chime(784,988);offer('That’s my girl. I wrote it down.')},1],['Going now']])},
 table(){go('Sit with me a minute. This one’s about you, not the baby.','Okay, one minute',()=>hooks.playShow('you'))},
 caddy(){go('Five minutes now saves you at 3am. Want to see my trick?','Show me the reset',()=>hooks.playShow('reset'))},
 linen(){go('This basket’s perfect for packing. Should we do the hospital bag?','Pack it with me',()=>hooks.playShow('bag'))},
 mat(){go('Pip needs a change around here about nine times a day. Want a turn?','Play the 3am run',run)},
 crib(){go('Putting down a sleeping baby is an art. I’ve got moves.','Show me the slow goodnight',()=>hooks.playShow('goodnight'))},
 chair(){go('Best seat in the house. Let’s just breathe for a minute.','Breathe with Bella',()=>hooks.calm('cave'))},
 coffee(){offer(words[wi++%words.length],[['Another one',()=>does.coffee(),1],['Rake some sand',()=>hooks.calm('zen')],['Close']])},
 window(){go('There are lights on out there. You’re not the only one up.','See who’s awake',()=>$('#streetBtn').click())},
 bookcase(){go('Every story in here is short. I know what your evenings are like.','Pick something to watch',()=>hooks.show())},
 notebook(){go('I’ve been keeping track, so you don’t have to.','Open the baby log',()=>hooks.notes())},
 firstaid(){go('Is there something you keep meaning to ask at the next visit?','Save my question',()=>hooks.saveQuestion())},
 apothecary(){go('Smells like chamomile in here. Want to look around?','Browse the shelf',()=>hooks.shop())}
};
const prevOpen=hooks.open;hooks.open=k=>{if(prevOpen(k))return true;if(!does[k])return false;does[k]();return true};
hooks.refresh.push(()=>{const d=$('#decor'),n=core.store.blooms||0,o=at('garden');for(let i=0;i<n;i++){const f=document.createElement('i');f.className='bloom b'+i%4;f.style.cssText='left:'+(o.x-96+i*53%150)+'px;top:'+(o.y-92+i*37%112)+'px';d.append(f)}});
for(const b of['#runBtn','#watchBtn','#outBtn','#calmBtn','#notesBtn','#streetBtn','#mapBtn'])$(b).addEventListener('click',hide);
for(const t of['pointerdown','click'])$('#viewport').addEventListener(t,()=>{if(!peek.hidden)hide()},true);
const prevEsc=hooks.escape;hooks.escape=()=>{if(!peek.hidden){hide();return true}return prevEsc?.()};
core.refresh();
hooks.offer=offer;
