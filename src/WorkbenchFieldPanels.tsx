import {Solar} from 'lunar-typescript';
import {MonthGrid,useMonthDays} from './WorkbenchMonth';
import {useState,useRef,useLayoutEffect} from 'react';
import type {Choice,DateProps} from './WorkbenchFields';
import {Check,ChevronLeft,ChevronRight,Sun,Moon} from 'lucide-react';
import {Button,Calendar,CalendarCell,CalendarGrid,DateInput,DateSegment,Heading,I18nProvider,ListBox,ListBoxItem,TimeField} from 'react-aria-components';
import {getLocalTimeZone,parseDate,parseTime,today,type Time} from '@internationalized/date';

export function Options({label,options,value,change,close}:{
  label:string;options:readonly Choice[];value:string;change:(key:string)=>void;close:()=>void
}){
  return <ListBox aria-label={label} autoFocus selectionMode="single" disallowEmptySelection
    selectedKeys={['v:'+value]} onSelectionChange={keys=>{
      if(keys==='all'||!keys.size)return;
      const id=[...keys][0];
      const key=String(id).slice(2);
      close();
      if(key!==value)change(key);
    }}>
    {options.map(([key,title])=><ListBoxItem key={key} id={'v:'+key} textValue={title} onPress={key===value?close:undefined}>
      {title}{key===value&&<Check size={16}/>}
    </ListBoxItem>)}
  </ListBox>;
}

function lunarOf(day:string){
  const [y,m,d]=day.split('-').map(Number);
  return Solar.fromYmd(y,m,d).getLunar();
}

function TaskMonth({value,select}:{value:string;select:(day:string)=>void}){
  const [cursor,move]=useState(()=>parseDate(value));
  const days=useMonthDays(cursor.year,cursor.month-1);
  const root=useRef<HTMLDivElement>(null);
  const focus=useRef(false);
  useLayoutEffect(()=>{
    if(focus.current)root.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus({preventScroll:true});
    focus.current=false;
  },[cursor]);
  return <div ref={root}>
    <div className="desk-month-nav">
      <button type="button" aria-label="上个月" onClick={()=>move(cursor.subtract({months:1}))}><ChevronLeft size={17}/></button>
      <h2 aria-live="polite">{cursor.year} 年 {cursor.month} 月</h2>
      <button type="button" aria-label="下个月" onClick={()=>move(cursor.add({months:1}))}><ChevronRight size={17}/></button>
    </div>
    <MonthGrid days={days} cell={date=>({
      'aria-pressed':date===value,tabIndex:date===cursor.toString()?0:-1,
      onClick:()=>{move(parseDate(date));select(date);},
      onKeyDown:e=>{
        const delta:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
        if(!delta[e.key]&&e.key!=='PageDown'&&e.key!=='PageUp')return;
        e.preventDefault();
        focus.current=true;
        move(cursor.add(delta[e.key]?{days:delta[e.key]}:{months:e.key==='PageUp'?-1:1}));
      }
    })}/>
  </div>;
}

export function DatePanel({lunar=false,onCalendar,onClear,onDay,onEnd,shortcuts,value,fixedDay,allDay,onChange,close,label,zone=getLocalTimeZone()}:DateProps&{close:()=>void}){
  const [day,clock]=(value||fixedDay||'').split('T');
  const [date,pick]=useState(()=>day?parseDate(day):today(zone));
  const [time,setTime]=useState<Time|null>(()=>parseTime(clock||'09:00'));
  const [revision,reset]=useState(0);
  const [useLunar,switchTo]=useState(lunar);
  const selected=onCalendar?lunarOf(date.toString()):null;
  function commit(){if(useLunar!==lunar)onCalendar?.(useLunar);close();}
  return <I18nProvider locale="zh-CN">
    {selected&&<div className="calendar-mode cycle-buttons" role="group" aria-label="历法">
      <button type="button" aria-pressed={!useLunar} onClick={()=>switchTo(false)}><Sun aria-hidden="true" size={16}/>公历</button>
      <button type="button" aria-pressed={useLunar} onClick={()=>switchTo(true)}><Moon aria-hidden="true" size={16}/>农历</button>
    </div>}
    {fixedDay?(!selected&&<strong>{fixedDay}</strong>):selected?<TaskMonth key={revision} value={date.toString()} select={v=>pick(parseDate(v))}/>:<Calendar aria-label={label} autoFocus value={date} onChange={pick}>
      <div className="desk-month-nav">
        <Button slot="previous" aria-label="上个月"><ChevronLeft size={17}/></Button>
        <Heading/>
        <Button slot="next" aria-label="下个月"><ChevronRight size={17}/></Button>
      </div>
      <CalendarGrid>{day=><CalendarCell date={day}/>}</CalendarGrid>
    </Calendar>}
    {selected&&<div className="calendar-match"><span data-primary={!useLunar}>公历 {date.toString()}</span> · <span data-primary={useLunar}>农历 {selected.getYear()}年{selected.getMonthInChinese()}月{selected.getDayInChinese()}</span></div>}
    {shortcuts&&<div className="planner-shortcuts">{shortcuts.map(([name,v])=><button type="button" key={name} onClick={()=>{onChange(v);commit();}}>{name}</button>)}</div>}
    {(onDay||onClear)&&<div className="planner-shortcuts planner-actions">
      {onDay&&<>
      <button type="button" onClick={()=>{onDay(date.toString(),false);commit();}}>仅日期</button>
      <button type="button" onClick={()=>{onDay(date.toString(),true);commit();}}>全天</button>
      {onEnd&&<button type="button" disabled={!time} onClick={()=>{onEnd(date.toString()+'T'+time!.toString().slice(0,5));commit();}}>＋ 结束时间</button>}
      </>}
      {onClear&&<button type="button" onClick={()=>{onClear();close();}}>{onDay?'清除时间':'清除结束时间'}</button>}
    </div>}
    <div className="desk-date-actions">
      {!fixedDay&&<button type="button" onClick={()=>{pick(today(zone));reset(n=>n+1)}}>今天</button>}
      {!allDay&&<TimeField aria-label="时间" hourCycle={24} value={time} onChange={setTime}>
        <DateInput>{segment=><DateSegment segment={segment}/>}</DateInput>
      </TimeField>}
      <button type="button" disabled={!allDay&&!time} onClick={()=>{
        onChange(date.toString()+(allDay?'':'T'+time!.toString().slice(0,5)));
        commit();
      }}>确定</button>
    </div>
  </I18nProvider>;
}
