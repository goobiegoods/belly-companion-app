import {discoveries, clueGame, feelings} from './house-content.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,attr='',cl='choice')=>'<button class="'+cl+'" '+attr+'>'+esc(label)+'</button>';
export function renderActivity(el,id,store,api){
 const o=discoveries[id];
 const title=o?.title||'Bella’s little minute',text=o?.text||'Your tiny friend likes being squeezed. Try it.';
 const kind=o?.kind||'squeeze';
 const start=(inside='')=>{el.innerHTML='<h2 class="activityTitle" tabindex="-1">'+esc(title)+'</h2><p class="activityText">'+esc(text)+'</p>'+inside};
 const by=s=>el.querySelector(s),all=s=>[...el.querySelectorAll(s)];
 const finish=(message='A little discovery for your pocket book.')=>{
  api.done(id);let field=by('#result');if(!field){el.insertAdjacentHTML('beforeend','<div id="result" role="status"></div>');field=by('#result')}
  field.className='trayDone';field.textContent=message;
 };
 const footer=(take=true)=>'<div class="softRow">'+(o?.take&&take?btn('Keep this for real life','id="keep"','action'):'')+btn('Back to the house','id="doneBtn"')+'</div>';
 const wire=()=>{if(by('#keep'))by('#keep').onclick=()=>{api.keep(id,o.take);by('#keep').textContent='Saved ✓';by('#keep').disabled=true};if(by('#doneBtn'))by('#doneBtn').onclick=api.close};
 if(kind==='fact'){
  start(footer());wire();api.done(id);
 }else if(kind==='toggle'){
  start('<div class="plantPreview" id="lampArt">✧</div><div class="softRow">'+btn(store.lamp?'Turn the lamp down':'Turn the lamp on','id="toggle"','action')+'</div><div id="result" role="status"></div>'+footer());
  by('#toggle').onclick=()=>{store.lamp=!store.lamp;api.changed();by('#lampArt').textContent=store.lamp?'☀':'✧';by('#toggle').textContent=store.lamp?'Turn the lamp down':'Turn the lamp on';finish(store.lamp?'Look at that warm little light.':'Goodnight, little lamp.')};wire();
 }else if(kind==='pick'||kind==='checkin'){
  const opts=kind==='checkin'?feelings.map(x=>x[0]):o.choices;
  start('<div class="softRow">'+opts.map((s,i)=>btn(s,'data-i="'+i+'" aria-pressed="false"')).join('')+'</div><div id="result" role="status"></div>'+footer(false));
  all('[data-i]').forEach(b=>b.onclick=()=>{all('[data-i]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));let i=+b.dataset.i;if(kind==='checkin'){finish(feelings[i][1]);return}finish('One thing. That is enough.');api.keep(id,opts[i]);by('#result').textContent='Saved in your pocket book: '+opts[i]});wire();
 }else if(kind==='caddy'){
  const items=[['Diaper','▤'],['Fragrance-free wipes','▱'],['Clean mat','▧'],['Loose toys','✿'],['Perfume','♧']];
  start('<div class="kitSlots"><div class="slot" aria-label="Slot one">·</div><div class="slot" aria-label="Slot two">·</div><div class="slot" aria-label="Slot three">·</div></div><div class="softRow">'+items.map(([s,e],i)=>btn(e+' '+s,'data-item="'+i+'" aria-pressed="false"')).join('')+'</div><p class="activityLine" id="result" role="status">Choose the three practical items.</p>'+footer());
  let selected=new Set();all('[data-item]').forEach(b=>b.onclick=()=>{const i=+b.dataset.item;if(i>2){by('#result').textContent='That can stay elsewhere. Look for supplies for the change.';return}selected.has(i)?selected.delete(i):selected.add(i);b.setAttribute('aria-pressed',String(selected.has(i)));let a=[...selected];all('.slot').forEach((slot,j)=>{slot.textContent=items[a[j]]?.[1]||'·';slot.classList.toggle('filled',j<a.length)});if(a.length===3)finish('Caddy ready. Keep supplies in reach before you start.');else{by('#result').className='activityLine';by('#result').textContent=a.length+' of 3 useful items.'}});wire();
 }else if(kind==='clean'){
  start('<div class="softRow">'+btn('Put Bunny in a safe spot','id="safe"','action')+'</div><div class="mat" hidden><button class="paw" aria-label="Wipe paw print 1">✿</button><button class="paw" aria-label="Wipe paw print 2">✿</button><button class="paw" aria-label="Wipe paw print 3">✿</button></div><div id="result" class="activityLine" role="status">Bunny is still on the changing surface.</div>'+footer());
  let left=3,hold=null;const m=by('.mat');const clear=b=>{if(!b||b.hidden)return;b.hidden=true;if(--left===0)finish('All clean. In real life, move baby somewhere safe and supervised first; then clean the surface and wash hands.');else by('#result').textContent=left+' little paw prints to go.'};
  by('#safe').onclick=()=>{by('#safe').hidden=true;m.hidden=false;by('#result').textContent='Bunny is safe and supervised. Now tap or swipe the marks.'};
  all('.paw').forEach(b=>b.onclick=()=>clear(b));m.onpointerdown=e=>{hold=e.pointerId;m.setPointerCapture(hold);clear(e.target.closest('.paw'))};m.onpointermove=e=>{if(hold===e.pointerId)clear(document.elementFromPoint(e.clientX,e.clientY)?.closest('.paw'))};m.onpointerup=m.onpointercancel=m.onlostpointercapture=()=>hold=null;wire();
 }else if(kind==='lunch'){
  const foods=[['Rice','🍚'],['Chickpeas','🫘'],['Cucumber','🥒'],['Lemon','🍋'],['Olive oil','🫒']];
  const selected=new Set(Array.isArray(store.lunch)?store.lunch.filter(v=>foods.some(f=>f[0]===v)):[]);
  start('<div class="bowl" role="img" aria-label="Your lunch bowl"></div><div class="softRow">'+foods.map(([s,e],i)=>btn(e+' '+s,'data-food="'+i+'" aria-pressed="false"')).join('')+'</div><div id="result" class="activityLine" role="status"></div><div class="softRow">'+btn('Save lunch idea','id="saveLunch"','action')+btn('Back to the house','id="doneBtn"')+'</div>');
  const draw=()=>{by('.bowl').textContent=foods.filter(([s])=>selected.has(s)).map(f=>f[1]).join(' ')||'·';by('#saveLunch').disabled=!selected.size;all('[data-food]').forEach(b=>b.setAttribute('aria-pressed',String(selected.has(foods[+b.dataset.food][0]))));by('#result').className='activityLine';by('#result').textContent=[...selected].join(' + ')||'The little bowl is empty.'};draw();
  all('[data-food]').forEach(b=>b.onclick=()=>{const s=foods[+b.dataset.food][0];selected.has(s)?selected.delete(s):selected.add(s);draw()});by('#saveLunch').onclick=()=>{store.lunch=[...selected];api.changed();api.keep(id,store.lunch.join(' + '));finish('Lunch idea saved for tomorrow-you.');};wire();
 }else if(kind==='quiz'){
  let idx=0,answered=false;
  const paint=()=>{if(idx===clueGame.length){start('<p class="trayDone">Bunny tips one ear. You noticed all three clues. No need to decode every wiggle perfectly.</p>'+footer());api.done(id);wire();return}
   const q=clueGame[idx];start('<div class="tiny">Clue '+(idx+1)+' of '+clueGame.length+'</div><p class="activityText" style="margin-top:7px"><span aria-hidden="true" style="font-size:25px;color:#b1756a">'+q.visual+'</span> '+esc(q.say)+'</p><div class="softRow">'+q.options.map((s,i)=>btn(s,'data-q="'+i+'" aria-pressed="false"')).join('')+'</div><div id="result" role="status" class="activityLine"></div>');
   answered=false;all('[data-q]').forEach(b=>b.onclick=()=>{if(answered)return;answered=true;all('[data-q]').forEach(a=>a.disabled=true);b.setAttribute('aria-pressed','true');by('#result').innerHTML='<strong>'+ (+b.dataset.q===q.answer?'You noticed it.':'Here’s the little clue.')+'</strong> '+esc(q.why)+'<div class="softRow">'+btn(idx===clueGame.length-1?'Finish':'Next clue','id="next"','action')+'</div>';by('#next').onclick=()=>{idx++;paint();by('h2')?.focus()}});
  };paint();
 }else if(kind==='garden'){
  start('<div class="plantPreview" id="plant">'+(store.watered?'🌷':'🌱')+'</div><div class="softRow">'+btn('Water the garden','id="water"','action')+'</div><div id="result" role="status"></div>'+footer(false));by('#water').onclick=()=>{store.watered=true;api.changed();by('#plant').textContent='🌷';finish('A little flower wakes up. It will be here when you return.')};wire();
 }else{
  start('<button class="squeeze" id="squeeze" aria-label="Squeeze '+(id==='cloud'?'cloud':'Bella')+'">'+(id==='cloud'?'☁':'· ·')+'</button><div id="result" role="status" class="activityLine">Press, hold, let go.</div>'+footer(false));
  let n=0,b=by('#squeeze'),pressed=false;b.onpointerdown=e=>{pressed=true;b.setPointerCapture(e.pointerId);b.classList.add('active')};b.onpointerup=e=>{if(!pressed)return;pressed=false;b.classList.remove('active');finish(++n===1?'A tiny happy wiggle.':n%2===0?'Bella puffed back up.':'Again? Bella has time.')};b.onpointercancel=()=>{pressed=false;b.classList.remove('active')};b.onclick=e=>{if(e.detail===0){b.classList.add('active');setTimeout(()=>b.classList.remove('active'),150);finish('A tiny happy wiggle.')}};
  wire();
 }
}
export function escape(s){return esc(s)}
