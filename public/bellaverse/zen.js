// The zen garden. The sand is a real height field: the rake carves it, stones ripple it, and Bella can write in it.
import {core} from './house.js';
import {chime,rng,speakers,sound,toggleSound} from './verse.js';
import {nudgeOff} from './village.js';
import {orb,glowS} from './walk.js';
import {words} from './calm-content.js';
import {type} from './typing.js';
const $=s=>document.querySelector(s),{hooks,reduce}=core,TAU=6.2832,box=$('#zen'),cv=$('#zc'),g=cv.getContext('2d'),dock=$('#zTools'),clamp=(v,a,b)=>v<a?a:v>b?b:v,ease=k=>1-(1-k)**3;
const bella=['#ffeeb4','#fbc04f','#ec6a30'];
/* w: drawn width, a: where it touches the ground, r: where its first ripple starts */
const kinds={stone:{n:'Stone',w:98,a:.58,r:38},lotus:{n:'Lotus',w:126,a:.53,r:58},moss:{n:'Bonsai',w:134,a:.74,r:36},light:{n:'Lantern',w:122,a:.75,r:31}};
const art={};for(const k of['stone0','stone1','stone2','lotus','moss','light']){const i=new Image;i.src='./art/z-'+k+'.webp';art[k]=i}
const pic=q=>art[q.k==='stone'?'stone'+(q.v||0):q.k];

/* ---------- sand ---------- */
let W=0,H=0,D=1,S=1,U=1,fw=0,fh=0,F,B,C,M,G,img,px,sc,sx,vig=null,items=[],log=[],T=0,last=0,parts=[],rings=[];
const TINE=11,HALF=32,GAP=13;
const LUT=new Uint32Array(512*3);/* light (512 steps) x depth (3 bands) */
for(let d=0;d<3;d++)for(let i=0;i<512;i++){const l=(i-256)/256,k=[1,.86,.7][d],u=Math.max(0,l),v=Math.max(0,-l);LUT[d*512+i]=0xff000000|clamp((166-v*62+u*88)*(k+.1*(1-k)),0,255)<<16|clamp((169-v*92+u*84)*k,0,255)<<8|clamp((205-v*98+u*50)*k,0,255)}
const wave=new Float32Array(1024);for(let i=0;i<1024;i++)wave[i]=1-Math.pow(.5+.5*Math.cos(i/1024*TAU),1.35);
const prof=u=>wave[((u-Math.floor(u))*1024)|0];
function setup(){W=box.clientWidth;H=box.clientHeight;D=Math.min(2,devicePixelRatio||1);S=Math.min(D,1.5,Math.sqrt(950000/(W*H)));U=clamp(Math.min(W,H)/430,.92,1.4);cv.width=W*D;cv.height=H*D;fw=Math.ceil(W*S);fh=Math.ceil(H*S);const n=fw*fh;F=new Float32Array(n);B=new Float32Array(n);C=new Float32Array(n);M=new Uint8Array(n);G=new Int8Array(n);sc=document.createElement('canvas');sc.width=fw;sc.height=fh;sx=sc.getContext('2d');img=sx.createImageData(fw,fh);px=new Uint32Array(img.data.buffer);
 const R=rng(8);for(let y=0,i=0;y<fh;y++)for(let x=0;x<fw;x++,i++){const X=x/S,Y=y/S;B[i]=prof((Y+Math.sin(X*.0085+Y*.004)*15+Math.sin(X*.021+1)*3)/GAP);G[i]=(R()+R()-1)*30}
 vig=document.createElement('canvas');vig.width=W/2;vig.height=H/2;const v=vig.getContext('2d');v.scale(.5,.5);let f=v.createRadialGradient(W*.5,H*.42,30,W*.5,H*.46,Math.hypot(W,H)*.62);f.addColorStop(0,'#5a2f6a12');f.addColorStop(.45,'#4a2a6a44');f.addColorStop(1,'#1b0f38e6');v.fillStyle=f;v.fillRect(0,0,W,H)}
/* put the sand and every ripple together inside a rectangle, then light it from the upper left */
function shade(x0,y0,x1,y1){x0=clamp(x0*S|0,0,fw);y0=clamp(y0*S|0,0,fh);x1=clamp(Math.ceil(x1*S),0,fw);y1=clamp(Math.ceil(y1*S),0,fh);if(x1<=x0||y1<=y0)return;const a=Math.max(0,x0-1),b=Math.max(0,y0-1),c=Math.min(fw,x1+1),d=Math.min(fh,y1+1);
 for(let y=b;y<d;y++)C.set(F.subarray(y*fw+a,y*fw+c),y*fw+a);
 const near=[];for(const q of items){if(q.r<=.01)continue;const o=reach(q);if(q.x+o<x0/S||q.x-o>x1/S||q.y+o*.72<y0/S||q.y-o*.72>y1/S)continue;near.push([q.x,q.y+3,kinds[q.k].r*q.s*U,o])}
 if(near.length)for(let y=b;y<d;y++)for(let x=a,i=y*fw+a;x<c;x++,i++){if(M[i])continue;let best=1e9,o=0;for(const n of near){const dx=x/S-n[0],dy=(y/S-n[1])*1.42,l=Math.sqrt(dx*dx+dy*dy);if(l<n[3]&&l-n[2]<best){best=l-n[2];o=n[3]-l}}if(o>0){const h=best<0?.8:prof(best/GAP+.5),w=o<7?o/7:1;C[i]=h*w+C[i]*(1-w)}}
 const K=128*S*1.18;for(let y=y0;y<y1;y++){const up=y>0?-fw:0,dn=y<fh-1?fw:0;for(let x=x0,i=y*fw+x0;x<x1;x++,i++){const h=C[i],l=((x<fw-1?C[i+1]:h)-(x>0?C[i-1]:h))*.55+(C[i+dn]-C[i+up])*.85,e=clamp(256+l*K+G[i]+(h-.62)*34|0,0,511);px[i]=LUT[(h<-.42?1024:h<-.12?512:0)+e]}}
 sx.putImageData(img,0,0,x0,y0,x1-x0,y1-y0)}
const reach=q=>(kinds[q.k].r*q.s*U+GAP*5.1)*q.r,around=(q,p=8)=>{const o=kinds[q.k].r*q.s*U+GAP*5.1+p;shade(q.x-o,q.y-o*.76,q.x+o,q.y+o*.76)};
/* one short piece of a rake stroke. Its two ends share a normal with the pieces beside it, so curves have no seams. */
function carve(p,t,q,u,amt,soft){const m=HALF*U+2,x0=clamp((Math.min(p.x,q.x)-m)*S|0,0,fw),x1=clamp((Math.max(p.x,q.x)+m)*S|0,0,fw),y0=clamp((Math.min(p.y,q.y)-m)*S|0,0,fh),y1=clamp((Math.max(p.y,q.y)+m)*S|0,0,fh),R=HALF*U,tw=TINE*U;
 for(let y=y0;y<y1;y++)for(let x=x0,i=y*fw+x0;x<x1;x++,i++){const X=x/S,Y=y/S,a=(X-p.x)*t.x+(Y-p.y)*t.y;if(a<-.7)continue;const b=(X-q.x)*u.x+(Y-q.y)*u.y;if(b>.7)continue;const k=clamp(a/(a-b||1),0,1),nx=-(t.y+(u.y-t.y)*k),ny=t.x+(u.x-t.x)*k,d=(X-p.x-(q.x-p.x)*k)*nx+(Y-p.y-(q.y-p.y)*k)*ny,e=Math.abs(d);if(e>R)continue;const w=(e>R-6*U?(R-e)/(6*U):1)*amt,h=e>R-7*U?1.12:prof(d/tw);F[i]+=(h-F[i])*w;if(!soft&&w>.4)M[i]=1}}
/* a smooth curve between two rake positions */
function curve(p,t,q,u,amt,soft){const L=Math.hypot(q.x-p.x,q.y-p.y),n=Math.max(1,Math.ceil(L/7));let a=p,at=t;for(let i=1;i<=n;i++){const k=i/n,k2=k*k,k3=k2*k,h1=2*k3-3*k2+1,h2=k3-2*k2+k,h3=3*k2-2*k3,h4=k3-k2,b={x:h1*p.x+h2*L*t.x+h3*q.x+h4*L*u.x,y:h1*p.y+h2*L*t.y+h3*q.y+h4*L*u.y};let bx=t.x+(u.x-t.x)*k,by=t.y+(u.y-t.y)*k,bl=Math.hypot(bx,by)||1;const bt={x:bx/bl,y:by/bl};carve(a,at,b,bt,amt,soft);a=b;at=bt}}

/* ---------- the rake, and Bella who pulls it ---------- */
let rk=null,held=null,auto=null,pen=null,sweep=null,out=0,raked=0,quietAt=0;
const norm=(x,y)=>{const l=Math.hypot(x,y)||1;return{x:x/l,y:y/l}};
function begin(x,y,soft){rk={x,y,tx:x,ty:y,t:null,len:0,soft,down:true,v:0,pts:[[x,y]],in:0}}
function pull(dt){const r=rk;if(!r)return;r.in=Math.min(1,r.in+dt*5);const k=1-Math.exp(-dt*(r.soft?30:13)),nx=r.x+(r.tx-r.x)*k,ny=r.y+(r.ty-r.y)*k,l=Math.hypot(nx-r.x,ny-r.y);r.v+=(l/Math.max(dt,.004)-r.v)*.25;
 if(l>.9){const dir=norm(nx-r.x,ny-r.y);if(!r.t)r.t=dir;const m=1-Math.exp(-l/16),u=norm(r.t.x+(dir.x-r.t.x)*m+1e-4,r.t.y+(dir.y-r.t.y)*m),a={x:r.x,y:r.y},b={x:nx,y:ny};r.len+=l;curve(a,r.t,b,u,Math.min(1,r.len/16),r.soft&&!r.cut);const o=HALF*U+l+4;shade(Math.min(a.x,b.x)-o,Math.min(a.y,b.y)-o,Math.max(a.x,b.x)+o,Math.max(a.y,b.y)+o);r.t=u;r.x=nx;r.y=ny;const e=r.pts[r.pts.length-1];if(Math.hypot(e[0]-nx,e[1]-ny)>9)r.pts.push([nx,ny]);if(!reduce&&parts.length<90)for(let i=0;i<2;i++){const s=(Math.random()*2-1)*28*U;parts.push({x:nx-u.y*s,y:ny+u.x*s,vx:u.x*30+Math.random()*30-15,vy:u.y*30-26-Math.random()*26,g:170,l:.45,s:1+Math.random()*1.300,c:Math.random()<.5?'#ffe9cf':'#c79c94'})}
  if(!r.soft){raked+=l;if(raked>2600){raked=-1e9;hooks.light?.('you')}}out+=l;if(out>170){out=0;chime([262,294,330,392,440,392,330,294][note++%8])}}
 if(!r.down&&Math.hypot(r.tx-r.x,r.ty-r.y)<1.5)lay()}
let note=0;
function lay(){const r=rk;if(!r)return;rk=null;rest={x:r.x,y:r.y,t:r.t||{x:1,y:0},o:1};if(r.pts.length>2){log.push({k:'r',a:r.soft&&!r.cut?1:0,p:r.pts.flatMap(p=>[Math.round(p[0]/W*1000),Math.round(p[1]/H*1000)])});trim();if(!r.soft)keep()}}
let rest=null;
function trim(){let n=0;for(let i=log.length-1;i>=0;i--){n+=log[i].p?.length||20;if(n>3600){log=log.slice(i+1);break}}}
function redo(){/* her garden, as she left it */for(const e of log){if(e.k==='w'){const w=lines(e.t,e.y*H);if(w)for(let i=0;i<w.L.length;i++)ink(w,i,0,w.w);continue}const P=[];for(let i=0;i+1<e.p.length;i+=2)P.push({x:e.p[i]/1000*W,y:e.p[i+1]/1000*H});let t=norm(P[1].x-P[0].x,P[1].y-P[0].y),len=0;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],c=P[i+1]||b,u=norm(c.x-a.x,c.y-a.y);len+=Math.hypot(b.x-a.x,b.y-a.y);curve(a,t,b,u,Math.min(1,len/16),e.a);t=u}}}

/* ---------- writing in the sand ---------- */
function lines(t,y){const c=document.createElement('canvas'),q=c.getContext('2d');let f=clamp(W*.115,38,66),L;for(;f>22;f-=2){q.font='italic 500 '+f+'px Fraunces,Georgia,serif';L=[''];for(const w of t.split(' ')){const k=(L[L.length-1]+' '+w).trim();if(q.measureText(k).width>Math.min(W*.8,560)&&L[L.length-1])L.push(w);else L[L.length-1]=k}if(L.length<=3)break}
 const w=Math.ceil(Math.max(...L.map(l=>q.measureText(l).width))+70),lh=f*1.18,h=Math.ceil(lh*L.length+34);c.width=w*S;c.height=h*S;const p=c.getContext('2d',{willReadFrequently:true});p.scale(S,S);p.font='italic 500 '+f+'px Fraunces,Georgia,serif';p.textAlign='center';p.textBaseline='middle';p.fillStyle=p.strokeStyle='#000';p.lineJoin='round';p.filter='blur(.7px)';L.forEach((l,i)=>{p.lineWidth=2.1;p.strokeText(l,w/2,17+lh*(i+.5));p.fillText(l,w/2,17+lh*(i+.5))});
 return{t,L,lh,w,h,x:(W-w)/2,y:clamp(y-h/2,70,H-h-150),cw:c.width,ch:c.height,A:p.getImageData(0,0,c.width,c.height).data,f}}
/* carve line i of the words between two x positions, smoothing the sand under them */
function ink(w,i,a,b){const ox=w.x*S|0,oy=w.y*S|0,y0=i?(17+w.lh*i)*S|0:0,y1=i===w.L.length-1?w.ch:(17+w.lh*(i+1))*S|0,e=15*S;for(let y=y0;y<y1;y++){const Y=y+oy;if(Y<0||Y>=fh)continue;for(let x=Math.max(0,a*S|0);x<Math.min(w.cw,b*S);x++){const X=x+ox;if(X<0||X>=fw)continue;const j=Y*fw+X,edge=Math.min(1,Math.min(x,w.cw-x,y,w.ch-y)/e),al=w.A[(y*w.cw+x)*4+3]/255;F[j]+=(.86-F[j])*edge;if(al)F[j]-=al*1.55;if(edge>.5)M[j]=1}}}
function write(t){if(pen)return;stop();if(rk)lay();const open=[.3,.42,.54,.36,.48].map(y=>[y,Math.min(...items.map(q=>Math.max(Math.abs(q.y-H*y)/90,Math.abs(q.x-W/2)/(W*.42))),9)]).sort((a,b)=>b[1]-a[1])[0][0];const w=lines(t,H*open);
 /* stones politely shuffle out of the way */for(const q of items){const o=kinds[q.k].r*q.s*U+12;if(q.y+o*.7>w.y&&q.y-o<w.y+w.h&&q.x+o>w.x&&q.x-o<w.x+w.w){const up=q.y<w.y+w.h/2,ny=up?w.y-o*.72:w.y+w.h+o+(q.k==='moss'||q.k==='light'?46*U:0);glide(q,q.x,clamp(ny>H-130||ny<96?(up?w.y+w.h+o+40*U:w.y-o*.72):ny,96,H-128))}}
 pen={w,i:0,x:18,wait:.45,px:W/2,py:-40};log=log.filter(e=>e.k!=='w');log.push({k:'w',t,y:(w.y+w.h/2)/H});trim();$('#zRead').textContent=t;rest=null}
function scribe(dt){const p=pen;if(!p)return;const w=p.w,L=w.L.length,tx=w.x+p.x,ty=w.y+17+w.lh*(p.i+.5);p.px+=(tx-p.px)*Math.min(1,dt*9);p.py+=(ty-p.py)*Math.min(1,dt*9);if(p.wait>0){p.wait-=dt;return}if(p.i>=L){p.out=(p.out||0)+dt;if(p.out>.5){pen=null;keep();chime(523,659,784);hooks.light?.('you');if(auto)auto.rest=6}return}
 const to=Math.min(w.w,p.x+dt*(reduce?1400:270));ink(w,p.i,p.x===18?0:p.x,to);const y=w.y+(p.i?17+w.lh*p.i:0);shade(w.x+p.x-24,y-4,w.x+to+4,y+w.lh+22);for(let i=0;i<2&&!reduce;i++)parts.push({x:w.x+to,y:ty+(Math.random()-.5)*w.f*.7,vx:20+Math.random()*50,vy:-30-Math.random()*40,g:170,l:.5,s:1+Math.random()*1.5,c:i?'#ffe9cf':'#ffd27a'});p.x=to;out+=dt*270;if(out>90){out=0;chime([392,440,523,587,659][note++%5])}if(to>=w.w-1){p.i++;p.x=18;p.wait=.18}}

/* ---------- Bella takes the rake ---------- */
const paths=[
 ()=>{const P=[],gap=62*U,n=Math.ceil((H+40)/gap);for(let r=0;r<n;r++)for(let i=0;i<=40;i++){const k=(r%2?1-i/40:i/40);P.push([k*(W+120)-60,-10+r*gap+Math.sin(k*TAU*1.1+.4)*26*U+ (i>36?(i-36)/4*gap*.5:i<4&&r?-(4-i)/4*gap*.5:0)])}return P},
 ()=>{const P=[],m=Math.min(W,H)*.43,n=Math.max(2,Math.round(m/(58*U)));for(let c=0;c<n;c++){const s=(m-c*58*U)/17;for(let i=0;i<=70;i++){const a=i/70*TAU+Math.PI,x=16*Math.sin(a)**3,y=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a));P.push([W/2+x*s,H*.45+y*s])}P.push(null)}return P},
 ()=>{const P=[],m=Math.min(W*.47,H*.4),q=m/(60*U);for(let i=0;i<=q*46;i++){const a=i/46*TAU,r=m-a/TAU*60*U;if(r<14)break;P.push([W/2+Math.cos(a)*r,H*.44+Math.sin(a)*r*.86])}return P}];
let turnN=1;
function pattern(){const n=turnN++%paths.length;/* the heart cuts clean through; waves let the ripples come back */if(n===0)M.fill(0);auto.n=n;auto.i=0;auto.rest=0;auto.P=paths[n]()}
function play(){auto={};pattern();if(rk)lay();tools()}
function stop(){if(!auto)return;auto=null;if(rk){rk.down=false;rk.tx=rk.x;rk.ty=rk.y}tools()}
function lead(dt){const a=auto;if(!a||pen)return;if(a.rest>0){a.rest-=dt;if(a.rest<=0)pattern();return}
 if(a.i>=a.P.length){if(rk){rk.down=false;return}if(a.n===1){a.rest=5;chime(392,523,659)}else write2();return}
 let go=dt*(reduce?500:310)*U;while(go>0&&a.i<a.P.length){const p=a.P[a.i];if(!p){if(rk)lay();a.i++;continue}if(!rk){begin(p[0],p[1],true);rk.cut=a.n===1;a.i++;continue}const dx=p[0]-rk.tx,dy=p[1]-rk.ty,l=Math.hypot(dx,dy);if(l<=go){rk.tx=p[0];rk.ty=p[1];go-=l;a.i++}else{rk.tx+=dx/l*go;rk.ty+=dy/l*go;go=0}}}
function write2(){const keepAuto=auto;auto=null;write(next());auto=keepAuto;auto.rest=0}
let wi=Math.floor(Math.random()*words.length);const next=()=>words[wi++%words.length];

/* ---------- stones and things ---------- */
const glide=(q,x,y)=>{q.go={x,y}};
function add(k,x,y,lift){if(items.length>=14){const o=items.shift();around(o)}const q={k,x,y,s:.86+Math.random()*.36,v:Math.random()*3|0,r:0,z:lift?1:1.6,up:!!lift,born:T,wob:0};items.push(q);return q}
function land(q){q.up=false;const o=reach({...q,r:1}),x0=clamp((q.x-o)*S|0,0,fw),x1=clamp((q.x+o)*S|0,0,fw),y0=clamp((q.y-o*.74)*S|0,0,fh),y1=clamp((q.y+o*.74)*S|0,0,fh);for(let y=y0;y<y1;y++)M.fill(0,y*fw+x0,y*fw+x1);q.grow=0;puff(q.x,q.y+4,q.s);navigator.vibrate?.(12);chime(...{stone:[196,294],lotus:[523,659],moss:[330,392],light:[392,587,784]}[q.k]);keep()}
function puff(x,y,s=1){if(reduce)return;for(let i=0;i<16;i++){const a=i/16*TAU;parts.push({x:x+Math.cos(a)*26*s,y:y+Math.sin(a)*15*s,vx:Math.cos(a)*(50+Math.random()*50),vy:Math.sin(a)*34-26,g:120,l:.6,s:1.500+Math.random()*2.500,c:i%2?'#f6dcc8':'#c9a2a0'})}}
function room(k){let best=null,bs=-1;for(let i=0;i<60;i++){const x=W*(.16+Math.random()*.68),y=H*(.24+Math.random()*.42),d=Math.min(...items.map(q=>Math.hypot(q.x-x,(q.y-y)*1.3)-kinds[q.k].r*U),260)-Math.hypot(x-W/2,y-H*.45)*.12;if(d>bs){bs=d;best={x,y}}}return best}
function touch(q){q.wob=1;navigator.vibrate?.(8);rings.push({x:q.x,y:q.y+3,t:0,c:q.k==='lotus'?'#bfeaff':'#ffe6c0'});if(q.k==='light')q.bright=1;if(q.k==='moss'||q.k==='lotus')for(let i=0;i<9;i++)parts.push({x:q.x+(Math.random()-.5)*60*U,y:q.y-(q.k==='moss'?50:14)*U,vx:(Math.random()-.5)*70,vy:-40*Math.random(),g:46,l:1.600,s:2.6,c:q.k==='moss'?'#8ed39a':'#ffc0d2',leaf:1});chime({stone:220+(q.v||0)*55,lotus:659,moss:440,light:784}[q.k])}
const keep=()=>{core.store.garden=items.filter(q=>!q.up).map(q=>({k:q.k,x:+(q.x/W).toFixed(4),y:+(q.y/H).toFixed(4),s:+q.s.toFixed(2),v:q.v||0}));core.store.sand=log;core.save()};

/* ---------- touch ---------- */
const pos=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}},hitAt=p=>[...items].sort((a,b)=>b.y-a.y).find(q=>{const k=q.k==='moss'||q.k==='light',w=q.k==='lotus'?46:32;return Math.abs(q.x-p.x)<w*q.s*U&&p.y<q.y+22*U&&p.y>q.y-(k?88:30)*q.s*U}),overDock=e=>{const r=dock.getBoundingClientRect();return e.clientY>r.top-6};
function lift(q,p){q.up=true;q.go=null;held={q,ox:q.x-p.x,oy:q.y-p.y,x:p.x,y:p.y,moved:0}}
function move(e){const p=pos(e);if(held){held.moved+=Math.hypot(p.x-held.x,p.y-held.y);held.x=p.x;held.y=p.y;if(held.moved>7){if(!held.q.lifted){held.q.lifted=true;chime(392);box.classList.add('holding')}held.q.x=clamp(p.x+held.ox,0,W);held.q.y=clamp(p.y+held.oy,40,H)}dock.classList.toggle('over',held.moved>7&&overDock(e))}else if(rk&&!rk.soft&&rk.down){rk.tx=p.x;rk.ty=p.y}}
function drop(e){if(held){const q=held.q,away=held.moved>7&&e&&overDock(e);box.classList.remove('holding');dock.classList.remove('over');if(held.moved<=7&&!q.lifted){q.up=false;touch(q)}else if(away){items=items.filter(x=>x!==q);puff(q.x,q.y);chime(392,294);keep()}else land(q);q.lifted=false;held=null}if(rk&&!rk.soft)rk.down=false;box.classList.remove('quiet')}
cv.onpointerdown=e=>{if(e.button)return;cv.setPointerCapture(e.pointerId);if(pen){pen.fast=1;return}const p=pos(e),q=hitAt(p);if(q){lift(q,p);return}stop();if(rk)lay();rest=null;begin(p.x,p.y,false);$('#zLine').textContent='';box.classList.add('quiet')};
cv.onpointermove=move;cv.onpointerup=cv.onpointercancel=drop;
const btn=(t,f,c)=>{const b=document.createElement('button');b.textContent=t;b.className=c||'';b.onclick=f;return b};
function tools(){dock.replaceChildren();const bits=document.createElement('div'),acts=document.createElement('div');bits.className='zBits';acts.className='zDo';
 for(const k in kinds){const b=document.createElement('button');b.innerHTML='<i></i><span></span>';b.firstChild.style.backgroundImage='url(./art/z-'+(k==='stone'?'stone0':k)+'.webp)';b.lastChild.textContent=kinds[k].n;b.setAttribute('aria-label','Add a '+kinds[k].n.toLowerCase()+'. Tap, or drag it onto the sand.');let s=null;
  b.onpointerdown=e=>{s={x:e.clientX,y:e.clientY,on:false};b.setPointerCapture(e.pointerId)};b.onpointermove=e=>{if(!s)return;if(!s.on&&Math.hypot(e.clientX-s.x,e.clientY-s.y)>12){s.on=true;stop();const p=pos(e),q=add(k,p.x,p.y-26,true);q.lifted=true;held={q,ox:0,oy:-26,x:p.x,y:p.y,moved:9};box.classList.add('holding')}if(s.on)move(e)};b.onpointerup=b.onpointercancel=e=>{if(s?.on){drop(e);b.dataset.no=1;setTimeout(()=>delete b.dataset.no,60)}s=null};
  b.onclick=()=>{if(b.dataset.no)return;const p=room(k);land(add(k,p.x,p.y))};bits.append(b)}
 const sd=btn(sound()?'Sound: on':'Sound: off',()=>{sd.textContent=toggleSound()?'Sound: on':'Sound: off'});
 acts.append(btn('Write me a word',()=>write(next()),'main'),btn(auto?'I’ll rake':'Let Bella rake',()=>auto?stop():play()),btn('Smooth it',()=>{stop();if(rk)lay();rest=null;pen=null;log=[];sweep={y:0};chime(523,440,392,330);keep()}));if(!$('#zSnd')){sd.id='zSnd';box.append(sd)}const bin=document.createElement('p');bin.textContent='Drop it here to put it away';dock.append(bits,acts,bin)}
let zt=0;function hint(t){clearTimeout(zt);type($('#zLine'),t,{alive:()=>!box.hidden});zt=setTimeout(()=>$('#zLine').textContent='',5200)}

/* ---------- sound of sand ---------- */
let hiss=null;function hush(){const v=!box.hidden&&sound()?(rk?clamp(rk.v/900,0,1)*.075:pen&&!pen.wait?.02:0):0;if(!hiss){if(!v)return;const a=speakers(),n=a.createBufferSource(),b=a.createBuffer(1,a.sampleRate*2,a.sampleRate),d=b.getChannelData(0);let k=0;for(let i=0;i<d.length;i++){k=k*.72+(Math.random()*2-1)*.28;d[i]=k*2}n.buffer=b;n.loop=true;const f=a.createBiquadFilter(),q=a.createGain();f.type='bandpass';f.frequency.value=2100;f.Q.value=.5;q.gain.value=0;n.connect(f).connect(q).connect(a.destination);n.start();hiss={a,q,f,n}}hiss.q.gain.setTargetAtTime(v,hiss.a.currentTime,.07);hiss.f.frequency.setTargetAtTime(1500+(rk?.v||0)*1.4,hiss.a.currentTime,.1)}

/* ---------- drawing ---------- */
const E=(x,y,a,b,r=0)=>{g.beginPath();g.ellipse(x,y,a,Math.max(0,b),r,0,TAU);g.fill()},glow=(c,x,y,r,a)=>{g.globalAlpha=a;const s=glowS(c);g.drawImage(s.c,x-r,y-r,r*2,r*2);g.globalAlpha=1};
let soft=null;function shadow(x,y,w,h,a){if(!soft){soft=document.createElement('canvas');soft.width=soft.height=96;const q=soft.getContext('2d'),f=q.createRadialGradient(48,48,6,48,48,48);f.addColorStop(0,'#241033');f.addColorStop(.55,'#241033aa');f.addColorStop(1,'#24103300');q.fillStyle=f;q.fillRect(0,0,96,96)}g.globalAlpha=a;g.drawImage(soft,x-w,y-h,w*2,h*2);g.globalAlpha=1}
function thing(q){const K=kinds[q.k],w=K.w*q.s*U,i=pic(q),z=q.z*34*U,pop=1+Math.sin(clamp((T-q.land||9)/.32,0,1)*Math.PI)*.07;shadow(q.x+7*U+z*.35,q.y+7*U+z*.25,K.r*q.s*U*(1.08+q.z*.2),K.r*q.s*U*.62*(1+q.z*.2),.6-q.z*.2);g.save();g.translate(q.x,q.y-z);g.rotate(Math.sin(T*16)*.07*(q.wob||0)+(q.k==='moss'&&!reduce?Math.sin(T*.8+q.x)*.012:0));g.scale(pop,2-pop);if(i.complete&&i.naturalWidth)g.drawImage(i,-w/2,-w*K.a,w,w);g.restore();
 if(q.k==='lotus'&&!q.up&&!reduce)for(let k=0;k<2;k++){const p=(T*.28+k*.5+q.x*.01)%1;g.globalAlpha=(1-p)*.5;g.strokeStyle='#d6f2ff';g.lineWidth=1.200;g.beginPath();g.ellipse(q.x+17*U*q.s,q.y+17*U*q.s,p*17*U,p*9*U,0,0,TAU);g.stroke()}g.globalAlpha=1}
function lamp(q){const f=.55+Math.sin(T*2.1+q.x)*.05+Math.sin(T*5.3+q.y)*.03+(q.bright||0)*.5,y=q.y-q.z*34*U;g.globalCompositeOperation='lighter';glow('#ff9d4a',q.x,y-8*U,150*U*q.s,f*.36);glow('#ffc06a',q.x,y-38*U*q.s,44*U*q.s,f*.42);g.globalCompositeOperation='source-over'}
function rakeAt(x,y,t,a){const L=62*U;g.save();g.globalAlpha=a;g.translate(x,y);g.rotate(Math.atan2(t.y,t.x));g.fillStyle='#24103355';g.fillRect(1,-27*U+7,9*U,60*U);g.fillRect(6,3,L,5*U);g.strokeStyle='#6b3f2e';g.lineCap='round';g.lineWidth=5.5*U;g.beginPath();g.moveTo(3,0);g.lineTo(L,0);g.stroke();g.strokeStyle='#b9805a';g.lineWidth=2*U;g.beginPath();g.moveTo(5,-1.500*U);g.lineTo(L-2,-1.500*U);g.stroke();g.fillStyle='#5c3527';for(let i=-2;i<=2;i++){g.beginPath();g.roundRect(-9*U,i*TINE*U-2.200*U,12*U,4.4*U,2);g.fill()}g.fillStyle='#8a5740';g.beginPath();g.roundRect(-1*U,-29*U,8.500*U,58*U,4);g.fill();g.fillStyle='#c08a62';g.beginPath();g.roundRect(0,-28*U,3*U,56*U,2);g.fill();g.restore();g.globalAlpha=1}
const face=(x,y,t,sp,a=1)=>{g.globalAlpha=a;glow('#ffc36a',x,y,52*U,.5*a);g.globalAlpha=a;orb(g,x,y+16*U,19*U,bella,T,{walk:sp>20?T*9:0,dx:clamp(t.x,-1,1),dy:clamp(t.y,-1,1),hop:sp>20?Math.abs(Math.sin(T*9))*4:0});g.globalAlpha=1};
function draw(t){if(box.hidden){hush();return}const dt=clamp((t-last)/1000||0,0,.04);last=t;T+=dt;lead(dt);pull(dt);scribe(pen?.fast?dt*4:dt);
 if(sweep){const a=sweep.y,b=Math.min(H,a+dt*H*(reduce?4:.85));const y0=a*S|0,y1=Math.min(fh,Math.ceil(b*S));F.set((sweep.to||B).subarray(y0*fw,y1*fw),y0*fw);if(sweep.m)M.set(sweep.m.subarray(y0*fw,y1*fw),y0*fw);else M.fill(0,y0*fw,y1*fw);shade(0,a-2,W,b);if(!reduce)for(let i=0;i<4;i++)parts.push({x:Math.random()*W,y:b,vx:Math.random()*30-15,vy:20+Math.random()*30,g:0,l:.7,s:1+Math.random()*1.6,c:'#ffe9c4'});sweep.y=b;if(b>=H)sweep=null}
 for(const q of items){const hz=q.up&&q.lifted?1:0,was=q.r;if(q.go){const k=1-Math.exp(-dt*5);if(q.r>.4)around(q);q.x+=(q.go.x-q.x)*k;q.y+=(q.go.y-q.y)*k;around(q);if(Math.hypot(q.go.x-q.x,q.go.y-q.y)<.7){q.go=null;keep()}}if(hz)q.z+=(1-q.z)*(1-Math.exp(-dt*16));else if(q.z>0){q.vz=(q.vz||0)+dt*14;q.z=Math.max(0,q.z-q.vz*dt*3);if(!q.z){q.vz=0;q.land=T}}
  if(q.lifted){if(q.r>0){if(!q.hx){q.hx=q.x;q.hy=q.y}const o={...q,x:q.hx,y:q.hy};q.r=0;around(o)}q.grow=null;q.hx=0}else if(q.grow!=null&&!q.z){q.grow=Math.min(1,q.grow+dt*(reduce?9:1.15));q.r=ease(q.grow);if(q.r!==was)around(q);if(q.grow>=1)q.grow=null}
  q.wob=Math.max(0,(q.wob||0)-dt*2.2);q.bright=Math.max(0,(q.bright||0)-dt*.7)}
 g.setTransform(1,0,0,1,0,0);g.imageSmoothingEnabled=true;g.drawImage(sc,0,0,fw,fh,0,0,cv.width,cv.height);g.setTransform(D,0,0,D,0,0);g.drawImage(vig,0,0,W,H);
 if(sweep&&!reduce){const f=g.createLinearGradient(0,sweep.y-70,0,sweep.y+8);f.addColorStop(0,'#ffe2ae00');f.addColorStop(.75,'#ffe2ae55');f.addColorStop(1,'#ffe2ae00');g.fillStyle=f;g.fillRect(0,sweep.y-70,W,78)}
 for(const r of rings){r.t+=dt;const k=r.t/1.3;g.globalAlpha=Math.max(0,1-k)*.7;g.strokeStyle=r.c;g.lineWidth=2.500*(1-k)+.5;for(const o of[0,.16]){const e=ease(clamp(k-o,0,1))*110*U;g.beginPath();g.ellipse(r.x,r.y,e,e*.7,0,0,TAU);g.stroke()}}g.globalAlpha=1;rings=rings.filter(r=>r.t<1.3);
 const L=items.map(q=>({y:q.up?1e4:q.y,d:()=>thing(q)}));
 if(rk?.t){const v=rk;L.push({y:v.y,d:()=>{rakeAt(v.x,v.y,v.t,v.in);face(clamp(v.x+v.t.x*74*U,26,W-26),clamp(v.y+v.t.y*74*U,30,H-20),v.t,v.v,v.in)}})}else if(rest){rest.o-=dt*.55;if(rest.o<=0)rest=null;else L.push({y:rest.y,d:()=>{const a=Math.min(1,rest.o*2);rakeAt(rest.x,rest.y,rest.t,a);face(rest.x+rest.t.x*74*U,rest.y+rest.t.y*74*U,{x:0,y:.3},0,a)}})}
 if(pen)L.push({y:pen.py+30,d:()=>{const a=pen.out?1-pen.out/.5:1;face(pen.px+22*U,pen.py-6+Math.sin(T*17)*5,{x:-.4,y:.4},0,clamp(a,0,1))}});
 L.sort((a,b)=>a.y-b.y).forEach(o=>o.d());for(const q of items)if(q.k==='light')lamp(q);
 for(const p of parts){p.l-=dt;p.vy+=p.g*dt;p.x+=p.vx*dt+(p.leaf?Math.sin(T*5+p.s)*.5:0);p.y+=p.vy*dt;g.globalAlpha=clamp(p.l*2.4,0,1);g.fillStyle=p.c;p.leaf?E(p.x,p.y,4,2.200,T*3+p.vx):E(p.x,p.y,p.s,p.s*.8)}parts=parts.filter(p=>p.l>0);g.globalAlpha=1;
 if(!reduce)for(let i=0;i<9;i++){const k=(T*.024*(1+i%3*.35)+i/9)%1,y=k*(H+80)-40,x=(i*.618%1)*W+Math.sin(T*.55+i*2)*42,z=22+12*Math.sin(T+i);g.globalAlpha=.22;g.fillStyle='#241033';E(x+z*.5,y+z,6,3.300,T*.6+i);g.globalAlpha=.95;g.fillStyle=i%2?'#ffc2d4':'#ffe0c4';E(x,y,7,3+2*Math.abs(Math.sin(T*1.3+i)),T*.6+i);g.fillStyle='#fff6';E(x-1,y-1,3.500,1.300,T*.6+i)}
 for(let i=0;i<7&&!reduce;i++){const x=W*(.5+.46*Math.sin(T*.11*(1+i*.13)+i*2.4)),y=H*(.42+.34*Math.sin(T*.09*(1+i*.17)+i*1.7)),a=Math.max(0,Math.sin(T*1.1+i*1.9));glow('#ffe29a',x,y,13,a*.8)}g.globalAlpha=1;hush();requestAnimationFrame(draw)}

/* ---------- in and out ---------- */
function open(){core.closeTray();nudgeOff();box.hidden=false;box.classList.remove('quiet','holding');rk=rest=pen=auto=held=null;parts=[];rings=[];raked=0;setup();const s=core.store.garden,l=core.store.sand;
 items=(Array.isArray(s)&&s.some(q=>q?.k in kinds)?s.filter(q=>q&&q.k in kinds&&Number.isFinite(q.x)&&Number.isFinite(q.y)).slice(0,14):[{k:'stone',x:.7,y:.33,s:1.15,v:0},{k:'stone',x:.84,y:.4,s:.72,v:1},{k:'light',x:.2,y:.33,s:1},{k:'lotus',x:.27,y:.64,s:1}]).map(q=>({k:q.k,x:q.x*W,y:q.y*H,s:clamp(+q.s||1,.6,1.4),v:[0,1,2].includes(q.v)?q.v:0,r:1,z:0,up:false,wob:0,land:-9}));
 log=(Array.isArray(l)?l:[]).filter(e=>e?.k==='w'?typeof e.t==='string'&&e.t.length<70&&Number.isFinite(e.y):e?.k==='r'&&Array.isArray(e.p)&&e.p.length>5&&e.p.length<9000&&e.p.every(Number.isFinite)).slice(-80);
 F.set(B);redo();const to=F.slice(),m=M.slice();if(reduce){shade(0,0,W,H)}else{F.fill(.75);M.fill(0);shade(0,0,W,H);sweep={y:0,to,m}}
 tools();last=performance.now();requestAnimationFrame(draw);hint(log.length?'Just as you left it.':'Drag your finger through the sand.')}
function close(){stop();if(rk)lay();if(!box.hidden)keep();box.hidden=true;hush()}
$('#zBack').onclick=()=>{close();$('#calmBtn').focus({preventScroll:true})};hooks.zen=open;
const prev=hooks.escape;hooks.escape=()=>{if(!box.hidden){$('#zBack').click();return true}return prev?.()};
let rt=0;addEventListener('resize',()=>{if(box.hidden)return;clearTimeout(rt);rt=setTimeout(()=>{if(!box.hidden&&(box.clientWidth!==W||Math.abs(box.clientHeight-H)>120)){if(rk)lay();keep();open()}},200)});
