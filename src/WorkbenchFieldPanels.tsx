import {Solar} from 'lunar-typescript';
import {MonthGrid,useMonthDays} from './WorkbenchMonth';
import {useState,useRef,useLayoutEffect,useEffect} from 'react';
import type {Choice,DateProps,TaskTimeMode,TaskTimeProps,TaskTimeValue} from './WorkbenchFields';
import {ArrowRight,Check,ChevronLeft,ChevronRight,Clock3,Moon,Sun} from 'lucide-react';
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
  const hasRange=!!rangeEnd&&rangeEnd>value;
  return <div ref={root}>
    <div className="desk-month-nav">
      <button type="button" aria-label="上个月" onClick={()=>move(cursor.subtract({months:1}))}><ChevronLeft size={17}/></button>
      <h2 aria-live="polite">{cursor.year} 年 {cursor.month} 月</h2>
      <button type="button" aria-label="下个月" onClick={()=>move(cursor.add({months:1}))}><ChevronRight size={17}/></button>
    </div>
    <MonthGrid days={days} cell={date=>{
      const isStart=date===value;
      const isEnd=hasRange&&date===rangeEnd;
      const inRange=hasRange&&date>value&&date<rangeEnd!;
      return {
        'aria-pressed':isStart||isEnd,
        'data-range-start':hasRange&&isStart||undefined,
        'data-range-end':isEnd||undefined,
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

const HOURS=Array.from({length:24},(_,i)=>String(i).padStart(2,'0'));
const MINUTES=Array.from({length:12},(_,i)=>String(i*5).padStart(2,'0'));

function pad2(n:number){return String(n).padStart(2,'0');}
function localWall(ms:number){
  const d=new Date(ms);
  return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function parseClockInput(raw:string):string|null{
  const s=raw.trim().replace(/[：.．]/g,':');
  let h=-1,m=-1;
  const colon=/^(\d{1,2}):(\d{1,2})$/.exec(s);
  if(colon){h=Number(colon[1]);m=Number(colon[2]);}
  else if(/^\d{3,4}$/.test(s)){
    const padded=s.length===3?'0'+s:s;
    h=Number(padded.slice(0,2));m=Number(padded.slice(2,4));
  }else if(/^\d{1,2}$/.test(s)){
    h=Number(s);m=0;
  }
  if(h>=0&&h<=23&&m>=0&&m<=59)return `${pad2(h)}:${pad2(m)}`;
  return null;
}
function shiftDateTime(day:string,clock:string,deltaMinutes:number){
  const ms=+new Date(`${day}T${clock}`);
  const next=localWall(ms+deltaMinutes*60000);
  return {day:next.slice(0,10),clock:next.slice(11,16)};
}
function formatDuration(minutes:number){
  if(minutes<=0)return '';
  const days=Math.floor(minutes/1440),rem=minutes%1440;
  const hrs=Math.floor(rem/60),mins=rem%60;
  return [days?days+' 天':'',hrs?hrs+' 小时':'',mins?mins+' 分':''].filter(Boolean).join(' ');
}

function ClockInput({ariaLabel,value,active,onFocus,onChange}:{
  ariaLabel:string;value:string;active?:boolean;onFocus:()=>void;onChange:(clock:string)=>void;
}){
  const [text,setText]=useState(value);
  useEffect(()=>{setText(value);},[value]);
  return <input
    type="text"
    inputMode="numeric"
    aria-label={ariaLabel}
    className="ttp-clock-input"
    data-active={active||undefined}
    value={text}
    maxLength={5}
    placeholder="09:00"
    onFocus={e=>{e.currentTarget.select();onFocus();}}
    onChange={e=>{
      const v=e.target.value;
      setText(v);
      const parsed=/^(\d{1,2})[:：.．](\d{2})$/.test(v)||/^\d{4}$/.test(v)?parseClockInput(v):null;
      if(parsed)onChange(parsed);
    }}
    onBlur={()=>{
      const parsed=parseClockInput(text);
      if(parsed){setText(parsed);onChange(parsed);}
      else setText(value);
    }}
    onKeyDown={e=>{
      if(e.key==='Enter'){
        e.preventDefault();
        const parsed=parseClockInput(text);
        if(parsed){setText(parsed);onChange(parsed);}
      }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        e.preventDefault();
        const [h,m]=value.split(':').map(Number);
        const total=((h*60+m)+(e.key==='ArrowUp'?5:-5)+1440)%1440;
        const next=`${pad2(Math.floor(total/60))}:${pad2(total%60)}`;
        setText(next);onChange(next);
      }
    }}
  />;
}

function ClockWheel({value,onChange}:{value:string;onChange:(clock:string)=>void}){
  const [hh,mm]=value.split(':');
  const hList=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const list=hList.current;
    const active=list?.querySelector<HTMLElement>('[aria-pressed=true]');
    if(list&&active)list.scrollTop=Math.max(0,active.offsetTop-list.clientHeight/2+active.clientHeight/2);
  },[]);
  return <div className="ttp-wheel" role="group" aria-label="选择小时和分钟">
    <div className="ttp-wheel-col" aria-label="小时">
      <small>时</small>
      <div ref={hList}>{HOURS.map(h=><button key={h} type="button" aria-pressed={h===hh} onClick={()=>onChange(`${h}:${mm}`)}>{h}</button>)}</div>
    </div>
    <div className="ttp-wheel-col" aria-label="分钟">
      <small>分</small>
      <div>{MINUTES.map(m=><button key={m} type="button" aria-pressed={m===mm} onClick={()=>onChange(`${hh}:${m}`)}>{m}</button>)}</div>
    </div>
  </div>;
}

export function TaskTimePanel({value,fixedDay,shortcuts,onChange,close}:TaskTimeProps&{close:()=>void}){
  const zone=getLocalTimeZone();
  const todayStr=today(zone).toString();
  const initDay=fixedDay||(value.start?value.start.slice(0,10):value.date)||todayStr;
  const initStartClock=value.start?value.start.slice(11,16):'09:00';
  const initEndDay=fixedDay||(value.end?value.end.slice(0,10):value.endDate)||initDay;
  const initEndClock=value.end?value.end.slice(11,16):shiftDateTime(initDay,initStartClock,60).clock;

  const [mode,setMode]=useState<TaskTimeMode>(value.mode==='none'?'single':value.mode);
  const [useLunar,setLunar]=useState(value.lunar);
  const [startDay,setStartDay]=useState(initDay);
  const [endDay,setEndDay]=useState(initEndDay>=initDay?initEndDay:initDay);
  const [rangeStep,setRangeStep]=useState<'idle'|'pickingEnd'>('idle');
  const [startClock,setStartClock]=useState(initStartClock);
  const [endClock,setEndClock]=useState(initEndClock);
  const [openWheel,setOpenWheel]=useState<null|'start'|'end'>(null);
  const [revision,reset]=useState(0);

  const startStr=`${startDay}T${startClock}`;
  const endStr=`${endDay}T${endClock}`;
  const rangeMinutes=mode==='range'?Math.round((+new Date(endStr)- +new Date(startStr))/60000):0;
  const invalidRange=mode==='range'&&(rangeMinutes<=0||rangeMinutes>525600);
  const daySpan=Math.round((Date.parse(endDay+'T00:00:00Z')-Date.parse(startDay+'T00:00:00Z'))/86400000)+1;
  const activeLunar=lunarOf(startDay);

  function selectCalendarDay(nextDay:string){
    if(mode==='single'){
      setStartDay(nextDay);
      setEndDay(nextDay);
      setRangeStep('idle');
      return;
    }
    // Both 'allDay' and 'range' support intuitive direct clicks:
    // 1st click picks start (also works as single day), 2nd click on same day confirms single day,
    // 2nd click on another day forms an ordered span automatically.
    if(rangeStep==='idle'){
      setStartDay(nextDay);
      setEndDay(nextDay);
      setRangeStep('pickingEnd');
    }else if(nextDay===startDay){
      setEndDay(nextDay);
      setRangeStep('idle');
    }else if(nextDay>startDay){
      setEndDay(nextDay);
      setRangeStep('idle');
    }else{
      setEndDay(startDay);
      setStartDay(nextDay);
      setRangeStep('idle');
    }
  }

  function updateStartClock(nextClock:string){
    const prevDur=Math.round((+new Date(`${endDay}T${endClock}`)- +new Date(`${startDay}T${startClock}`))/60000);
    setStartClock(nextClock);
    if(mode==='range'){
      const dur=prevDur>0?prevDur:60;
      const shifted=shiftDateTime(startDay,nextClock,dur);
      if(!fixedDay)setEndDay(shifted.day);
      setEndClock(shifted.clock);
    }
  }

  function addSingleMinutes(delta:number){
    const shifted=shiftDateTime(startDay,startClock,delta);
    if(!fixedDay)setStartDay(shifted.day);
    setStartClock(shifted.clock);
  }

  function addRangeMinutes(delta:number){
    const shifted=shiftDateTime(endDay,endClock,delta);
    if(!fixedDay)setEndDay(shifted.day);
    setEndClock(shifted.clock);
  }

  function setRangeDuration(minutes:number){
    const shifted=shiftDateTime(startDay,startClock,minutes);
    if(!fixedDay)setEndDay(shifted.day);
    setEndClock(shifted.clock);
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
      const e=override?.endDate??(endDay>d?endDay:'');
      onChange({mode:'allDay',date:d,endDate:e,start:'',end:'',lunar:useLunar});
      close();
      return;
    }
    if(finalMode==='single'){
      const s=override?.start??startStr;
      onChange({mode:'single',date:s.slice(0,10),endDate:'',start:s,end:'',lunar:useLunar});
      close();
      return;
    }
    if(rangeMinutes<=0||rangeMinutes>525600)return;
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
              setRangeStep('idle');
              setOpenWheel(null);
              if(key==='range'&&+new Date(`${endDay}T${endClock}`)<=+new Date(`${startDay}T${startClock}`)){
                setRangeDuration(60);
              }
            }}>{label}</button>)}
        </div>
        <div className="ttp-cal-toggle" role="group" aria-label="历法">
          <button type="button" aria-pressed={!useLunar} title="公历" onClick={()=>setLunar(false)}><Sun size={14}/>公</button>
          <button type="button" aria-pressed={useLunar} title="农历" onClick={()=>setLunar(true)}><Moon size={14}/>农</button>
        </div>
      </div>

      {!fixedDay&&<div className="ttp-month-wrap">
        <TaskMonth key={revision} value={startDay} rangeEnd={mode!=='single'&&endDay>startDay?endDay:undefined} select={selectCalendarDay}/>
      </div>}

      <div className="ttp-meta-line">
        <span className="calendar-match">
          {mode!=='single'&&endDay>startDay
            ?<><span data-primary="true">{startDay.slice(5)} 至 {endDay.slice(5)}</span> · 共 {daySpan} 天</>
            :<><span data-primary={!useLunar}>公历 {startDay}</span> · <span data-primary={useLunar}>农历 {activeLunar.getYear()}年{activeLunar.getMonthInChinese()}月{activeLunar.getDayInChinese()}</span></>}
        </span>
        {mode!=='single'&&!fixedDay&&<small className="ttp-range-tip">
          {rangeStep==='pickingEnd'?'再点一天选跨天，或点同日确认':'点选单日或连点两天选范围'}
        </small>}
      </div>

      {mode==='single'&&<div className="ttp-time-panel">
        {shortcuts&&shortcuts.length>0&&<div className="ttp-shortcuts">
          {shortcuts.map(([name,v])=><button key={name} type="button" onClick={()=>commit({mode:'single',start:v})}>{name}</button>)}
        </div>}
        <div className="ttp-inline-bar">
          <div className="ttp-clock-pill" data-open={openWheel==='start'||undefined}>
            <button type="button" className="ttp-clock-icon" aria-label="展开时刻选择盘" onClick={()=>setOpenWheel(w=>w==='start'?null:'start')}><Clock3 size={15}/></button>
            <ClockInput ariaLabel="事项时刻" value={startClock} active={openWheel==='start'} onFocus={()=>setOpenWheel('start')} onChange={setStartClock}/>
          </div>
          <div className="ttp-step-btns" role="group" aria-label="快捷加时">
            <button type="button" onClick={()=>addSingleMinutes(15)}>+15分</button>
            <button type="button" onClick={()=>addSingleMinutes(30)}>+30分</button>
            <button type="button" onClick={()=>addSingleMinutes(60)}>+1小时</button>
          </div>
        </div>
        {openWheel==='start'&&<ClockWheel value={startClock} onChange={setStartClock}/>}
      </div>}

      {mode==='range'&&<div className="ttp-time-panel">
        <div className="ttp-range-bar">
          <div className="ttp-clock-pill" data-open={openWheel==='start'||undefined}>
            <span className="ttp-pill-day">{startDay.slice(5)}</span>
            <ClockInput ariaLabel="开始时刻" value={startClock} active={openWheel==='start'} onFocus={()=>setOpenWheel('start')} onChange={updateStartClock}/>
          </div>
          <ArrowRight size={15} className="ttp-range-arrow" aria-hidden="true"/>
          <div className="ttp-clock-pill" data-open={openWheel==='end'||undefined}>
            <span className="ttp-pill-day">{endDay.slice(5)}</span>
            <ClockInput ariaLabel="结束时刻" value={endClock} active={openWheel==='end'} onFocus={()=>setOpenWheel('end')} onChange={setEndClock}/>
          </div>
        </div>
        {openWheel&&<ClockWheel value={openWheel==='start'?startClock:endClock} onChange={c=>openWheel==='start'?updateStartClock(c):setEndClock(c)}/>}
        <div className="ttp-step-row">
          <div className="ttp-step-btns" role="group" aria-label="快捷加时">
            <button type="button" onClick={()=>addRangeMinutes(15)}>+15分</button>
            <button type="button" onClick={()=>addRangeMinutes(30)}>+30分</button>
            <button type="button" onClick={()=>addRangeMinutes(60)}>+1小时</button>
            <button type="button" onClick={()=>setRangeDuration(120)}>设 2 小时</button>
          </div>
        </div>
        {invalidRange&&<small className="ttp-error" role="alert">结束时间须晚于开始时间（最长一年）</small>}
      </div>}

      <div className="ttp-footer">
        {!fixedDay?<button type="button" className="ttp-today-btn" onClick={()=>{
          setStartDay(todayStr);setEndDay(todayStr);setRangeStep('idle');reset(n=>n+1);
        }}>回到今天</button>:<span/>}
        {mode==='range'&&rangeMinutes>0&&<span className="ttp-duration-hint">共 {formatDuration(rangeMinutes)}</span>}
        <button type="button" className="ttp-confirm-btn" disabled={invalidRange} onClick={()=>commit()}>确定</button>
      </div>
    </div>
  </I18nProvider>;
}
