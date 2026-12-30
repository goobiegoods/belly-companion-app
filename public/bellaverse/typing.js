// Subtitles that type themselves. Tapping finishes the line.
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
export function type(node,text,{cps=34,tick,alive=()=>true,paused=()=>false}={}){
 node.textContent='';let skip=false,on=true;const done=new Promise(res=>{if(still){node.textContent=text;on=false;res();return}
  let n=0,last=performance.now(),acc=0;const f=t=>{const dt=t-last;last=t;if(!alive()){on=false;res();return}if(!paused())acc+=dt/1000*cps;if(skip)acc=text.length;
   while(n<text.length&&acc>=1){const c=text[n++];acc-=/[.!?,]/.test(c)&&n<text.length?(c===','?5:9):1;if(n%3===0)tick?.()}
   if(skip)n=text.length;node.textContent=text.slice(0,n);if(n<text.length)requestAnimationFrame(f);else{on=false;res()}};requestAnimationFrame(f)});
 return{done,skip(){skip=true},get on(){return on}}}
