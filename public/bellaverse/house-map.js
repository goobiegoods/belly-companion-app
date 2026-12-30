// A world pack: independent of the navigation and educational content.
export const worldSize={w:1536,h:1024};
export const spawn={x:768,y:495};
export const rooms=[
 {id:'nursery',name:'Nursery',x:477,y:394},
 {id:'kitchen',name:'Kitchen',x:955,y:389},
 {id:'living',name:'Living room',x:590,y:760},
 {id:'quiet',name:'Quiet room',x:1250,y:755}
];
// Each object has an artwork anchor and a separate walkable approach.
export const objects=[
 ['caddy','nursery',525,203,510,300],['mat','nursery',461,139,471,296],
 ['bunny','nursery',397,308,460,365],['crib','nursery',252,290,292,400],
 ['linen','nursery',625,228,625,322],['lens','nursery',548,120,560,300],
 ['lunch','kitchen',1084,159,970,283],['fridge','kitchen',961,192,955,306],
 ['sink','kitchen',1305,183,1371,288],['mug','kitchen',1224,293,1238,427],
 ['table','kitchen',1128,338,1135,427],
 ['cloud','living',295,694,442,743],['lamp','living',276,580,449,722],
 ['bookcase','living',535,638,554,730],['window','living',96,617,446,727],
 ['coffee','living',460,810,579,820],
 ['chair','quiet',937,703,1101,780],['apothecary','quiet',1100,632,1179,721],
 ['notebook','quiet',1000,917,1051,837],['firstaid','quiet',1021,591,1179,724],
 ['garden','quiet',1377,906,1305,847]
].map(([id,room,x,y,px,py])=>({id,room,x,y,px,py}));
// Orthographic painted floor mask; all walls and major furniture are excluded.
// Adjacent ranges overlap intentionally at real open doorways.
const floors=[
 [702,28,835,998], [82,465,1454,519],
 [93,156,665,433],[197,416,665,493],
 [873,245,1440,434],[873,415,1420,491],
 [113,590,643,955],[619,695,722,944],
 [866,690,1460,949],[821,690,925,934],
];
const solids=[
 [143,178,352,368],[351,112,589,246],[590,185,670,280],[353,257,432,358],[85,320,153,435],
 [903,85,1020,255],[1015,18,1364,251],[1015,250,1340,404],
 [105,616,421,880],[174,547,321,620],[449,528,623,698],[376,768,544,907],[280,860,402,951],[85,822,175,965],
 [875,610,1053,790],[962,555,1156,693],[1011,658,1082,739],[866,875,1149,963],[1385,575,1480,962],[1336,858,1401,947]
];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function inside(x,y,r){return floors.some(([l,t,rgt,b])=>x>=l+r&&x<=rgt-r&&y>=t+r&&y<=b-r)}
// Checking neighboring points against a union preserves the doorway overlaps.
export function walkable(x,y,r=15){
 return [[0,0],[-r,-r],[r,-r],[-r,r],[r,r]].every(([dx,dy])=>inside(x+dx,y+dy,0))
 && !solids.some(([l,t,right,b])=>x>l-r&&x<right+r&&y>t-r&&y<b+r);
}
const STEP=15, NX=Math.ceil(worldSize.w/STEP), NY=Math.ceil(worldSize.h/STEP);
export function nearest(x,y){
 let best=null,bd=Infinity;
 for(let gx=0;gx<NX;gx++)for(let gy=0;gy<NY;gy++){const p={x:gx*STEP+STEP/2,y:gy*STEP+STEP/2},d=(p.x-x)**2+(p.y-y)**2;if(d<bd&&walkable(p.x,p.y)){best={...p,gx,gy};bd=d}}
 return best;
}
export function pathfind(a,b){
 const start=nearest(a.x,a.y),end=nearest(b.x,b.y);if(!start||!end)return [];
 const k=(x,y)=>y*NX+x, si=k(start.gx,start.gy),ei=k(end.gx,end.gy),prev=new Map([[si,-1]]),q=[si];
 for(let i=0;i<q.length&&!prev.has(ei);i++){
  let j=q[i],x=j%NX,y=Math.floor(j/NX);
  for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
   const gx=x+dx,gy=y+dy,n=k(gx,gy);
   if(gx<0||gx>=NX||gy<0||gy>=NY||prev.has(n)||!walkable(gx*STEP+STEP/2,gy*STEP+STEP/2))continue;
   if(dx&&dy&&(!walkable((x+dx)*STEP+STEP/2,y*STEP+STEP/2)||!walkable(x*STEP+STEP/2,(y+dy)*STEP+STEP/2)))continue;
   prev.set(n,j);q.push(n);
  }
 }
 if(!prev.has(ei))return [];
 let pts=[];for(let j=ei;j!==si;j=prev.get(j))pts.push({x:(j%NX)*STEP+STEP/2,y:Math.floor(j/NX)*STEP+STEP/2});pts.reverse();
 if(pts.length===0)return [end];return pts;
}
export function roomAt(x,y){if(y<435&&x<683)return 'nursery';if(y<435&&x>854)return 'kitchen';if(y>545&&x<685)return 'living';if(y>545&&x>854)return 'quiet';return 'hall'}
