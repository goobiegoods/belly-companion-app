// On the landing page only: after she's had a real taste, one warm invitation to keep it.
import {core} from './house.js';
import {mode,trial,emit} from './bridge.js';
import {config} from './config.js';
const $=s=>document.querySelector(s),{hooks}=core,gate=$('#gate');
if(mode==='landing'){document.documentElement.classList.add('teaser');let played=0,next=config.teaserSeconds,pending=false;
 const keep=document.createElement('button');const n=()=>(core.store.lights||[]).length,quiet=()=>$('#calm').dataset.state!=='go'||$('#calm').hidden;
 function invite(why){pending=false;gate.hidden=false;next=played+240;const c=n();$('#gTitle').textContent=why||(c>1?'Keep your '+c+' lights.':'Want to stay?');$('#gText').textContent='Bella’s here every night, with your world saved right where you left it. '+config.trial.terms;$('#gGo').textContent=config.trial.button;$('#gTitle').focus({preventScroll:true});emit('invite_seen',{seconds:played,lights:c})}
 $('#gGo').onclick=()=>trial(core.store);$('#gStay').onclick=()=>{gate.hidden=true;emit('invite_later')};
 setInterval(()=>{if(document.hidden||!core.started||!gate.hidden)return;played++;if(played>20)keep.hidden=false;if(played>=next)pending=true;/* never interrupt a breath, a recipe or an episode */if(pending&&quiet()&&$('#cook').hidden&&$('#show').hidden&&!document.querySelector('#app.running'))invite()},1000);
 keep.id='keepBtn';keep.hidden=true;keep.textContent=config.trial.button;keep.onclick=()=>invite();$('#app').append(keep);
 const prev=hooks.escape;hooks.escape=()=>{if(!gate.hidden){$('#gStay').click();return true}return prev?.()};
}
import {live,request} from './bridge.js';
import {notes} from './walk-content.js';
hooks.live=live;hooks.sendLantern=i=>{if(live.lanterns)request('lantern:send',{line:i})};
hooks.nextLantern=async()=>{if(!live.lanterns)return null;const r=await request('lantern:next');if(!r||!Number.isInteger(r.line)||!(r.line in notes))return null;const m=Math.round((Date.now()-Date.parse(r.at))/6e4);return{text:notes[r.line],when:!Number.isFinite(m)||m<2?'just now':m<60?m+' minutes ago':m<120?'an hour ago':m<1440?Math.round(m/60)+' hours ago':'last night'}};
hooks.awake=async()=>live.lanterns?+(await request('awake'))||0:0;
