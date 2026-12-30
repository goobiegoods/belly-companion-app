// Her season, and one good suggestion at a time. Everything else can wait in the dock.
import {core} from './house.js';
import {start,live,hostSeason,talk,emit} from './bridge.js';
import {isRunning} from './verse.js';
const $=s=>document.querySelector(s),{hooks}=core;
export const seasons={pregnant:'Pregnant',trying:'Trying',new:'Just had baby',little:'Little ones',me:'Just me tonight'};
if(hostSeason){core.store.season=hostSeason;core.save()}
export const season=()=>core.store.season in seasons?core.store.season:null;
const hour=()=>new Date().getHours(),night=()=>hour()>=21||hour()<5,morning=()=>hour()>=5&&hour()<11,clock=()=>new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const out=()=>hooks.walk(),calm=id=>()=>hooks.calm(id),cook=id=>()=>hooks.cook(id),watch=id=>()=>hooks.playShow(id);
const ideas={
 pregnant:[[night,()=>'Can’t get comfortable? Let’s just float for a few minutes.','Float with me',calm('tide')],[()=>1,()=>'Is baby moving right now? I’ll count with you.','Count kicks',()=>hooks.bump('kicks')],[()=>1,()=>'Want to practice riding a wave? It’s good to know the feeling early.','Practice a contraction',calm('wave')],[()=>1,()=>'Let’s get that hospital bag off your mind.','Pack it with me',watch('bag')],[morning,()=>'Breakfast for two. One pot, ten minutes.','Make golden oats',cook('oats')]],
 trying:[[()=>1,()=>'No charts, no counting. Just come outside.','Go outside',out],[()=>1,()=>'Your shoulders are up by your ears. I can tell.','Soften with me',calm('petals')],[()=>1,()=>'I picked some kind words for you.','Pick one',calm('zen')],[()=>1,()=>'Let’s make something warm.','Cook soup with me',cook('soup')]],
 new:[[()=>night()||hour()<7,()=>'It’s '+clock()+'. Is your little one up too? I’ll keep track.','Yes, baby’s up',()=>{hooks.logOne('up');hooks.notes()}],[()=>1,()=>'When did you last eat? This one takes five minutes.','Make an egg wrap',cook('wrap')],[()=>1,()=>'Got a sleepy baby on you? Hum with me. They’ll feel it.','Hum together',calm('hum')],[()=>1,()=>'Babies say a lot before they cry. Want to see?','Show me the signals',watch('cues')],[()=>!night(),()=>'Five minutes now, and tonight gets easier.','Set up for tonight',watch('reset')]],
 little:[[()=>1,()=>'Five minutes that are only yours. Go.','Go outside',out],[()=>1,()=>'One-hand snacks for you, and maybe tiny hands too.','Make snack bites',cook('bites')],[()=>1,()=>'This one’s about you, not the kids.','One minute for me',watch('you')],[()=>1,()=>'Lunch for today and tomorrow, done in fifteen.','Make lunch jars',cook('jar')]],
 me:[[()=>1,()=>'Nothing to do and nowhere to be. Walk with me?','Go outside',out],[()=>1,()=>'Let’s light some candles, one breath at a time.','Light the candles',calm('candles')],[()=>1,()=>'The sand’s fresh. Want to make some lines in it?','Rake the sand',calm('zen')]]};
let turn=0;
const busy=()=>['#tray','#walk','#calm','#zen','#cook','#show','#shop','#village','#street','#lens','#notes','#jar','#bump','#gate'].some(s=>!$(s).hidden)||isRunning();
function suggest(first){if(busy())return;const L=hooks.babyLive?.();if(first&&L){hooks.offer('Still up, mama? Baby’s been awake since '+new Date(L).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'.',[['Open the baby log',()=>hooks.notes(),1],['Not now']]);return}
 if(!season()){choose();return}const list=ideas[season()].filter(i=>i[0]());if(first)turn=(core.store.visits||0)%list.length;const i=list[turn++%list.length];hooks.offer(i[1](),[[i[2],i[3],1],['Something else',()=>suggest()]]);emit('suggestion',{action:i[2]})}
function choose(after){hooks.offer('Where are you right now? I’ll make this place fit.',Object.entries(seasons).map(([k,t])=>[t,()=>{core.store.season=k;core.save();dock();after?after():suggest()}]))}
function dock(){const s=season(),b=$('#notesBtn'),set=(t,l,f)=>{b.lastChild.textContent=t;b.onclick=f;b.dataset.for=l};if(s==='pregnant')set('My log','bump',()=>hooks.bump());else if(s==='trying'||s==='me')set('My jar','jar',()=>hooks.jar());else set('Baby log','log',()=>hooks.notes())}
hooks.season=k=>{if(k in seasons){core.store.season=k;core.save();dock()}};hooks.suggest=suggest;
const prevMap=hooks.map;hooks.map=()=>{prevMap?.();const row=$('#soundBtn').parentNode,add=(t,f)=>{const b=document.createElement('button');b.className='choice';b.textContent=t;b.onclick=()=>{core.closeTray();f()};row.append(b)};add('Change my season',()=>choose());add(season()==='pregnant'?'Baby log':'Kicks and contractions',()=>season()==='pregnant'?hooks.notes():hooks.bump());if(live.talk)add('Talk to Bella',talk)};
dock();if(core.started){core.store.visits=(core.store.visits||0)+1;core.save();if(!start)setTimeout(()=>suggest(true),1300)}
