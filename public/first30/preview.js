(function(){
var b=document.body,o=document.getElementById('open');
function open(){b.classList.add('opened');window.scrollTo(0,0)}
o.onclick=function(){b.classList.add('opening');setTimeout(open,900)};
if(location.hash&&location.hash!=='#')open();
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)e.target.classList.add('in')})},{threshold:.12});
document.querySelectorAll('.day,.weekp,.pg').forEach(function(s){io.observe(s)});
document.querySelectorAll('#book a[href^="#"]').forEach(function(a){a.addEventListener('click',function(e){var el=document.getElementById(a.getAttribute('href').slice(1));if(!el)return;e.preventDefault();el.scrollIntoView({behavior:'smooth'})})});
/* Buy bar: shows once she has started Day 1, hides when the buy card is on screen. */
var st=document.getElementById('sticky'),d1=document.getElementById('d1'),buy=document.getElementById('buy');
function bar(){var H=innerHeight;st.classList.toggle('on',b.classList.contains('opened')&&d1.getBoundingClientRect().top<H*.2&&buy.getBoundingClientRect().top>H)}
addEventListener('scroll',bar,{passive:true});addEventListener('resize',bar);
document.querySelectorAll('a[href="/first30#buy"]').forEach(function(a){a.addEventListener('click',function(){if(window.BellyAttr)BellyAttr.track('ebook_preview_buy_click',{product:'first30',spot:st.contains(a)?'bar':'end'})})});
})();
