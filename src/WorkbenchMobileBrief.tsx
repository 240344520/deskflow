import {useMemo,useState} from 'react';
import {AlertTriangle,CalendarDays,ChevronDown,ChevronUp,ListChecks,Server} from 'lucide-react';
import {dayKey,dayOf} from './WorkbenchTaskExtras';
import {ToolIcon,type WorkbenchTool as Tool} from './WorkbenchToolActions';
import {externalLinkTarget} from './externalLinks';
import type {DeskTask,Widget} from './workbenchPreferences';

type Block={id:string;group:string;kind:Widget};
type Check={id:string;state:'reachable'|'unknown'|'error'};

export default function WorkbenchMobileBrief({
  accountId,tasks,blocks,tools,pins,used,checks,currentGroup,
  onSelectGroup,onOpenCalendar,onInspectTask,onOpenTool,
}:{
  accountId:string;
  tasks:DeskTask[];
  blocks:Block[];
  tools:Tool[];
  pins:string[];
  used?:Record<string,number>;
  checks?:Check[];
  currentGroup:string;
  onSelectGroup:(group:string)=>void;
  onOpenCalendar:()=>void;
  onInspectTask:(id:string)=>void;
  onOpenTool:(id:string)=>void;
}){
  const storageKey='desk-mobile-brief:'+accountId;
  const [expanded,setExpanded]=useState(()=>{
    try{return localStorage.getItem(storageKey)!=='0';}catch{return true;}
  });
  function toggle(){
    setExpanded(prev=>{
      const next=!prev;
      try{localStorage.setItem(storageKey,next?'1':'0');}catch{/* Ignore storage limits */}
      return next;
    });
  }

  const now=Date.now();
  const today=dayKey(new Date(now));
  const {todayPending,overdueCount,nextTask}=useMemo(()=>{
    const pending=tasks.filter(t=>!t.done);
    const inToday=pending.filter(t=>{
      const d=dayOf(t);
      return d?d<=today:!t.paused&&(!!t.doing||t.priority===1);
    }).sort((a,b)=>(a.priority??4)-(b.priority??4)||(a.remindAt??Number.MAX_SAFE_INTEGER)-(b.remindAt??Number.MAX_SAFE_INTEGER));
    const late=pending.filter(t=>(!!t.remindAt&&t.remindAt<=now)||(!t.remindAt&&!!t.date&&t.date<today));
    return {todayPending:inToday.length,overdueCount:late.length,nextTask:inToday[0]};
  },[tasks,today,now]);

  const errorCount=useMemo(()=>(checks??[]).filter(c=>c.state==='error').length,[checks]);

  const quickTools=useMemo(()=>{
    const real=tools.filter(t=>t.revision!=='widget'&&!t.id.startsWith('folder-')&&/^https?:\/\//i.test(t.url));
    const pinned=pins.flatMap(id=>{const found=real.find(t=>t.id===id);return found?[found]:[];});
    const byUsed=real.filter(t=>!pins.includes(t.id)&&used?.[t.id]).sort((a,b)=>(used?.[b.id]??0)-(used?.[a.id]??0));
    const fallback=real.filter(t=>!pins.includes(t.id)&&!used?.[t.id]);
    return [...pinned,...byUsed,...fallback].slice(0,4);
  },[tools,pins,used]);

  const todoWidget=blocks.find(b=>b.kind==='待办');
  const deviceWidget=blocks.find(b=>b.kind==='设备状态');

  function jumpToWidget(widget?:Block){
    if(!widget)return;
    const scroll=()=>{
      document.querySelector<HTMLElement>(`.desk-widget[data-widget="${widget.kind}"]`)?.scrollIntoView({behavior:'smooth',block:'center'});
    };
    if(widget.group!==currentGroup){
      onSelectGroup(widget.group);
      window.setTimeout(scroll,260);
    }else scroll();
  }

  if(!quickTools.length&&!todayPending&&!todoWidget&&!deviceWidget)return null;

  return <section className="desk-mobile-brief site-card site-card-neutral" aria-label="今日速览" data-expanded={expanded}>
    <header className="desk-mobile-brief-head">
      <div className="desk-mobile-brief-pills">
        <strong className="desk-mobile-brief-title">今日速览</strong>
        <button type="button" className="desk-brief-pill" onClick={()=>jumpToWidget(todoWidget)} disabled={!todoWidget}
          aria-label={`今天剩余 ${todayPending} 项待办`}>
          <ListChecks size={13} aria-hidden="true"/>
          <span>待办 {todayPending}</span>
          {overdueCount>0&&<em className="desk-brief-late">逾期 {overdueCount}</em>}
        </button>
        <button type="button" className="desk-brief-pill" onClick={onOpenCalendar} aria-label="打开日历">
          <CalendarDays size={13} aria-hidden="true"/>
          <span>日历</span>
        </button>
        {deviceWidget&&<button type="button" className="desk-brief-pill" data-alert={errorCount>0||undefined}
          onClick={()=>jumpToWidget(deviceWidget)} aria-label={errorCount>0?`${errorCount} 项服务异常`:'查看设备状态'}>
          {errorCount>0?<AlertTriangle size={13} aria-hidden="true"/>:<Server size={13} aria-hidden="true"/>}
          <span>{errorCount>0?`异常 ${errorCount}`:'设备'}</span>
        </button>}
      </div>
      <button type="button" className="desk-brief-toggle" aria-expanded={expanded} aria-label={expanded?'收起今日速览':'展开今日速览'} onClick={toggle}>
        {expanded?<ChevronUp size={16}/>:<ChevronDown size={16}/>}
      </button>
    </header>
    {expanded&&<div className="desk-mobile-brief-body">
      {nextTask&&<button type="button" className="desk-brief-next-task" onClick={()=>onInspectTask(nextTask.id)}>
        <span className="desk-brief-tag">下一项</span>
        <span className="desk-brief-task-text">{nextTask.text}</span>
      </button>}
      {quickTools.length>0&&<div className="desk-brief-shortcuts" role="list" aria-label="常用入口">
        {quickTools.map(tool=><a key={tool.id} role="listitem" className="desk-brief-shortcut" href={tool.url}
          target={externalLinkTarget(tool.url)} rel="noopener noreferrer" onClick={()=>onOpenTool(tool.id)}>
          <span className="desk-brief-icon"><ToolIcon src={tool.icon} title={tool.title}/></span>
          <span>{tool.title}</span>
        </a>)}
      </div>}
    </div>}
  </section>;
}
