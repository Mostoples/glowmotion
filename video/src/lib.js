export const $=(q,r=document)=>r.querySelector(q),$$=(q,r=document)=>[...r.querySelectorAll(q)];
// split into masked words; every [data-s] element gets .m > i
export function split(r=document){$$('[data-s]',r).forEach(e=>{e.innerHTML=e.innerHTML.split('<br>').map(l=>l.trim().split(/\s+/).map(w=>`<span class="m"><i>${w}</i></span>`).join(' ')).join('<br>')})}
const cache=new Map();
export async function img(src){
  if(!cache.has(src)){const i=new Image();i.src=src;cache.set(src,i.decode().then(()=>i,()=>null));if(cache.size>60)cache.delete(cache.keys().next().value)}
  return cache.get(src);
}
// draws frame n of a captured image sequence
export async function frame(cv,dir,n){
  const i=await img(`assets/foot/${dir}/${String(Math.floor(Math.max(0,n))+1).padStart(4,'0')}.jpg`),x=cv.getContext('2d');
  if(i){if(cv.width!==i.width){cv.width=i.width;cv.height=i.height}x.drawImage(i,0,0)}
  return !!i;
}
export const show=(e,on)=>e.style.visibility=on?'visible':'hidden';
