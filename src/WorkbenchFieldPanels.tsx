import {Solar,Lunar,LunarMonth} from 'lunar-typescript';
import {useState} from 'react';
import type {Choice,DateProps} from './WorkbenchFields';
import {Check,ChevronLeft,ChevronRight} from 'lucide-react';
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

function LunarGrid({value,select}:{value:string;select:(day:string)=>void}){
  const [month,move]=useState(()=>{
    const l=lunarOf(value);
    return LunarMonth.fromYm(l.getYear(),l.getMonth())!;
  });
  const first=Lunar.fromYmd(month.getYear(),month.getMonth(),1);
  const start=first.getSolar();
  return <>
    <div className="desk-month-nav">
      <button type="button" aria-label="上个月" onClick={()=>move(month.next(-1)??month)}><ChevronLeft size={17}/></button>
      <h2 aria-live="polite">{month.getYear()}年 {first.getMonthInChinese()}月</h2>
      <button type="button" aria-label="下个月" onClick={()=>move(month.next(1)??month)}><ChevronRight size={17}/></button>
    </div>
    <div className="lunar-days" role="group" aria-label="农历日期">
      {[...'日一二三四五六'].map(w=><span key={w}>{w}</span>)}
      {Array.from({length:month.getDayCount()},(_,i)=>{
        const day=start.next(i),iso=day.toYmd();
        return <button type="button" key={iso} style={i?undefined:{gridColumnStart:start.getWeek()+1}}
          aria-pressed={iso===value} onClick={()=>select(iso)}>
          {day.getLunar().getDayInChinese()}<small>{day.getMonth()}/{day.getDay()}</small>
        </button>;
      })}
    </div>
  </>;
}

export function DatePanel({lunar=false,onCalendar,onClear,onDay,onEnd,shortcuts,value,fixedDay,allDay,onChange,close,label,zone=getLocalTimeZone()}:DateProps&{close:()=>void}){
  const [day,clock]=(value||fixedDay||'').split('T');
  const [date,pick]=useState(()=>day?parseDate(day):today(zone));
  const [time,setTime]=useState<Time|null>(()=>parseTime(clock||'09:00'));
  const [useLunar,switchTo]=useState(lunar);
  const selected=onCalendar?lunarOf(date.toString()):null;
  function commit(){if(useLunar!==lunar)onCalendar?.(useLunar);close();}
  return <I18nProvider locale="zh-CN">
    {selected&&<div className="calendar-mode cycle-buttons" role="group" aria-label="历法">
      <button type="button" aria-pressed={!useLunar} onClick={()=>switchTo(false)}>公历</button>
      <button type="button" aria-pressed={useLunar} onClick={()=>switchTo(true)}>农历</button>
    </div>}
    {fixedDay?(!selected&&<strong>{fixedDay}</strong>):useLunar?<LunarGrid key={date.toString()} value={date.toString()} select={v=>pick(parseDate(v))}/>:<Calendar aria-label={label} autoFocus value={date} onChange={pick}>
      <div className="desk-month-nav">
        <Button slot="previous" aria-label="上个月"><ChevronLeft size={17}/></Button>
        <Heading/>
        <Button slot="next" aria-label="下个月"><ChevronRight size={17}/></Button>
      </div>
      <CalendarGrid>{day=><CalendarCell date={day}/>}</CalendarGrid>
    </Calendar>}
    {selected&&<div className="calendar-match">{date.toString()} · 农历{selected.getYear()}年{selected.getMonthInChinese()}月{selected.getDayInChinese()}</div>}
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
      {!fixedDay&&<button type="button" onClick={()=>pick(today(zone))}>今天</button>}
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
