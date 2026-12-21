import type {PointerEvent} from 'react';

const last=new WeakMap<HTMLElement,{row:HTMLElement;y:number;time:number}>();
const timers=new WeakMap<HTMLElement,number>();
function highlight(row:HTMLElement){
  window.clearTimeout(timers.get(row));
  row.dataset.swept='';
  timers.set(row,window.setTimeout(()=>{delete row.dataset.swept;timers.delete(row);},100));
}

// Pointer samples can skip several rows. Only bridge short moves within one list.
export function rowSweep(selector:string){
  return {
    onPointerLeave:(e:PointerEvent<HTMLElement>)=>{last.delete(e.currentTarget);},
    onPointerMoveCapture(e:PointerEvent<HTMLElement>){
      const list=e.currentTarget;
      if(e.pointerType!=='mouse'||e.buttons||!matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches){
        last.delete(list);return;
      }
      const row=(e.target as Element).closest<HTMLElement>(selector);
      if(!row||!list.contains(row))return;
      const prev=last.get(list);
      last.set(list,{row,y:e.clientY,time:e.timeStamp});
      if(prev?.row===row)return;
      if(prev&&e.timeStamp-prev.time<120&&list.contains(prev.row)){
        highlight(prev.row);
        const down=e.clientY>prev.y;
        const direction=down?Node.DOCUMENT_POSITION_FOLLOWING:Node.DOCUMENT_POSITION_PRECEDING;
        let node=prev.row;
        // Walk only the intervening siblings, never measure every row on mousemove.
        if(node.parentElement===row.parentElement && (node.compareDocumentPosition(row)&direction)){
          for(;;){
            const next=down?node.nextElementSibling:node.previousElementSibling;
            if(!(next instanceof HTMLElement)||next===row)break;
            node=next;
            if(node.matches(selector))highlight(node);
          }
        }
      }
      highlight(row);
    },
  };
}
