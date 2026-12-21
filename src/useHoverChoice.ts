import {useEffect,useRef,type PointerEvent} from 'react';

// Keep a mouse preview open across the gap to a portalled list. A click pins it.
export function useHoverChoice(open:boolean,show:()=>void,hide:()=>void,enabled=true){
  const timer=useRef<number>(0),preview=useRef(false);
  const cancel=()=>clearTimeout(timer.current);
  function pin(){
    cancel();
    const wasPreview=preview.current;
    preview.current=false;
    return wasPreview;
  }
  useEffect(()=>{if(!open||!enabled)pin();},[open,enabled]);
  useEffect(()=>cancel,[]);
  function enter(e:PointerEvent){
    cancel();
    if(!enabled||open||e.buttons||e.pointerType!=='mouse'||!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
    timer.current=window.setTimeout(()=>{preview.current=true;show();},140);
  }
  function leave(){
    cancel();
    if(preview.current)timer.current=window.setTimeout(()=>{if(pin())hide();},220);
  }
  return {preview,pin,trigger:{onPointerEnter:enter,onPointerLeave:leave,onPointerCancel:leave,onKeyDown:cancel},
    panel:{onPointerEnter:cancel,onPointerLeave:leave,onPointerDown:pin,onFocus:pin}};
}
