import {Lunar,LunarYear,Solar} from 'lunar-typescript';
import {ChoiceField,DateField} from './WorkbenchFields';
import {repeatChoices} from './WorkbenchTaskExtras';
import {nextDay,lunarLabel,type Cycle} from '../server/task-cycle.mjs';
import {Repeat2} from 'lucide-react';

export function TaskRepeat({rule,date,cycle,setCycle,change,onDate}:{onDate?:(date:string)=>void;rule:string;date:string;cycle:Cycle;setCycle:(c:Cycle)=>void;change:(r:string)=>void}){
  const lunar=rule==='every year'&&cycle.lunar&&date&&onDate?Solar.fromDate(new Date(date+'T12:00')).getLunar():undefined;
  const months=lunar?LunarYear.fromYear(lunar.getYear()).getMonthsInYear():[];
  const selected=months.find(m=>m.getMonth()===lunar?.getMonth());
  function pick(month:number,day:number){
    const m=months.find(m=>m.getMonth()===month);
    if(!m||!lunar)return;
    const anchor=Lunar.fromYmd(lunar.getYear(),month,Math.min(day,m.getDayCount())).getSolar().toYmd();
    onDate?.(anchor);
    setCycle({...cycle,anchor});
  }
  const end=cycle.until!==undefined?'until':cycle.count!==undefined?'count':'never';
  const custom=cycle.last?'last':cycle.weekdays!==undefined?'week':'days';
  const next=date&&rule&&nextDay(date,rule,cycle);
  return <>
    <div className="planner-row"><Repeat2 size={16}/><ChoiceField label="重复" value={rule} onChange={v=>{change(v);setCycle(v==='custom'?{step:2}:{});}}
      options={rule&&!repeatChoices.some(([k])=>k===rule)?[[rule,rule],...repeatChoices]:repeatChoices}/></div>
    {rule&&<div className="planner-cycle">
      {rule==='every year'&&<ChoiceField label="历法" value={cycle.lunar?'lunar':'solar'} options={[[ 'solar','公历'],['lunar','农历'+(date?' · '+lunarLabel(cycle.anchor||date):'')]]}
        onChange={v=>setCycle({...cycle,anchor:date||undefined,lunar:v==='lunar'})}/>}
      {lunar&&selected&&<>
        <ChoiceField label="农历月" value={String(lunar.getMonth())} onChange={v=>pick(+v,lunar.getDay())}
          options={months.map(m=>[String(m.getMonth()),Lunar.fromYmd(lunar.getYear(),m.getMonth(),1).getMonthInChinese()+'月'])}/>
        <ChoiceField label="农历日" value={String(lunar.getDay())} onChange={v=>pick(lunar.getMonth(),+v)}
          options={Array.from({length:selected.getDayCount()},(_,i)=>[String(i+1),Lunar.fromYmd(lunar.getYear(),lunar.getMonth(),i+1).getDayInChinese()])}/>
      </>}
      {rule==='custom'&&<>
        <ChoiceField label="周期" value={custom} options={[[ 'days','间隔天数'],['week','指定星期'],['last','每月最后一天']]}
          onChange={v=>setCycle({count:cycle.count,until:cycle.until,...(v==='days'?{step:2}:v==='week'?{weekdays:'1'}:{last:true})})}/>
        {custom==='days'&&<label>每隔（天）<input type="number" min={1} max={365} value={cycle.step??1} onChange={e=>setCycle({...cycle,step:+e.target.value})}/></label>}
        {custom==='week'&&<div className="planner-week">{[...'一二三四五六日'].map((w,i)=>{
          const k=String(i+1),days=cycle.weekdays||'',active=days.includes(k);
          return <button type="button" key={k} aria-pressed={active} onClick={()=>setCycle({...cycle,weekdays:active?days.replace(k,''):days+k})}>{w}</button>;
        })}</div>}
      </>}
      <ChoiceField label="结束" value={end} options={[[ 'never','永不结束'],['until','指定日期'],['count','指定次数']]}
        onChange={v=>setCycle({...cycle,until:v==='until'?'':undefined,count:v==='count'?2:undefined})}/>
      {end==='until'&&<DateField label="截止日期" allDay value={cycle.until||''} onChange={until=>setCycle({...cycle,until})}/>}
      {end==='count'&&<label>次数（含本次）<input type="number" min={1} max={9999} value={cycle.count} onChange={e=>setCycle({...cycle,count:+e.target.value})}/></label>}
      <small>{!date?'请先设置首次日期':next?'下次 · '+next:'本次为最后一次'}</small>
    </div>}
  </>;
}
