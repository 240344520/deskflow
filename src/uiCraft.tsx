import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {AnimatePresence,animate,motion,useMotionValue,useReducedMotion,useSpring,useTransform,useVelocity} from 'motion/react';
import {playUiSound} from './uiSounds';
import './ui-craft.css';

/* ══ 1. Contextual Icon Morph ══════════════════════════════════════════════════
 * Adapted from Watermelon UI make-interfaces-feel-better craft spec:
 * scale 0.25 -> 1, opacity 0 -> 1, blur 4px -> 0, spring duration 0.3 bounce 0.
 * Uses initial={false} so first page render never flickers. */
export function IconMorph({iconKey,children,className=''}:{
  iconKey:string|number|boolean;
  children:ReactNode;
  className?:string;
}){
  const reduced=useReducedMotion();
  if(reduced){
    return <span className={`craft-icon-morph ${className}`}>{children}</span>;
  }
  return <span className={`craft-icon-morph ${className}`}>
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={String(iconKey)}
        className="craft-icon-morph-inner"
        initial={{opacity:0,scale:0.25,filter:'blur(4px)'}}
        animate={{opacity:1,scale:1,filter:'blur(0px)'}}
        exit={{opacity:0,scale:0.25,filter:'blur(4px)'}}
        transition={{type:'spring',duration:0.3,bounce:0}}>
        {children}
      </motion.span>
    </AnimatePresence>
  </span>;
}

/* ══ 2. Rolling Digits (Odometer) ══════════════════════════════════════════════
 * Inspired by Bencho rolling-counter (MIT): each numeric character lives inside
 * a masked 0–9 strip and glides smoothly when its digit changes, with zero
 * horizontal jitter thanks to tabular-nums. */
const DIGITS=['0','1','2','3','4','5','6','7','8','9'];

export function RollingDigits({value,className='',digitClassName='',colonClassName='desk-colon',secondaryFrom}:{
  value:string|number;
  className?:string;
  digitClassName?:string;
  colonClassName?:string;
  secondaryFrom?:number;
}){
  const text=String(value);
  const reduced=useReducedMotion();
  return <span className={`craft-rolling ${className}`}>
    {[...text].map((ch,idx)=>{
      const isSecondary=secondaryFrom!==undefined&&idx>=secondaryFrom;
      const isDigit=ch>='0'&&ch<='9';
      if(!isDigit){
        return <span key={`s-${idx}`} className={`craft-rolling-sep ${ch===':'?colonClassName:''} ${isSecondary?'craft-rolling-secondary':''}`} aria-hidden="true">{ch}</span>;
      }
      const d=Number(ch);
      if(reduced){
        return <span key={`d-${idx}`} className={`craft-rolling-static ${digitClassName} ${isSecondary?'craft-rolling-secondary':''}`} aria-hidden="true">{ch}</span>;
      }
      return <span key={`d-${idx}`} className={`craft-rolling-col ${digitClassName} ${isSecondary?'craft-rolling-secondary':''}`} aria-hidden="true">
        <span className="craft-rolling-strip" style={{transform:`translate3d(0,${-d*10}%,0)`}}>
          {DIGITS.map(n=><span key={n} className="craft-rolling-cell">{n}</span>)}
        </span>
      </span>;
    })}
  </span>;
}

/* ══ 3. Liquid Spring Toggle ═══════════════════════════════════════════════════
 * Inspired by Bencho liq-toggle (MIT): single crisp DOM droplet whose horizontal
 * motion velocity stretches it along its travel axis (area-preserving scaleX/Y).
 * Accessible role="switch", pointer drag + click, keyboard Space/Enter. */
const TOGGLE_TRAVEL=18;

export function LiquidToggle({checked,onChange,label,description,disabled=false,compact=false,className='',ariaLabel,name}:{
  checked:boolean;
  onChange:(next:boolean)=>void;
  label?:ReactNode;
  description?:ReactNode;
  disabled?:boolean;
  compact?:boolean;
  className?:string;
  ariaLabel?:string;
  name?:string;
}){
  const travel=compact?16:TOGGLE_TRAVEL;
  const reduced=useReducedMotion();
  const id=useId();
  const [dragging,setDragging]=useState(false);
  const grip=useRef<{pointerId:number;startX:number;startVal:number;moved:boolean}|null>(null);
  const x=useMotionValue(checked?travel:0);
  const vel=useVelocity(x);
  const smoothVel=useSpring(vel,{stiffness:420,damping:34,mass:0.55});
  const scaleX=useTransform(smoothVel,v=>reduced?1:1+Math.min(0.28,Math.abs(v)/720));
  const scaleY=useTransform(scaleX,sx=>1/sx);

  useEffect(()=>{
    if(dragging)return;
    const target=checked?travel:0;
    if(reduced){x.set(target);return;}
    const controls=animate(x,target,{type:'spring',stiffness:460,damping:30,mass:0.7});
    return ()=>controls.stop();
  },[checked,dragging,reduced,travel,x]);

  const commit=(next:boolean)=>{
    if(disabled||next===checked)return;
    playUiSound('latch',{pitch:next?1.08:0.92});
    onChange(next);
  };

  const control=<button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    disabled={disabled}
    data-checked={checked||undefined}
    data-compact={compact||undefined}
    data-dragging={dragging||undefined}
    className="craft-toggle-track"
    onClick={()=>{
      if(grip.current?.moved){grip.current=null;return;}
      commit(!checked);
    }}
    onPointerDown={e=>{
      if(disabled||e.button!==0)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      grip.current={pointerId:e.pointerId,startX:e.clientX,startVal:x.get(),moved:false};
    }}
    onPointerMove={e=>{
      const g=grip.current;
      if(!g||g.pointerId!==e.pointerId)return;
      const dx=e.clientX-g.startX;
      if(!g.moved&&Math.abs(dx)>3){g.moved=true;setDragging(true);}
      if(g.moved){
        x.set(Math.max(0,Math.min(travel,g.startVal+dx)));
      }
    }}
    onPointerUp={e=>{
      const g=grip.current;
      if(!g||g.pointerId!==e.pointerId)return;
      if(g.moved){
        const next=x.get()>=travel/2;
        setDragging(false);
        if(next!==checked)commit(next);
        else animate(x,checked?travel:0,{type:'spring',stiffness:460,damping:30,mass:0.7});
      }
      window.setTimeout(()=>{if(grip.current===g)grip.current=null;},0);
    }}
    onPointerCancel={()=>{
      if(grip.current){grip.current=null;setDragging(false);}
    }}>
    <motion.span className="craft-toggle-thumb" style={{x,scaleX,scaleY}}/>
  </button>;

  const hiddenInput=name?<input type="hidden" name={name} value="on" disabled={!checked}/>:null;
  if(!label&&!description)return <>{hiddenInput}{control}</>;
  return <div className={`craft-toggle-row ${className}`} data-disabled={disabled||undefined}>
    {hiddenInput}
    <label htmlFor={id} className="craft-toggle-label">
      <span>{label}</span>
      {description&&<em>{description}</em>}
    </label>
    {control}
  </div>;
}

/* ══ 4. Craft Status Bar (beUI StatusBar inspired) ═════════════════════════════
 * Segmented health indicator with hover/focus readout and sr-only data table. */
export type StatusSegment={
  id:string;
  label:string;
  status:'healthy'|'syncing'|'degraded'|'offline';
  detail:string;
};

const STATUS_LABEL:Record<StatusSegment['status'],string>={
  healthy:'正常',
  syncing:'同步中',
  degraded:'待同步',
  offline:'离线',
};

export function CraftStatusBar({segments,label}:{segments:StatusSegment[];label:string}){
  const [activeId,setActiveId]=useState<string|null>(null);
  const active=segments.find(s=>s.id===activeId)??null;
  const healthyCount=segments.filter(s=>s.status==='healthy').length;
  return <section className="craft-status-bar" aria-label={label}>
    <div className="craft-status-plot" role="list">
      {segments.map(seg=><button
        key={seg.id}
        type="button"
        role="listitem"
        className="craft-status-seg"
        data-status={seg.status}
        data-active={activeId===seg.id||undefined}
        aria-label={`${seg.label}：${STATUS_LABEL[seg.status]}（${seg.detail}）`}
        onPointerEnter={()=>setActiveId(seg.id)}
        onPointerLeave={()=>setActiveId(cur=>cur===seg.id?null:cur)}
        onFocus={()=>setActiveId(seg.id)}
        onBlur={()=>setActiveId(cur=>cur===seg.id?null:cur)}/>)}
    </div>
    <div className="craft-status-caption" aria-live="polite">
      {active?<>
        <span className="craft-status-dot" data-status={active.status}/>
        <strong>{active.label}</strong>
        <span>{active.detail}</span>
      </>:<>
        <span className="craft-status-dot" data-status={healthyCount===segments.length?'healthy':'degraded'}/>
        <span>{healthyCount}/{segments.length} 项子系统就绪 · 悬停刻度查看明细</span>
      </>}
    </div>
    <table className="sr-only">
      <caption>{label}</caption>
      <tbody>
        {segments.map(s=><tr key={s.id}><th>{s.label}</th><td>{STATUS_LABEL[s.status]}</td><td>{s.detail}</td></tr>)}
      </tbody>
    </table>
  </section>;
}

/* ══ 5. Craft Bar Chart (beUI BarChart inspired) ═══════════════════════════════
 * Spring-growing vertical bars with interactive hover/focus tooltip pill. */
export type CraftBarDatum={
  key:string;
  label:string;
  value:number;
  detail:string;
  highlight?:boolean;
};

export function CraftBarChart({data,label,className=''}:{
  data:CraftBarDatum[];
  label:string;
  className?:string;
}){
  const reduced=useReducedMotion();
  const [hovered,setHovered]=useState<string|null>(null);
  const max=Math.max(25,...data.map(d=>d.value));
  const active=data.find(d=>d.key===hovered)??data.find(d=>d.highlight)??null;
  return <div className={`craft-barchart ${className}`} role="region" aria-label={label}>
    <div className="craft-barchart-head">
      <span className="craft-barchart-title">{label}</span>
      <span className="craft-barchart-readout">{active?active.detail:'悬停查看每日明细'}</span>
    </div>
    <div className="craft-barchart-bars">
      {data.map((bar,idx)=>{
        const pct=Math.max(bar.value>0?14:5,Math.round((bar.value/max)*100));
        const isHot=hovered===bar.key;
        return <button
          key={bar.key}
          type="button"
          className="craft-barchart-col"
          data-highlight={bar.highlight||undefined}
          data-hot={isHot||undefined}
          aria-label={bar.detail}
          onPointerEnter={()=>setHovered(bar.key)}
          onPointerLeave={()=>setHovered(cur=>cur===bar.key?null:cur)}
          onFocus={()=>setHovered(bar.key)}
          onBlur={()=>setHovered(cur=>cur===bar.key?null:cur)}>
          <span className="craft-barchart-track">
            <motion.i
              className="craft-barchart-fill"
              initial={reduced?false:{scaleY:0}}
              animate={{scaleY:1}}
              transition={{type:'spring',stiffness:360,damping:28,delay:reduced?0:idx*0.035}}
              style={{height:`${pct}%`,transformOrigin:'bottom'}}/>
          </span>
          <small>{bar.label}</small>
        </button>;
      })}
    </div>
  </div>;
}
