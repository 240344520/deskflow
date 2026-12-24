import {Solar} from 'lunar-typescript';
import {MonthGrid,useMonthDays} from './WorkbenchMonth';
import {useState,useRef,useLayoutEffect} from 'react';
import type {Choice,DateProps,TaskTimeMode,TaskTimeProps,TaskTimeValue} from './WorkbenchFields';
import {ArrowRight,Check,ChevronLeft,ChevronRight,Moon,Sun} from 'lucide-react';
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

function TaskMonth({value,rangeEnd,select}:{value:string;rangeEnd?:string;select:(day:string)=>void}){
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
    <MonthGrid days={days} cell={date=>{
      const inRange=!!rangeEnd&&rangeEnd>value&&date>value&&date<rangeEnd;
      const isEdge=date===value||(!!rangeEnd&&date===rangeEnd);
      return {
        'aria-pressed':isEdge,
        'data-in-range':inRange||undefined,
        tabIndex:date===cursor.toString()?0:-1,
        onClick:()=>{move(parseDate(date));select(date);},
        onKeyDown:e=>{
          const delta:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
          if(!delta[e.key]&&e.key!=='PageDown'&&e.key!=='PageUp')return;
          e.preventDefault();
          focus.current=true;
          move(cursor.add(delta[e.key]?{days:delta[e.key]}:{months:e.key==='PageUp'?-1:1}));
        }
      };
    }}/>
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

const clockPresets=['09:00','10:00','14:00','18:00','20:00'] as const;
const durationPresets:[string,number][]=[['30 分',30],['1 小时',60],['2 小时',120],['半天',240]];

function localWall(ms:number){
  const d=new Date(ms);
  return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function formatDuration(minutes:number){
  if(minutes<=0)return '';
  const days=Math.floor(minutes/1440),rem=minutes%1440;
  const hrs=Math.floor(rem/60),mins=rem%60;
  return [days?days+' 天':'',hrs?hrs+' 小时':'',mins?mins+' 分':''].filter(Boolean).join(' ');
}

export function TaskTimePanel({value,fixedDay,shortcuts,onChange,close}:TaskTimeProps&{close:()=>void}){
  const zone=getLocalTimeZone();
  const todayStr=today(zone).toString();
  const initDay=fixedDay||(value.start?value.start.slice(0,10):value.date)||todayStr;
  const initStartClock=value.start?value.start.slice(11,16):'09:00';
  const initEndDay=fixedDay||(value.end?value.end.slice(0,10):value.endDate)||initDay;
  const initEndClock=value.end?value.end.slice(11,16):localWall(+new Date(initDay+'T'+initStartClock)+3600000).slice(11,16);

  const [mode,setMode]=useState<TaskTimeMode>(value.mode==='none'?'single':value.mode);
  const [useLunar,setLunar]=useState(value.lunar);
  const [startDay,setStartDay]=useState(initDay);
  const [endDay,setEndDay]=useState(initEndDay>=initDay?initEndDay:initDay);
  const [multiDay,setMultiDay]=useState(value.mode==='allDay'&&!!value.endDate&&value.endDate>initDay);
  const [pickingEnd,setPickingEnd]=useState(false);
  const [startTime,setStartTime]=useState<Time|null>(()=>parseTime(initStartClock));
  const [endTime,setEndTime]=useState<Time|null>(()=>parseTime(initEndClock));
  const [revision,reset]=useState(0);

  const startStr=startTime?`${startDay}T${startTime.toString().slice(0,5)}`:'';
  const endStr=endTime?`${endDay}T${endTime.toString().slice(0,5)}`:'';
  const rangeMinutes=mode==='range'&&startStr&&endStr?Math.round((+new Date(endStr)- +new Date(startStr))/60000):0;
  const invalidRange=mode==='range'&&(!startTime||!endTime||rangeMinutes<=0||rangeMinutes>525600);
  const invalidSingle=mode==='single'&&!startTime;
  const activeDay=mode==='range'&&pickingEnd?endDay:mode==='allDay'&&multiDay&&pickingEnd?endDay:startDay;
  const activeLunar=lunarOf(activeDay);

  function selectCalendarDay(nextDay:string){
    if(mode==='allDay'){
      if(!multiDay){
        setStartDay(nextDay);setEndDay(nextDay);
      }else if(!pickingEnd){
        setStartDay(nextDay);
        if(endDay<nextDay)setEndDay(nextDay);
        setPickingEnd(true);
      }else{
        if(nextDay<startDay){setEndDay(startDay);setStartDay(nextDay);}
        else setEndDay(nextDay);
        setPickingEnd(false);
      }
      return;
    }
    if(mode==='range'){
      if(pickingEnd){
        setEndDay(nextDay);
        if(nextDay<startDay)setStartDay(nextDay);
      }else{
        const diffDays=Math.round((Date.parse(endDay+'T00:00:00Z')-Date.parse(startDay+'T00:00:00Z'))/86400000);
        setStartDay(nextDay);
        const shifted=new Date(Date.parse(nextDay+'T00:00:00Z')+Math.max(0,diffDays)*86400000).toISOString().slice(0,10);
        setEndDay(shifted);
      }
      return;
    }
    setStartDay(nextDay);
    setEndDay(nextDay);
  }

  function applyDuration(minutes:number){
    if(!startTime)return;
    const base=+new Date(`${startDay}T${startTime.toString().slice(0,5)}`);
    const next=localWall(base+minutes*60000);
    setEndDay(next.slice(0,10));
    setEndTime(parseTime(next.slice(11,16)));
  }

  function commit(override?:Partial<TaskTimeValue>){
    const finalMode=override?.mode??mode;
    if(finalMode==='none'){
      onChange({mode:'none',date:'',endDate:'',start:'',end:'',lunar:useLunar});
      close();
      return;
    }
    if(finalMode==='allDay'){
      const d=override?.date??startDay;
      const e=override?.endDate??(multiDay&&endDay>d?endDay:'');
      onChange({mode:'allDay',date:d,endDate:e,start:'',end:'',lunar:useLunar});
      close();
      return;
    }
    if(finalMode==='single'){
      const s=override?.start??startStr;
      if(!s)return;
      onChange({mode:'single',date:s.slice(0,10),endDate:'',start:s,end:'',lunar:useLunar});
      close();
      return;
    }
    if(!startStr||!endStr||rangeMinutes<=0)return;
    onChange({mode:'range',date:startDay,endDate:endDay,start:startStr,end:endStr,lunar:useLunar});
    close();
  }

  const modeItems:readonly [TaskTimeMode,string][]=fixedDay
    ?[['allDay','整天'],['single','单点'],['range','时间段']]
    :[['none','不选'],['allDay','整天'],['single','单点'],['range','时间段']];

  return <I18nProvider locale="zh-CN">
    <div className="ttp-shell">
      <div className="ttp-head">
        <div className="ttp-modes" role="tablist" aria-label="时间模式">
          {modeItems.map(([key,label])=><button key={key} type="button" role="tab" aria-selected={key==='none'?value.mode==='none'&&mode==='none':mode===key}
            onClick={()=>{
              if(key==='none'){commit({mode:'none'});return;}
              setMode(key);
              setPickingEnd(false);
              if(key==='range'&&startTime&&(!endTime||+new Date(`${endDay}T${endTime.toString().slice(0,5)}`)<=+new Date(`${startDay}T${startTime.toString().slice(0,5)}`))){
                applyDuration(60);
              }
            }}>{label}</button>)}
        </div>
        <div className="ttp-cal-toggle" role="group" aria-label="历法">
          <button type="button" aria-pressed={!useLunar} title="公历" onClick={()=>setLunar(false)}><Sun size={14}/>公</button>
          <button type="button" aria-pressed={useLunar} title="农历" onClick={()=>setLunar(true)}><Moon size={14}/>农</button>
        </div>
      </div>

      {!fixedDay&&<div className="ttp-month-wrap">
        <TaskMonth key={revision} value={mode==='allDay'&&multiDay?startDay:activeDay} rangeEnd={mode==='allDay'&&multiDay&&endDay>startDay?endDay:mode==='range'&&endDay>startDay?endDay:undefined} select={selectCalendarDay}/>
      </div>}

      <div className="ttp-meta-line">
        <span className="calendar-match"><span data-primary={!useLunar}>公历 {activeDay}</span> · <span data-primary={useLunar}>农历 {activeLunar.getYear()}年{activeLunar.getMonthInChinese()}月{activeLunar.getDayInChinese()}</span></span>
        {mode==='allDay'&&!fixedDay&&<button type="button" className="ttp-chip-toggle" aria-pressed={multiDay} onClick={()=>{
          const next=!multiDay;
          setMultiDay(next);
          setPickingEnd(next);
          if(!next)setEndDay(startDay);
        }}>{multiDay?(endDay>startDay?`${startDay.slice(5)} 至 ${endDay.slice(5)}`:'点选结束日'):'跨天'}</button>}
      </div>

      {mode==='single'&&<>
        {shortcuts&&shortcuts.length>0&&<div className="ttp-shortcuts">
          {shortcuts.map(([name,v])=><button key={name} type="button" onClick={()=>commit({mode:'single',start:v})}>{name}</button>)}
        </div>}
        <div className="ttp-clock-box">
          <label className="ttp-clock-field">
            <span>时刻</span>
            <TimeField aria-label="开始时间" hourCycle={24} value={startTime} onChange={setStartTime}>
              <DateInput>{segment=><DateSegment segment={segment}/>}</DateInput>
            </TimeField>
          </label>
          <div className="ttp-clock-presets" role="group" aria-label="常用时刻">
            {clockPresets.map(t=><button key={t} type="button" aria-pressed={startTime?.toString().slice(0,5)===t} onClick={()=>setStartTime(parseTime(t))}>{t}</button>)}
          </div>
        </div>
      </>}

      {mode==='range'&&<div className="ttp-range-box">
        <div className="ttp-range-pair">
          <div className="ttp-range-slot" data-active={!pickingEnd||undefined} onClick={()=>setPickingEnd(false)}>
            <span className="ttp-slot-label">开始</span>
            <strong className="ttp-slot-date">{startDay.slice(5)}</strong>
            <TimeField aria-label="开始时间" hourCycle={24} value={startTime} onChange={next=>{
              setStartTime(next);
              if(next&&startTime&&endTime){
                const prevDur=+new Date(`${endDay}T${endTime.toString().slice(0,5)}`)- +new Date(`${startDay}T${startTime.toString().slice(0,5)}`);
                if(prevDur>0){
                  const shifted=localWall(+new Date(`${startDay}T${next.toString().slice(0,5)}`)+prevDur);
                  setEndDay(shifted.slice(0,10));
                  setEndTime(parseTime(shifted.slice(11,16)));
                }
              }
            }}>
              <DateInput>{segment=><DateSegment segment={segment}/>}</DateInput>
            </TimeField>
          </div>
          <ArrowRight size={16} className="ttp-range-arrow" aria-hidden="true"/>
          <div className="ttp-range-slot" data-active={pickingEnd||undefined} onClick={()=>setPickingEnd(true)}>
            <span className="ttp-slot-label">结束</span>
            <strong className="ttp-slot-date">{endDay.slice(5)}</strong>
            <TimeField aria-label="结束时间" hourCycle={24} value={endTime} onChange={setEndTime}>
              <DateInput>{segment=><DateSegment segment={segment}/>}</DateInput>
            </TimeField>
          </div>
        </div>
        <div className="ttp-duration-presets" role="group" aria-label="快捷时长">
          <span>时长</span>
          {durationPresets.map(([label,mins])=><button key={label} type="button" aria-pressed={rangeMinutes===mins} onClick={()=>applyDuration(mins)}>{label}</button>)}
        </div>
        {invalidRange&&<small className="ttp-error" role="alert">结束时间须晚于开始时间（最长一年）</small>}
      </div>}

      <div className="ttp-footer">
        {!fixedDay?<button type="button" className="ttp-today-btn" onClick={()=>{
          setStartDay(todayStr);setEndDay(todayStr);setPickingEnd(false);reset(n=>n+1);
        }}>回到今天</button>:<span/>}
        {mode==='range'&&rangeMinutes>0&&<span className="ttp-duration-hint">共 {formatDuration(rangeMinutes)}</span>}
        <button type="button" className="ttp-confirm-btn" disabled={invalidSingle||invalidRange} onClick={()=>commit()}>确定</button>
      </div>
    </div>
  </I18nProvider>;
}
