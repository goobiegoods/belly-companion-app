(function(){
var stage=document.getElementById('stage');setTimeout(function(){stage.classList.add('open')},900);stage.addEventListener('click',function(){stage.classList.toggle('open')});
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)e.target.classList.add('in')})},{threshold:.12});document.querySelectorAll('section.s').forEach(function(s){io.observe(s)});
var st=document.getElementById('sticky');addEventListener('scroll',function(){var b=document.getElementById('buy').getBoundingClientRect();st.classList.toggle('on',scrollY>innerHeight*.8&&b.top>innerHeight)},{passive:true});
var tks=[].slice.call(document.querySelectorAll('#ticks .tk')),mf=document.getElementById('mf');
tks.forEach(function(t){t.onclick=function(){t.classList.toggle('on');var n=tks.filter(function(x){return x.classList.contains('on')}).length;mf.style.setProperty('--p',(100-n*33.4)+'%');if(n===3){mf.style.boxShadow='0 0 22px #F2B647';document.getElementById('mft').textContent='There it is. 29 more moons inside.'}else{mf.style.boxShadow='none';document.getElementById('mft').textContent='Tick all three and tonight’s moon fills.'}}});
/* $24 flat, nothing to type. The server sets the price (api/ebook-checkout.ts) and ignores codes for this book. */
var msg=document.getElementById('msg');
/* Back to my Belly: return to her place in the feed. Coming from the feed, step back (the feed restores her spot); otherwise open it. */
var home=document.getElementById('home');if(home)home.addEventListener('click',function(e){try{var r=new URL(document.referrer);if(r.origin===location.origin&&/^\/(start|landing\/index\.html)?$/.test(r.pathname)&&history.length>1){e.preventDefault();history.back();}}catch(x){}});
var go=document.getElementById('go');go.onclick=function(){if(go.disabled)return;if(window.BellyAttr)BellyAttr.track('ebook_checkout_click',{product:'first30'});go.disabled=true;go.innerHTML='Opening secure checkout…';
 fetch('/api/ebook-checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product:'first30',attr:window.BellyAttr?BellyAttr.get():null})}).then(function(r){return r.json()}).then(function(j){if(j.url){location.href=j.url}else{throw new Error(j.error||'Checkout is unavailable')}}).catch(function(e){go.disabled=false;go.innerHTML='Get The First 30 <i>→</i>';msg.className='msg bad';msg.textContent=e.message})};
if(new URLSearchParams(location.search).get('checkout')==='cancelled'){msg.className='msg';msg.textContent='No worries. It’s here when you’re ready.';}
})();
addEventListener('pageshow',function(){var g=document.getElementById('go');if(g){g.disabled=false;g.innerHTML='Get The First 30 <i>→</i>'}});
