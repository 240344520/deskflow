import {useHoverChoice} from './useHoverChoice';
import {lazy,Suspense,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {CalendarDays,ChevronDown} from 'lucide-react';
import {useFieldMenu} from './useFieldMenu';

const loadPanels=()=>import('./WorkbenchFieldPanels');
const Options=lazy(()=>loadPanels().then(m=>({default:m.Options})));
const DatePanel=lazy(()=>loadPanels().then(m=>({default:m.DatePanel})));

const ColorPanel=lazy(()=>import('./WorkbenchColorPanel'));

export function ColorChoice({label,value,onChange,mini=false}:{label:string;value:string;onChange:(hex:string)=>void;mini?:boolean}){
  return <Field label={label} text={value} color compact={mini}>
    {close=><ColorPanel {...{label,value,onChange,close}}/>}
  </Field>;
}

function Field({label,text,date,compact,color,disabled,labelHint,labelClass,children}:{
  label:string;text:string;disabled?:boolean;labelHint?:string;labelClass?:string;color?:boolean;date?:boolean;compact?:boolean;children:(close:()=>void,preview:boolean)=>ReactNode
}){
  const {trigger,panel,menu}=useFieldMenu();
  const anchor=useRef<HTMLButtonElement>(null);
  const [parent,setParent]=useState<Element|null>(null);
  const open=trigger['aria-expanded'];
  const hover=useHoverChoice(open,()=>{
    if(menu.current?.isConnected&&!anchor.current?.disabled)menu.current.showPopover();
  },()=>menu.current?.hidePopover(),!date&&!color&&!disabled);
  useLayoutEffect(()=>setParent(anchor.current!.closest('dialog')),[]);
  useLayoutEffect(()=>{
    if(!open)return;
    const button=anchor.current!,popup=menu.current!;
    function place(){
      const rect=button.getBoundingClientRect();
      popup.style.width=(color?276:date?Math.max(310,rect.width):Math.max(144,rect.width))+'px';
      const {offsetWidth:w,offsetHeight:h}=popup;
      const below=innerHeight-rect.bottom-14;
      const top=h<=below||below>=rect.top-14?rect.bottom+6:rect.top-h-6;
      popup.style.left=Math.max(8,Math.min(color?rect.right-w:rect.left,innerWidth-w-8))+'px';
      popup.style.top=Math.max(8,Math.min(top,innerHeight-h-8))+'px';
    }
    place();
    const observer=new ResizeObserver(place);
    observer.observe(popup);
    // A scroll event queued while revealing the trigger can arrive after opening.
    const start=button.getBoundingClientRect();
    const scroll=(event:Event)=>{
      if(popup.contains(event.target as Node))return;
      const rect=button.getBoundingClientRect();
      if(Math.abs(rect.top-start.top)>1||Math.abs(rect.left-start.left)>1)popup.hidePopover();
    };
    window.addEventListener('resize',place);
    parent?.addEventListener('scroll',scroll,true);
    return ()=>{
      observer.disconnect();
      window.removeEventListener('resize',place);
      parent?.removeEventListener('scroll',scroll,true);
    };
  },[open,parent,date,color,menu]);
  function close(){
    menu.current?.hidePopover();
    anchor.current?.focus({preventScroll:true});
  }
  const button=<button type="button" ref={anchor} disabled={disabled} {...trigger} {...hover.trigger}
    onPointerEnter={e=>{if(!color&&!disabled&&e.pointerType==='mouse')void loadPanels().catch(()=>{});hover.trigger.onPointerEnter(e);}}
    onClick={e=>{if(hover.pin()&&open){e.preventDefault();menu.current?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]')?.focus();}}} popoverTarget={panel.id}
    className={color?'desk-color-button':compact?'desk-compact-choice':'desk-choice'} aria-label={label}
    aria-haspopup={date||color?'dialog':'listbox'}>
    {color?<><span className="desk-spectrum"><span style={{background:text}}/></span>
      {!compact&&<>{text.toUpperCase()}<ChevronDown size={14}/></>}</>:<><span data-placeholder={!text||undefined}>{text||(label==='事项时间'?'设置事项时间':'选择日期和时间')}</span>{date?<CalendarDays size={17}/>:<ChevronDown size={15}/>}</>}
  </button>;
  return <>
    {color&&!compact?<div className="desk-check">{label}{button}</div>:compact?button:<label className={labelClass}>{labelHint?<span className="desk-choice-heading">{label}<small>{labelHint}</small></span>:label}{button}</label>}
    {parent&&createPortal(<div {...panel} {...hover.panel} popover="auto" className="desk-field-popup" role={date||color?'dialog':undefined}
      aria-label={date||color?label:undefined} onKeyDown={e=>{
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
      }}>{open&&<Suspense fallback={<span className="pending-status" role="status">加载中…</span>}>{children(close,hover.preview.current)}</Suspense>}</div>,parent)}
  </>;
}

export type Choice=readonly [string,string];
export function ChoiceField({label,name,value,options,compact,onChange,disabled,labelHint,labelClass}:{
  label:string;disabled?:boolean;labelHint?:string;labelClass?:string;name?:string;value:string;options:readonly Choice[];compact?:boolean;onChange?:(key:string)=>void
}){
  const [local,setLocal]=useState(value);
  const selected=onChange?value:local;
  const current=options.find(([key])=>key===selected)??options[0];
  if(!current)return null;
  return <>
    {name&&<input type="hidden" name={name} value={current[0]}/>}
    <Field label={label} text={current[1]} compact={compact} disabled={disabled} labelHint={labelHint} labelClass={labelClass}>{(close,preview)=>
      <Options preview={preview} label={label} options={options} value={current[0]} change={onChange??setLocal} close={close}/>}
    </Field>
  </>;
}

export type DateProps={label:string;value:string;allDay?:boolean;fixedDay?:string;zone?:string;onChange:(value:string)=>void};
export function DateField(props:DateProps){
  return <Field label={props.label} text={props.fixedDay?(props.value.slice(11)||'选择事项时间'):props.value.replace('T','  ')} date>{close=>
    <DatePanel {...props} close={close}/>}
  </Field>;
}
