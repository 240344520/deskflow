import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import './site-tooltip.css';

// One tooltip surface for the site and its same-origin native conversation.
// Uses HeroUI/Radix-style group warmup: first hover waits 320ms, gliding to
// an adjacent control within 450ms snaps in immediately (0ms) with smooth glide.
const COLD_DELAY_MS=320;
const WARM_WINDOW_MS=450;

export default function SiteTooltip({nativeFrame}:{nativeFrame:HTMLIFrameElement|null}){
  const [hint,setHint]=useState<{text:string;left:number;top:number;below:boolean;warm:boolean}>();
  const bubble=useRef<HTMLDivElement>(null);
  const controller=useRef<{
    timer?:ReturnType<typeof setTimeout>;
    active?:HTMLElement;
    position?:{left:number;top:number};
    escapeFocus:boolean;
    warmUntil:number;
    visible:boolean;
  }>({escapeFocus:false,warmUntil:0,visible:false});

  useLayoutEffect(()=>{
    const element=bubble.current;
    if(!element)return;
    if(hint){
      try{if(!element.matches(':popover-open'))element.showPopover();}catch{}
      const half=element.getBoundingClientRect().width/2;
      element.style.left=`${Math.max(half+12,Math.min(innerWidth-half-12,hint.left))}px`;
    }else{
      try{if(element.matches(':popover-open'))element.hidePopover();}catch{}
    }
  },[hint]);

  const install=(surface:Document,frame?:HTMLIFrameElement)=>{
    const popupSelector='dialog,[role="dialog"],[role="alertdialog"],[aria-modal="true"],[popover]:not(#site-tooltip)';
    const inPopup=(element:Element)=>{const popup=element.closest(popupSelector)||frame?.closest(popupSelector);return !!popup&&!(popup.matches('.page-media-editor')&&element.matches('button.account-icon'));};
    if(frame&&inPopup(frame))surface.documentElement.setAttribute('data-dialog-hints-disabled','');
    const state=controller.current,description=frame?surface.createElement('span'):undefined;
    if(description){description.id='site-tooltip';description.hidden=true;surface.body.append(description);}
    const hide=(cool=false)=>{
      clearTimeout(state.timer);
      if(state.visible&&!cool)state.warmUntil=Date.now()+WARM_WINDOW_MS;
      else if(cool)state.warmUntil=0;
      state.visible=false;
      if(state.active){
        state.active.ownerDocument.documentElement.removeAttribute('data-personal-tooltip-active');
        const ids=(state.active.getAttribute('aria-describedby')||'').split(' ').filter(id=>id&&id!=='site-tooltip');
        if(ids.length)state.active.setAttribute('aria-describedby',ids.join(' '));
        else state.active.removeAttribute('aria-describedby');
        state.active=undefined;
      }
      setHint(undefined);
    };
    const convert=(element:Element)=>{
      if(element.matches('iframe'))return;
      if(inPopup(element)){
        const text=element.getAttribute('title');
        if(text&&element.matches('button,[role=button],a')&&!element.hasAttribute('aria-label')&&!element.hasAttribute('aria-labelledby')&&!element.textContent?.trim())element.setAttribute('aria-label',text);
        element.removeAttribute('title');element.removeAttribute('data-site-tooltip');element.removeAttribute('data-site-tooltip-fixed');
        if(state.active===element)hide(true);
        return;
      }
      if(element.closest('.JObwrW_root,.JObwrW_trigger')){element.removeAttribute('title');element.removeAttribute('data-site-tooltip');element.removeAttribute('data-site-tooltip-fixed');return;}
      if(element.matches('[data-composer-input],[data-composer-placeholder],.uV2eYG_scroll,.uV2eYG_grow,textarea,[contenteditable="true"]')){element.removeAttribute('title');element.removeAttribute('data-site-tooltip');return;}
      const text=element.getAttribute('title');
      if(text){if(!element.hasAttribute('data-site-tooltip-fixed'))element.setAttribute('data-site-tooltip',text);element.removeAttribute('title');}
    };
    const show=(event:Event)=>{
      if(event.type==='focusin'&&state.escapeFocus){hide(true);return;}
      if(event.type==='pointerover')state.escapeFocus=false;
      if((event.target as HTMLElement)?.closest?.('.JObwrW_root,.JObwrW_trigger,[data-composer-input],[data-composer-placeholder],.uV2eYG_scroll,.uV2eYG_grow,textarea,[contenteditable="true"]')){hide();return;}
      const target=(event.target as HTMLElement)?.closest?.<HTMLElement>('[data-site-tooltip]');
      if(!target)return;
      if(inPopup(target)){hide(true);return;}
      if(event.type==='focusin'&&!target.matches(':focus-visible')){hide();return;}
      if(event.type==='pointerover'&&target.contains((event as PointerEvent).relatedTarget as Node))return;
      const wasWarm=state.visible||Date.now()<state.warmUntil;
      hide();
      state.active=target;
      const bounds=target.getBoundingClientRect(),offset=frame?frame.getBoundingClientRect():{left:0,top:0};
      const top=bounds.top+offset.top,below=top<60;
      state.position={left:bounds.left+offset.left,top};
      const reveal=()=>{
        if(!target.isConnected||inPopup(target)){hide(true);return;}
        if(target.hasAttribute('data-tooltip-overflow')){
          const part=target.dataset.tooltipOverflow;
          const label=(part==='strong'||part==='span'?target.querySelector<HTMLElement>(':scope > '+part):null)??target;
          if(label.clientWidth&&label.scrollWidth<=label.clientWidth){hide();return;}
        }
        const text=target.getAttribute('data-site-tooltip');
        if(!text){hide();return;}
        if(description)description.textContent=text;
        target.ownerDocument.documentElement.setAttribute('data-personal-tooltip-active','');
        target.setAttribute('aria-describedby',[target.getAttribute('aria-describedby'),'site-tooltip'].filter(Boolean).join(' '));
        state.visible=true;
        setHint({text,left:bounds.left+offset.left+bounds.width/2,top:below?bounds.bottom+offset.top+8:top-8,below,warm:wasWarm});
      };
      const delay=event.type==='focusin'||wasWarm?0:COLD_DELAY_MS;
      if(delay===0)reveal();
      else state.timer=setTimeout(reveal,delay);
    };
    const scroll=(event:Event)=>{
      const target=state.active,position=state.position;
      if(!target||!position||(frame&&target.ownerDocument!==surface))return;
      if(event.target===surface&&target.ownerDocument===surface){hide(true);return;}
      const bounds=target.getBoundingClientRect(),offset=(target.ownerDocument.defaultView?.frameElement as HTMLElement|null)?.getBoundingClientRect();
      if(Math.abs(bounds.left+(offset?.left||0)-position.left)>.5||Math.abs(bounds.top+(offset?.top||0)-position.top)>.5)hide(true);
    };
    const leave=(event:Event)=>{
      if(!state.active?.contains(event.target as Node))return;
      if(event.type==='pointerout'&&state.active?.contains((event as PointerEvent).relatedTarget as Node))return;
      hide();
    };
    const key=(event:KeyboardEvent)=>{state.escapeFocus=event.key==='Escape';if(state.escapeFocus)hide(true);};
    const hideCool=()=>hide(true);
    const hintTargets='[title],[data-site-tooltip],[data-site-tooltip-fixed]';
    surface.querySelectorAll(hintTargets).forEach(convert);
    const observer=new MutationObserver(records=>{
      for(const record of records){
        if(record.type==='attributes'){
          const target=record.target as Element;
          convert(target);
          if(['role','open','aria-modal'].includes(record.attributeName||''))target.querySelectorAll(hintTargets).forEach(convert);
        }else for(const node of record.addedNodes)if(node instanceof surface.defaultView!.Element){convert(node);node.querySelectorAll(hintTargets).forEach(convert);}
      }
    });
    observer.observe(surface.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['title','data-site-tooltip','data-site-tooltip-fixed','role','open','aria-modal']});
    surface.addEventListener('pointerover',show);
    surface.addEventListener('focusin',show);
    surface.addEventListener('pointerout',leave);
    surface.addEventListener('keydown',key,true);
    surface.addEventListener('visibilitychange',hideCool);
    surface.addEventListener('scroll',scroll,true);
    if(!frame)surface.defaultView!.addEventListener('resize',hideCool);
    for(const event of ['focusout','pointerdown'])surface.addEventListener(event,event==='focusout'?leave:hideCool,true);
    return()=>{
      if(state.active?.ownerDocument===surface)hide(true);
      description?.remove();
      if(frame)surface.documentElement.removeAttribute('data-dialog-hints-disabled');
      observer.disconnect();
      surface.removeEventListener('pointerover',show);
      surface.removeEventListener('focusin',show);
      surface.removeEventListener('pointerout',leave);
      surface.removeEventListener('keydown',key,true);
      surface.removeEventListener('visibilitychange',hideCool);
      surface.removeEventListener('scroll',scroll,true);
      if(!frame)surface.defaultView!.removeEventListener('resize',hideCool);
      for(const event of ['focusout','pointerdown'])surface.removeEventListener(event,event==='focusout'?leave:hideCool,true);
    };
  };
  useEffect(()=>install(document),[]);
  useEffect(()=>{const doc=nativeFrame?.contentDocument;if(doc)return install(doc,nativeFrame!);},[nativeFrame]);
  return <div
    ref={bubble}
    id="site-tooltip"
    className="site-tooltip"
    data-warm={hint?.warm||undefined}
    data-below={hint?.below||undefined}
    popover="manual"
    role="tooltip"
    style={hint?{left:hint.left,top:hint.top,transform:`translate(-50%,${hint.below?'0':'-100%'})`}:undefined}>
    {hint?.text}
  </div>;
}
