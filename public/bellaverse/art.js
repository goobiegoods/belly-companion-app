// Sculpted in Blender, shipped as small pictures. Everything falls back to the drawn version until these arrive.
const names=['pals','whale','fox','owl','bella','pip','mom0','mom1','mom2','mom3','mom4'],img={};for(const n of names){const i=new Image();i.decoding='async';i.src='./art/'+n+'.webp';img[n]=i}
export const has=n=>img[n].complete&&img[n].naturalWidth>0;
const kinds=['duck','bunny','hog','frog','kit','snail'],bodies={'#ec6a30':'bella','#e9b9cf':'pip','#8b77d8':'mom0','#d8687f':'mom1','#4f9c84':'mom2','#cf8038':'mom3','#4d86bd':'mom4'};
export function body(g,color,r){const n=bodies[color];if(!n||!has(n))return false;const s=r/.44;g.drawImage(img[n],-s/2,-s/2,s,s);return true}
export function pal(g,k,x,y,f,walk,t,o){if(!has('pals'))return false;const s=94,row=kinds.indexOf(k),speed=k==='snail'?5:k==='hog'?15:11,c=walk?Math.floor(t*speed+o)%6:0;g.save();g.translate(x,y+3);g.fillStyle='#0a051850';g.beginPath();g.ellipse(0,0,24,6.500,0,0,7);g.fill();g.scale(f,walk?1:1+Math.sin(t*2.2+o)*.018);g.drawImage(img.pals,(c+6)%6*224,row*224,224,224,-s/2,-s*.773,s,s);g.restore();return true}
export function whale(g,t){if(!has('whale'))return false;const w=580,h=w*344/608,p=((t*4)%12+12)%12,a=Math.floor(p),b=(a+1)%12,base=g.globalAlpha,d=i=>g.drawImage(img.whale,i%3*608,Math.floor(i/3)*344,608,344,-w*.52,-h*.52,w,h);d(a);g.globalAlpha=base*(p-a);d(b);g.globalAlpha=base;return true}
export function still(g,n,x,y,w){if(!has(n))return false;const h=w*img[n].naturalHeight/img[n].naturalWidth;g.drawImage(img[n],x-w/2,y-h/2,w,h);return true}
