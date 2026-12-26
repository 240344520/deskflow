// Lightweight Liquid Glass spotlight tracking & micro-confetti celebration (zero dependencies).
const reducedMotion=()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function attachGlassSpotlight(container:HTMLElement){
  if(reducedMotion()||!window.matchMedia('(hover: hover) and (pointer: fine)').matches)return ()=>{};
  let raf=0;
  let lastTarget:HTMLElement|null=null;
  let px=0,py=0;
  const flush=()=>{
    raf=0;
    if(!lastTarget)return;
    const rect=lastTarget.getBoundingClientRect();
    lastTarget.style.setProperty('--spot-x',`${Math.round(px-rect.left)}px`);
    lastTarget.style.setProperty('--spot-y',`${Math.round(py-rect.top)}px`);
  };
  const onMove=(e:PointerEvent)=>{
    const card=(e.target as HTMLElement|null)?.closest?.('.workbench-card') as HTMLElement|null;
    if(!card){lastTarget=null;return;}
    lastTarget=card;
    px=e.clientX;py=e.clientY;
    if(!raf)raf=requestAnimationFrame(flush);
  };
  container.addEventListener('pointermove',onMove,{passive:true});
  return ()=>{
    if(raf)cancelAnimationFrame(raf);
    container.removeEventListener('pointermove',onMove);
  };
}

const COLORS=['#38bdf8','#34d399','#fbbf24','#f472b6','#a78bfa','#60a5fa'];

export function burstConfetti(x?:number,y?:number){
  if(typeof document==='undefined'||reducedMotion())return;
  const cx=Number.isFinite(x)?x!:window.innerWidth/2;
  const cy=Number.isFinite(y)?y!:window.innerHeight/2;
  const host=document.createElement('div');
  host.className='desk-confetti-host';
  host.setAttribute('aria-hidden','true');
  host.style.left=`${cx}px`;
  host.style.top=`${cy}px`;
  const count=14;
  for(let i=0;i<count;i++){
    const dot=document.createElement('i');
    const angle=(Math.PI*2*i)/count+(Math.random()-0.5)*0.45;
    const dist=28+Math.random()*38;
    dot.style.setProperty('--dx',`${Math.round(Math.cos(angle)*dist)}px`);
    dot.style.setProperty('--dy',`${Math.round(Math.sin(angle)*dist-14)}px`);
    dot.style.setProperty('--rot',`${Math.round((Math.random()-0.5)*220)}deg`);
    dot.style.background=COLORS[i%COLORS.length];
    host.appendChild(dot);
  }
  document.body.appendChild(host);
  window.setTimeout(()=>host.remove(),720);
}
