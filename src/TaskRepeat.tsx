import {useLayoutEffect,useRef,useState} from 'react';
import {Repeat2} from 'lucide-react';
import {DateField,Field,type Choice} from './WorkbenchFields';
import {repeatChoices} from './WorkbenchTaskExtras';
import {lunarLabel,type Cycle} from '../server/task-cycle.mjs';
import {motionAllowed} from './workbenchMotion';

type Props={onDate?:(date:string)=>void;rule:string;date:string;cycle:Cycle;setCycle:(c:Cycle)=>void;change:(r:string)=>void};
const weekdays='一二三四五六日';
function summary({rule,date,cycle:c}:Props){
  if(rule==='every year')return c.lunar?'每年 · 农历'+(date?lunarLabel(c.anchor||date):''):'每年 · 公历'+(date?date.slice(5).replace('-','月')+'日':'');
  if(rule==='custom'){
    if(c.last)return '每月最后一天';
    if(c.weekdays)return '每周'+[...weekdays].filter((_,i)=>c.weekdays!.includes(String(i+1))).join('、');
    return '每 '+(c.step||1)+' 天';
  }
  return repeatChoices.find(([key])=>key===rule)?.[1]??rule;
}

export function TaskRepeat(props:Props){
  return <div className="planner-row"><Repeat2 size={16} aria-hidden="true"/>
    <Field label="重复" text={summary(props)} panelWidth={380}>
      {close=><RepeatPanel {...props} close={close}/>}
    </Field>
  </div>;
}

function Choices({label,value,items,select}:{label:string;value:string;items:Choice[];select:(v:string)=>void}){
  return <div className="cycle-group" role="group" aria-label={label}>
    <strong>{label}</strong>
    <div className="cycle-buttons">{items.map(([key,text])=>
      <button type="button" key={key} aria-pressed={value===key} onClick={()=>select(key)}>{text}</button>)}</div>
  </div>;
}

function RepeatPanel(props:Props&{close:()=>void}){
  const [rule,change]=useState(props.rule);
  const [cycle,setCycle]=useState(props.cycle);
  const [date,setDate]=useState(props.date);
  const body=useRef<HTMLDivElement>(null);
  const height=useRef(0);
  useLayoutEffect(()=>{
    const el=body.current!;
    const active=el.getAnimations().find(a=>a.id==='repeat-size');
    const from=active?el.offsetHeight:height.current;
    active?.cancel();
    const to=height.current=el.offsetHeight;
    if(from&&from!==to&&motionAllowed())el.animate({height:[from+'px',to+'px']},{id:'repeat-size',duration:220,easing:'cubic-bezier(.2,.7,.2,1)'});
  },[rule,cycle,date]);
  const end=cycle.until!==undefined?'until':cycle.count!==undefined?'count':'never';
  const custom=cycle.last?'last':cycle.weekdays!==undefined?'week':'days';
  const limit={lunar:cycle.lunar,count:cycle.count,until:cycle.until};
  const invalid=rule&&(!date?'请选择首次日期':cycle.weekdays===''?'请选择星期':
    end==='until'&&(!cycle.until||cycle.until<date)?'截止日期不能早于首次日期':
    end==='count'&&(!Number.isInteger(cycle.count)||!cycle.count||cycle.count<1||cycle.count>9999)?'次数应为 1 到 9999 的整数':
    cycle.step!==undefined&&(!Number.isInteger(cycle.step)||cycle.step<1||cycle.step>365)?'天数应为 1 到 365 的整数':'');
  function apply(){
    if(invalid)return;
    if(rule&&date!==props.date)props.onDate?.(date);
    props.change(rule);
    props.setCycle(rule?cycle:cycle.lunar?{lunar:true}:{});
    props.close();
  }
  return <div className="repeat-panel" onKeyDown={e=>{
    if(e.key==='Enter'&&e.target instanceof HTMLInputElement){e.preventDefault();apply();}
  }}>
    <div ref={body} className="cycle-body">
      <Choices label="重复频率" value={rule} items={rule&&!repeatChoices.some(([k])=>k===rule)?[[rule,rule],...repeatChoices]:repeatChoices}
        select={v=>{
          if(v===rule)return;
          change(v);
          setCycle(v===props.rule?{...props.cycle,lunar:cycle.lunar}:v==='custom'?{...limit,step:2}:limit);

        }}/>
      {rule&&<>
        {!props.date&&<DateField label="首次日期" allDay value={date} lunar={!!cycle.lunar}
          onCalendar={lunar=>setCycle(c=>({...c,lunar}))} onChange={d=>{setDate(d);setCycle(c=>({...c,anchor:d}))}}/>}
        {rule==='custom'&&<>
          <Choices label="周期" value={custom} items={[[ 'days','间隔天数'],['week','指定星期'],['last','每月最后一天']]}
            select={v=>{if(v!==custom)setCycle({...limit,...(v==='days'?{step:2}:v==='week'?{weekdays:'1'}:{last:true})})}}/>
          {custom==='days'&&<label>每隔几天<input type="number" min={1} max={365} value={cycle.step??1} onChange={e=>setCycle({...cycle,step:+e.target.value})}/></label>}
          {custom==='week'&&<div className="cycle-buttons" role="group" aria-label="星期">{[...weekdays].map((w,i)=>{
            const k=String(i+1),days=cycle.weekdays||'',active=days.includes(k);
            return <button type="button" key={k} aria-pressed={active} onClick={()=>setCycle({...cycle,weekdays:active?days.replace(k,''):days+k})}>{w}</button>;
          })}</div>}
        </>}
        <Choices label="结束条件" value={end} items={[[ 'never','永不'],['until','指定日期'],['count','指定次数']]}
          select={v=>{if(v!==end)setCycle({...cycle,until:v==='until'?'':undefined,count:v==='count'?2:undefined})}}/>
        {end==='until'&&<DateField label="截止日期" allDay value={cycle.until||''} onChange={until=>setCycle({...cycle,until})}/>}
        {end==='count'&&<label>次数（含本次）<input type="number" min={1} max={9999} value={cycle.count} onChange={e=>setCycle({...cycle,count:+e.target.value})}/></label>}
        {invalid&&<small role="status">{invalid}</small>}
      </>}
    </div>
    <div className="cycle-actions">
      <button type="button" onClick={props.close}>取消</button>
      <button type="button" disabled={!!invalid} onClick={apply}>完成</button>
    </div>
  </div>;
}
