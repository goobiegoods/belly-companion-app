// The only file that talks to Belly. Three ways to run:
//   ?mode=landing  on meetbelly.com: a visitor plays, then is invited to start a trial
//   ?mode=app      inside app.meetbelly.com: her world saves to her account, lanterns are real
//   (nothing)      on its own: saves on this device
// Messages go only to the page that framed the game, and only when it's on the same site.
import {config} from './config.js';
const q=new URLSearchParams(location.search);export const mode=['landing','app'].includes(q.get('mode'))?q.get('mode'):'solo';export const start=q.get('start')||'';
const framed=(()=>{try{return parent!==self&&!!parent.location.origin&&parent.location.origin===location.origin}catch{return false}})();
const KEY='bellyworld-house-v6',OWNER='bellaverse-owner';export const live={lanterns:false,talk:false};export let hostSeason=null;
const waiting=new Map();let n=0,timer=0,last=null,loaded=mode!=='app';
const post=m=>{if(framed)parent.postMessage({...m,bellaverse:1},location.origin)};
export function request(name,data,ms=6000){if(!framed)return Promise.resolve(null);const id=++n;return new Promise(res=>{const t=setTimeout(()=>{waiting.delete(id);res(null)},ms);waiting.set(id,v=>{clearTimeout(t);res(v)});post({type:'ask',id,name,data})})}
addEventListener('message',e=>{if(!framed||e.source!==parent||e.origin!==location.origin||!e.data?.bellaverse)return;const m=e.data;if(m.type==='answer'&&waiting.has(m.id)){const f=waiting.get(m.id);waiting.delete(m.id);f(m.data??null)}});
export function emit(name,props={}){post({type:'event',name,props})}
export const ready=(async()=>{if(mode!=='app'||!framed)return;const h=await request('load',null,5000);if(!h)return;live.lanterns=!!h.lanterns;live.talk=!!h.talk;if(['pregnant','trying','new','little','me'].includes(h.season))hostSeason=h.season;
 try{const owner=localStorage.getItem(OWNER),mine=JSON.parse(localStorage.getItem(KEY)||'null'),local=owner&&owner!==h.user?null:mine,cloud=h.state&&typeof h.state==='object'?h.state:null;
  // Newest wins. A first sign-in keeps what she did before she had an account. Someone else's data on a shared phone is never mixed in.
  const pick=!cloud?local:!local?cloud:(local.savedAt||0)>(cloud.savedAt||0)?local:cloud;if(pick)localStorage.setItem(KEY,JSON.stringify(pick));else localStorage.removeItem(KEY);if(h.user)localStorage.setItem(OWNER,h.user)}catch{}
 loaded=true})();
export function saved(store){if(mode!=='app'||!loaded)return;last=store;clearTimeout(timer);timer=setTimeout(flush,1500)}
function flush(){if(last){post({type:'save',state:JSON.parse(JSON.stringify(last))});last=null}}
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
/* From the landing page to her new account: only counts travel in the link, never her season or anything she typed. */
export function trial(store){const found=(store.found||[]).join('.'),pals=(store.parade||[]).join('.'),carry='bv='+[(store.lights||[]).length,found,pals].join('~');emit('trial_click',{lights:(store.lights||[]).length});if(framed)post({type:'trial',url:config.trial.url,carry});else location.href=config.trial.url+'#'+carry}
export function talk(){post({type:'talk'})}
