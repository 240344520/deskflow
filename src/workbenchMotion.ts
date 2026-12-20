import {useLayoutEffect,useRef,type RefObject} from 'react';

const settle='cubic-bezier(.2,.85,.22,1)';
export function motionAllowed(){return !matchMedia('(prefers-reduced-motion: reduce)').matches;}

// Measure in layout coordinates. Scrolling or paging must never become a reorder.
export function useReflow(root:RefObject<HTMLElement|null>,revision:unknown,scope:string,task=false){
  type Frame={node:HTMLElement;x:number;y:number;w:number;h:number;done:boolean};
  const previous=useRef<{scope:string;items:Map<string,Frame>}|null>(null);
  useLayoutEffect(()=>{
    const view=root.current;
    if(!view||!motionAllowed()){previous.current=null;return;}
    const before=previous.current?.scope===scope?previous.current.items:null;
    const items=new Map<string,Frame>();
    const nodes=view.querySelectorAll<HTMLElement>(task?'[data-motion-key]':'.workbench-group [data-workbench-tool]');
    for(const card of nodes){
      const node=task?card:card.closest<HTMLElement>('.workbench-tool-shell')??card;
      const id=card.dataset.motionKey??card.dataset.workbenchTool!;
      items.set(id,{node,x:node.offsetLeft,y:node.offsetTop,w:node.offsetWidth,h:node.offsetHeight,done:task&&!!card.querySelector('input:checked')});
    }
    previous.current={scope,items};
    if(!before)return;
    if(!task&&!view.querySelector('[data-drag-source=true]')&&!document.querySelector('.desk-settling')){
      for(const [id,a] of before){
        if(items.has(id)||a.node.isConnected||!a.w)continue;
        const grid=view.querySelector<HTMLElement>('.workbench-group');
        if(!grid)break;
        const ghost=document.createElement('div');
        ghost.inert=true;
        ghost.style.cssText='position:absolute;pointer-events:none;border-radius:16px;background:#ffffff29;box-shadow:inset 0 0 0 1px #ffffff45';
        Object.assign(ghost.style,{left:a.x+'px',top:a.y+'px',width:a.w+'px',height:a.h+'px'});
        grid.append(ghost);
        const clear=()=>ghost.remove();
        ghost.animate([{opacity:1},{scale:'.82',opacity:0}],{duration:155,easing:'ease-out'}).finished.then(clear,clear);
      }
    }
    const moving=[...items].some(([id,b])=>b.done&&!before.get(id)?.done);
    let delay=0;
    for(const [id,b] of items){
      const a=before.get(id);
      if(!a){
        if(!b.w||!b.h)continue;
        b.node.animate([{opacity:0,scale:'.92',translate:'0 7px'},{opacity:1,scale:'1.015',translate:'0 0',offset:.72},{scale:'1'}],{duration:260,delay:task?0:Math.min(120,delay++*24),fill:'backwards',easing:settle});
        continue;
      }
      if(!b.w||!b.h||a.node!==b.node)continue;
      const x=a.x-b.x,y=a.y-b.y;
      if(!x&&!y&&a.w===b.w&&a.h===b.h)continue;
      b.node.getAnimations().find(animation=>animation.id==='desk-move')?.cancel();
      b.node.animate([{translate:x+'px '+y+'px',scale:a.w/b.w+' '+a.h/b.h,transformOrigin:'0 0'},
        {translate:'0 0',scale:'1',transformOrigin:'0 0'}],{id:'desk-move',duration:task?230:280,delay:moving?135:0,fill:'backwards',easing:settle});
    }
  },[root,revision,scope,task]);
}

export function folderMotion(dialog:HTMLDialogElement,id:string,closing=false){
  if(!motionAllowed())return;
  const card=document.querySelector<HTMLElement>('.workbench-group [data-workbench-tool="'+CSS.escape(id)+'"]');
  if(!card)return;
  const a=card.getBoundingClientRect(),b=dialog.getBoundingClientRect();
  if(!b.width||!b.height)return;
  const x=a.left-b.left+(a.width-b.width)/2,y=a.top-b.top+(a.height-b.height)/2;
  const frames=[{translate:x+'px '+y+'px',scale:String(Math.min(.76,Math.max(.22,a.width/b.width))),opacity:.05},
    {translate:'0 0',scale:'1',opacity:1}];
  return dialog.animate(closing?frames.reverse():frames,{duration:closing?165:285,easing:closing?'cubic-bezier(.5,0,.75,.45)':settle,fill:closing?'forwards':'none'});
}
