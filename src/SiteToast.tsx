import {useCallback,useEffect,useRef,useState} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {X,Info,CheckCircle2,TriangleAlert,CircleX} from 'lucide-react';
import './site-toast.css';
import {noticeActionTone} from './noticeAction';
import {playUiSound} from './uiSounds';

type Notice={
  id?:string;
  actions?:{label:string;run:()=>void}[];
  type?:'info'|'success'|'warning'|'error';
  kind?:'completion';
  text:string;
  title?:string;
  holdMs?:number;
  action?:{label:string;run:()=>void};
};

type StackItem=Notice&{_uid:number};

const MAX_STACK=3;
const STACK_SPRING={type:'spring',stiffness:380,damping:34,mass:1} as const;

export function showSiteToast(notice:Notice){window.dispatchEvent(new CustomEvent('site-toast',{detail:notice}));}
export function clearSiteToast(kind:string){window.dispatchEvent(new CustomEvent('site-toast-clear',{detail:kind}));}
export { SiteToast as SiteToastHost };

export default function SiteToast(){
  const reduced=useReducedMotion();
  const serial=useRef(0);
  const stackHost=useRef<HTMLDivElement>(null);
  const completionSurface=useRef<HTMLDivElement>(null);

  const [stack,setStack]=useState<StackItem[]>([]);
  const [expanded,setExpanded]=useState(false);
  const timers=useRef<Map<number,ReturnType<typeof setTimeout>>>(new Map());
  const paused=useRef(false);

  const [completion,setCompletion]=useState<StackItem|null>(null);
  const [completionClosing,setCompletionClosing]=useState(false);
  const completionTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);

  const clearTimer=(uid:number)=>{
    const t=timers.current.get(uid);
    if(t){clearTimeout(t);timers.current.delete(uid);}
  };

  const dismissStackItem=useCallback((uid:number)=>{
    clearTimer(uid);
    setStack(prev=>prev.filter(item=>item._uid!==uid));
  },[]);

  const scheduleItem=useCallback((item:StackItem)=>{
    clearTimer(item._uid);
    if(paused.current)return;
    const ms=item.holdMs??(item.action||item.actions?.length?5200:4000);
    timers.current.set(item._uid,setTimeout(()=>dismissStackItem(item._uid),ms));
  },[dismissStackItem]);

  const pauseAll=()=>{
    paused.current=true;
    for(const t of timers.current.values())clearTimeout(t);
    timers.current.clear();
  };

  const resumeAll=(items:StackItem[])=>{
    paused.current=false;
    for(const item of items)scheduleItem(item);
  };

  const pauseCompletion=()=>clearTimeout(completionTimer.current);
  const dismissCompletion=useCallback(()=>{
    pauseCompletion();
    if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)setCompletionClosing(true);
    else setCompletion(null);
  },[]);
  const expireCompletion=useCallback(()=>{
    pauseCompletion();
    if(!completionClosing&&!completionSurface.current?.matches(':hover,:focus-within')){
      completionTimer.current=setTimeout(dismissCompletion,completion?.holdMs??4000);
    }
  },[completion?.holdMs,completionClosing,dismissCompletion]);

  useEffect(()=>{
    const show=(event:Event)=>{
      const value=(event as CustomEvent<Notice>).detail;
      if(!value?.text)return;
      const uid=++serial.current;
      const entry:StackItem={...value,_uid:uid};
      if(value.kind==='completion'){
        pauseCompletion();
        setCompletionClosing(false);
        setCompletion(entry);
        playUiSound('glint',{volume:0.75});
        return;
      }
      const kind=value.type&&['success','warning','error'].includes(value.type)?value.type:'info';
      playUiSound(kind==='success'?'landed':kind==='warning'?'bump':kind==='error'?'sigh':'plop',{volume:0.65});
      setStack(prev=>{
        const filtered=prev.filter(it=>(!value.id||it.id!==value.id)&&it.text!==value.text);
        const next=[entry,...filtered].slice(0,MAX_STACK);
        for(const old of prev){
          if(!next.some(n=>n._uid===old._uid))clearTimer(old._uid);
        }
        return next;
      });
      scheduleItem(entry);
    };
    const clear=(event:Event)=>{
      const key=(event as CustomEvent).detail;
      setCompletion(cur=>cur?.kind===key||cur?.id===key?null:cur);
      setStack(prev=>{
        const next=prev.filter(it=>it.kind!==key&&it.id!==key);
        for(const old of prev){
          if(!next.some(n=>n._uid===old._uid))clearTimer(old._uid);
        }
        return next;
      });
    };
    window.addEventListener('site-toast',show);
    window.addEventListener('site-toast-clear',clear);
    return ()=>{
      pauseAll();
      pauseCompletion();
      window.removeEventListener('site-toast',show);
      window.removeEventListener('site-toast-clear',clear);
    };
  },[scheduleItem]);

  useEffect(()=>{
    const host=stackHost.current;
    if(!host)return;
    if(stack.length>0){
      try{if(!host.matches(':popover-open'))host.showPopover();}catch{}
    }else{
      setExpanded(false);
      try{if(host.matches(':popover-open'))host.hidePopover();}catch{}
    }
  },[stack.length]);

  useEffect(()=>{
    if(completion){
      try{completionSurface.current?.showPopover();}catch{}
      expireCompletion();
    }
    return pauseCompletion;
  },[completion,expireCompletion]);

  useEffect(()=>{
    if(!completionClosing)return;
    const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
    const finish=()=>{if(mq.matches)setCompletion(null);};
    finish();
    mq.addEventListener('change',finish);
    return ()=>mq.removeEventListener('change',finish);
  },[completionClosing]);

  const stackRef=useRef(stack);
  stackRef.current=stack;

  return <>
    <div
      ref={stackHost}
      popover="manual"
      className="site-toast-stack"
      data-expanded={expanded||undefined}
      data-count={stack.length}
      role="region"
      aria-label="系统提示"
      onPointerEnter={()=>{setExpanded(true);pauseAll();}}
      onPointerLeave={()=>{setExpanded(false);resumeAll(stackRef.current);}}
      onFocus={()=>{setExpanded(true);pauseAll();}}
      onBlur={e=>{
        if(!stackHost.current?.contains(e.relatedTarget as Node|null)){
          setExpanded(false);
          resumeAll(stackRef.current);
        }
      }}>
      <AnimatePresence initial={false}>
        {stack.map((item,idx)=>{
          const type=item.type&&['success','warning','error'].includes(item.type)?item.type:'info';
          const Icon={info:Info,success:CheckCircle2,warning:TriangleAlert,error:CircleX}[type];
          const actions=item.actions??(item.action?[item.action]:[]);
          const isFront=idx===0;
          const y=expanded?idx*58:idx*10;
          const scale=expanded?1:1-idx*0.045;
          const opacity=expanded?1:1-idx*0.14;
          return <motion.div
            key={item._uid}
            className="site-toast site-toast-stacked"
            data-notice-type={type}
            data-front={isFront||undefined}
            role={type==='error'?'alert':'status'}
            style={{zIndex:MAX_STACK-idx}}
            initial={reduced?{opacity:0}:{opacity:0,y:-24,scale:0.96}}
            animate={reduced?{opacity,y,scale}:{opacity,y,scale}}
            exit={reduced?{opacity:0}:{opacity:0,y:-18,scale:0.94}}
            transition={reduced?{duration:0.12}:STACK_SPRING}
            drag={reduced?false:'x'}
            dragConstraints={{left:0,right:0}}
            dragElastic={0.45}
            onDragEnd={(_,info)=>{
              if(Math.abs(info.offset.x)>64||Math.abs(info.velocity.x)>380){
                dismissStackItem(item._uid);
              }
            }}>
            <Icon className="site-toast-icon" size={16} aria-hidden="true"/>
            <span className="site-toast-message">{item.text}</span>
            {actions.map((action,index)=><button
              key={index}
              type="button"
              data-notice-action={noticeActionTone(action.label)}
              onClick={()=>{
                dismissStackItem(item._uid);
                action.run();
              }}>{action.label}</button>)}
            {stack.length>1&&<button
              type="button"
              className="site-toast-dismiss"
              aria-label="关闭此条提示"
              onClick={()=>dismissStackItem(item._uid)}><X size={13}/></button>}
          </motion.div>;
        })}
      </AnimatePresence>
    </div>

    {completion&&<div
      key={completion._uid}
      ref={completionSurface}
      data-closing={completionClosing||undefined}
      onAnimationEnd={event=>{if(completionClosing&&event.target===event.currentTarget)setCompletion(null);}}
      popover="manual"
      className="site-toast site-toast-completion"
      role="status"
      onMouseEnter={pauseCompletion}
      onMouseLeave={expireCompletion}
      onFocus={pauseCompletion}
      onBlur={expireCompletion}>
      <button className="site-toast-preview" aria-label={completion.action?.label||'打开'} onClick={()=>{pauseCompletion();setCompletion(null);completion.action?.run();}}>
        <img src="/favicon.svg" alt="DeskFlow" width={32} height={32} loading="lazy" decoding="async"/>
        <span className="site-toast-copy">
          <strong>{completion.title||'回复已完成'}</strong>
          <span>{completion.text}</span>
        </span>
      </button>
      <button className="site-toast-close" aria-label="关闭结果提示" onClick={dismissCompletion}><X size={16}/></button>
    </div>}
  </>;
}
