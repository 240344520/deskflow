import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CheckCircle2,CloudRain,Flame,Maximize2,Minimize2,Pause,Play,RotateCcw,VolumeX,Waves,Wind,X} from 'lucide-react';
import type {DeskTask} from './workbenchPreferences';
import {burstConfetti} from './workbenchMotionFx';
import {claimAudioChannel,onAudioChannelConflict} from './siteAudioBus';
import {CraftBarChart,IconMorph,RollingDigits} from './uiCraft';
import {playUiSound} from './uiSounds';

const PRESETS=[15,25,45] as const;
const STATS_KEY='desk-focus-stats-v1';
const HISTORY_KEY='desk-focus-history-v1';

type Soundscape='off'|'rain'|'brown'|'wind';
const SOUNDSCAPES:{id:Soundscape;label:string}[]=[
  {id:'off',label:'静音'},
  {id:'rain',label:'柔雨'},
  {id:'brown',label:'深海'},
  {id:'wind',label:'暖风'},
];

type FocusStats={date:string;count:number;minutes:number};
type FocusHistory=Record<string,{count:number;minutes:number}>;

const dateKey=(offsetDays=0)=>{
  const d=new Date();
  d.setDate(d.getDate()+offsetDays);
  return d.toLocaleDateString('sv-SE');
};

function readHistory():FocusHistory{
  try{
    const raw=JSON.parse(localStorage.getItem(HISTORY_KEY)||'{}');
    if(raw&&typeof raw==='object')return raw as FocusHistory;
  }catch{}
  return {};
}

function readStats():FocusStats{
  const today=dateKey(0);
  const hist=readHistory()[today];
  if(hist&&Number.isFinite(hist.count)&&Number.isFinite(hist.minutes))return {date:today,count:hist.count,minutes:hist.minutes};
  try{
    const raw=JSON.parse(localStorage.getItem(STATS_KEY)||'null');
    if(raw&&raw.date===today&&Number.isFinite(raw.count)&&Number.isFinite(raw.minutes))return raw;
  }catch{}
  return {date:today,count:0,minutes:0};
}

function bumpStats(addMinutes:number):{today:FocusStats;history:FocusHistory}{
  const today=dateKey(0);
  const cur=readStats();
  const next={date:today,count:cur.count+1,minutes:cur.minutes+addMinutes};
  const hist=readHistory();
  hist[today]={count:next.count,minutes:next.minutes};
  // Keep last 30 days only
  const keep=new Set(Array.from({length:30},(_,i)=>dateKey(-i)));
  for(const k of Object.keys(hist))if(!keep.has(k))delete hist[k];
  try{
    localStorage.setItem(STATS_KEY,JSON.stringify(next));
    localStorage.setItem(HISTORY_KEY,JSON.stringify(hist));
  }catch{}
  return {today:next,history:hist};
}

function playGentleChime(){
  try{
    const Ctx=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!Ctx)return;
    const ctx=new Ctx();
    const now=ctx.currentTime;
    [523.25,659.25,783.99].forEach((freq,i)=>{
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type='sine';osc.frequency.setValueAtTime(freq,now+i*0.18);
      gain.gain.setValueAtTime(0.001,now+i*0.18);
      gain.gain.exponentialRampToValueAtTime(0.12,now+i*0.18+0.04);
      gain.gain.exponentialRampToValueAtTime(0.001,now+i*0.18+0.7);
      osc.connect(gain);gain.connect(ctx.destination);
      osc.start(now+i*0.18);osc.stop(now+i*0.18+0.75);
    });
    setTimeout(()=>void ctx.close().catch(()=>{}),1600);
  }catch{/* Audio blocked */}
}

function createAmbientNoise(kind:Exclude<Soundscape,'off'>){
  const Ctx=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(!Ctx)return null;
  const ctx=new Ctx();
  const bufferSize=ctx.sampleRate*3;
  const buffer=ctx.createBuffer(1,bufferSize,ctx.sampleRate);
  const data=buffer.getChannelData(0);
  if(kind==='brown'){
    let last=0;
    for(let i=0;i<bufferSize;i++){
      const white=Math.random()*2-1;
      last=(last+0.02*white)/1.02;
      data[i]=last*1.8;
    }
  }else{
    let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
    for(let i=0;i<bufferSize;i++){
      const white=Math.random()*2-1;
      b0=0.99886*b0+white*0.0555179;
      b1=0.99332*b1+white*0.0750759;
      b2=0.96900*b2+white*0.1538520;
      b3=0.86650*b3+white*0.3104856;
      b4=0.55000*b4+white*0.5329522;
      b5=-0.7616*b5-white*0.0168980;
      data[i]=(b0+b1+b2+b3+b4+b5+b6+white*0.5362)*(kind==='wind'?0.032:0.045);
      b6=white*0.115926;
    }
  }
  const src=ctx.createBufferSource();
  src.buffer=buffer;src.loop=true;
  const filter=ctx.createBiquadFilter();
  if(kind==='wind'){
    filter.type='bandpass';filter.frequency.value=420;filter.Q.value=0.9;
  }else if(kind==='brown'){
    filter.type='lowpass';filter.frequency.value=320;
  }else{
    filter.type='lowpass';filter.frequency.value=920;
  }
  const gain=ctx.createGain();
  gain.gain.setValueAtTime(0.001,ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(kind==='brown'?0.38:0.45,ctx.currentTime+0.6);
  src.connect(filter);filter.connect(gain);gain.connect(ctx.destination);
  src.start();
  return ()=>{
    try{
      gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.25);
      setTimeout(()=>{try{src.stop();void ctx.close();}catch{}},280);
    }catch{try{void ctx.close();}catch{}}
  };
}

export default function WorkbenchFocusMode({tasks,targetTaskId,minimized=false,onMinimize,onExpand,onCompleteTask,onClose}:{
  tasks:DeskTask[];
  targetTaskId?:string;
  minimized?:boolean;
  onMinimize?:()=>void;
  onExpand?:()=>void;
  onCompleteTask?:(task:DeskTask)=>void;
  onClose:()=>void;
}){
  const [minutes,setMinutes]=useState<number>(25);
  const [customInput,setCustomInput]=useState('');
  const [remaining,setRemaining]=useState(25*60);
  const [running,setRunning]=useState(false);
  const [sound,setSound]=useState<Soundscape>('off');
  const [stats,setStats]=useState<FocusStats>(readStats);
  const [history,setHistory]=useState<FocusHistory>(readHistory);
  const [nowText,setNowText]=useState(()=>new Date().toTimeString().slice(0,5));
  const finishedRef=useRef(false);
  const stopNoiseRef=useRef<(() => void)|null>(null);

  const activeTask=(targetTaskId?tasks.find(t=>t.id===targetTaskId&&!t.done):undefined)
    ||tasks.find(t=>!t.done&&t.doing)
    ||tasks.find(t=>!t.done&&t.priority===1)
    ||tasks.find(t=>!t.done);

  useEffect(()=>{
    const tick=()=>setNowText(new Date().toTimeString().slice(0,5));
    const t=window.setInterval(tick,15000);
    return ()=>window.clearInterval(t);
  },[]);

  useEffect(()=>{
    if(sound==='off'){stopNoiseRef.current?.();stopNoiseRef.current=null;return;}
    claimAudioChannel('focus-noise',{allowAmbient:true});
    try{stopNoiseRef.current=createAmbientNoise(sound);}catch{setSound('off');}
    const unsub=onAudioChannelConflict('focus-noise',()=>setSound('off'),{isAmbient:true});
    return ()=>{unsub();stopNoiseRef.current?.();stopNoiseRef.current=null;};
  },[sound]);

  useEffect(()=>{
    if(!running)return;
    finishedRef.current=false;
    const timer=window.setInterval(()=>{
      setRemaining(prev=>{
        if(prev<=1){
          setRunning(false);
          if(!finishedRef.current){
            finishedRef.current=true;
            playGentleChime();
            burstConfetti();
            const updated=bumpStats(minutes);
            setStats(updated.today);
            setHistory(updated.history);
          }
          return 0;
        }
        return prev-1;
      });
    },1000);
    return ()=>window.clearInterval(timer);
  },[running,minutes]);

  useEffect(()=>{
    if(minimized)return;
    const onKey=(e:KeyboardEvent)=>{
      const tag=(e.target as HTMLElement)?.tagName;
      if(e.key==='Escape'){e.preventDefault();if(running&&onMinimize)onMinimize();else onClose();}
      else if(e.key===' '&&tag!=='BUTTON'&&tag!=='INPUT'){e.preventDefault();setRunning(r=>!r);}
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[minimized,running,onMinimize,onClose]);

  const cycleSound=()=>{
    const order:Soundscape[]=['off','rain','brown','wind'];
    setSound(cur=>order[(order.indexOf(cur)+1)%order.length]);
  };

  const applyCustom=()=>{
    const val=Math.round(Number(customInput));
    if(!Number.isFinite(val)||val<1||val>180)return;
    setRunning(false);
    setMinutes(val);
    setRemaining(val*60);
    setCustomInput('');
  };

  const weekBars=Array.from({length:7},(_,i)=>{
    const key=dateKey(i-6);
    const entry=history[key];
    return {
      key,
      label:i===6?'今':key.slice(8),
      value:entry?.minutes??0,
      detail:`${key}：${entry?.count??0} 个番茄 · ${entry?.minutes??0} 分钟`,
      highlight:i===6,
    };
  });
  const hasWeekData=weekBars.some(b=>b.value>0);

  const mm=String(Math.floor(remaining/60)).padStart(2,'0');
  const ss=String(remaining%60).padStart(2,'0');
  const soundLabel=SOUNDSCAPES.find(s=>s.id===sound)?.label??'静音';
  const SoundIcon=sound==='brown'?Waves:sound==='wind'?Wind:sound==='rain'?CloudRain:VolumeX;

  if(minimized){
    return createPortal(<div className="desk-focus-mini" role="region" aria-label="番茄专注迷你浮条" data-running={running||undefined}>
      <button type="button" className="desk-focus-mini-time" onClick={onExpand} title="点击展开全屏专注">
        <Flame size={14}/><RollingDigits value={`${mm}:${ss}`} className="craft-rolling-compact"/>
      </button>
      <button type="button" aria-label={running?'暂停专注':'继续专注'} onClick={()=>{if(remaining===0)setRemaining(minutes*60);setRunning(r=>!r);}}>
        <IconMorph iconKey={running?'pause':'play'}>{running?<Pause size={14}/>:<Play size={14}/>}</IconMorph>
      </button>
      <button type="button" aria-label={`切换白噪音（当前：${soundLabel}）`} title={`白噪音：${soundLabel}（点击切换）`} data-active={sound!=='off'||undefined} onClick={cycleSound}>
        <IconMorph iconKey={sound}><SoundIcon size={14}/></IconMorph>
      </button>
      {onExpand&&<button type="button" aria-label="展开全屏" onClick={onExpand}><Maximize2 size={13}/></button>}
      <button type="button" aria-label="结束专注" onClick={onClose}><X size={14}/></button>
    </div>,document.body);
  }

  return createPortal(<div className="desk-focus-overlay" role="dialog" aria-modal="true" aria-label="全屏番茄专注模式"
    onClick={e=>{if(e.target===e.currentTarget){if(running&&onMinimize)onMinimize();else onClose();}}}>
    <div className="desk-focus-top-actions">
      {onMinimize&&<button type="button" className="desk-focus-exit" onClick={onMinimize} aria-label="最小化到悬浮条"><Minimize2 size={16}/>最小化</button>}
      <button type="button" className="desk-focus-exit" onClick={onClose} aria-label="退出专注模式"><X size={18}/>退出专注</button>
    </div>
    <div className="desk-focus-center">
      <div className="desk-focus-clock">{nowText}</div>
      {stats.count>0&&<div className="desk-focus-stats"><Flame size={14}/>今日已完成 {stats.count} 个番茄 · 共 {stats.minutes} 分钟</div>}
      <div className="desk-focus-timer" aria-live="off"><RollingDigits value={`${mm}:${ss}`}/></div>
      <div className="desk-focus-presets" role="group" aria-label="专注时长">
        {PRESETS.map(p=><button key={p} type="button" data-active={minutes===p||undefined}
          onClick={()=>{setRunning(false);setMinutes(p);setRemaining(p*60);}}>{p} 分钟</button>)}
        <form className="desk-focus-custom" onSubmit={e=>{e.preventDefault();applyCustom();}}>
          <input type="number" min={1} max={180} inputMode="numeric" placeholder="自定义分" aria-label="自定义专注分钟数"
            value={customInput} onChange={e=>setCustomInput(e.target.value)} onBlur={applyCustom}/>
        </form>
      </div>
      <div className="desk-focus-controls">
        <button type="button" className="desk-focus-primary" onClick={()=>{
          if(remaining===0)setRemaining(minutes*60);
          playUiSound('tick',{volume:0.6});
          setRunning(r=>!r);
        }}><IconMorph iconKey={running?'pause':'play'}>{running?<Pause size={18}/>:<Play size={18}/>}</IconMorph>{running?'暂停':remaining===minutes*60?'开始专注':'继续专注'}</button>
        <button type="button" className="desk-focus-secondary" aria-label="重置倒计时" onClick={()=>{playUiSound('wisp',{volume:0.55});setRunning(false);setRemaining(minutes*60);}}><RotateCcw size={16}/>重置</button>
      </div>
      <div className="desk-focus-sounds" role="group" aria-label="环境白噪音">
        {SOUNDSCAPES.map(item=><button key={item.id} type="button" data-active={sound===item.id||undefined} aria-pressed={sound===item.id}
          onClick={()=>setSound(item.id)}>
          {item.id==='rain'?<CloudRain size={13}/>:item.id==='brown'?<Waves size={13}/>:item.id==='wind'?<Wind size={13}/>:<VolumeX size={13}/>}
          {item.label}
        </button>)}
      </div>
      {hasWeekData&&<CraftBarChart data={weekBars} label="近 7 日专注记录"/>}
      {activeTask&&<div className="desk-focus-task">
        <span>当前聚焦：{activeTask.text}</span>
        {onCompleteTask&&<button type="button" onClick={e=>{const r=e.currentTarget.getBoundingClientRect();burstConfetti(r.left+r.width/2,r.top);playUiSound('landed',{volume:0.75});onCompleteTask(activeTask);}}><CheckCircle2 size={15}/>完成</button>}
      </div>}
    </div>
  </div>,document.body);
}
