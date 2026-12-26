import {useEffect,useRef,useState} from 'react';
import {CheckCircle2,CloudRain,Flame,Maximize2,Minimize2,Pause,Play,RotateCcw,VolumeX,X} from 'lucide-react';
import type {DeskTask} from './workbenchPreferences';
import {burstConfetti} from './workbenchMotionFx';
import {claimAudioChannel,onAudioChannelConflict} from './siteAudioBus';

const PRESETS=[15,25,45] as const;
const STATS_KEY='desk-focus-stats-v1';

type FocusStats={date:string;count:number;minutes:number};
const todayKey=()=>new Date().toLocaleDateString('sv-SE');

function readStats():FocusStats{
  const today=todayKey();
  try{
    const raw=JSON.parse(localStorage.getItem(STATS_KEY)||'null');
    if(raw&&raw.date===today&&Number.isFinite(raw.count)&&Number.isFinite(raw.minutes))return raw;
  }catch{}
  return {date:today,count:0,minutes:0};
}

function bumpStats(addMinutes:number):FocusStats{
  const cur=readStats();
  const next={date:todayKey(),count:cur.count+1,minutes:cur.minutes+addMinutes};
  try{localStorage.setItem(STATS_KEY,JSON.stringify(next));}catch{}
  return next;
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

function createAmbientNoise(){
  const Ctx=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(!Ctx)return null;
  const ctx=new Ctx();
  const bufferSize=ctx.sampleRate*3;
  const buffer=ctx.createBuffer(1,bufferSize,ctx.sampleRate);
  const data=buffer.getChannelData(0);
  let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
  for(let i=0;i<bufferSize;i++){
    const white=Math.random()*2-1;
    b0=0.99886*b0+white*0.0555179;
    b1=0.99332*b1+white*0.0750759;
    b2=0.96900*b2+white*0.1538520;
    b3=0.86650*b3+white*0.3104856;
    b4=0.55000*b4+white*0.5329522;
    b5=-0.7616*b5-white*0.0168980;
    data[i]=(b0+b1+b2+b3+b4+b5+b6+white*0.5362)*0.045;
    b6=white*0.115926;
  }
  const src=ctx.createBufferSource();
  src.buffer=buffer;src.loop=true;
  const filter=ctx.createBiquadFilter();
  filter.type='lowpass';filter.frequency.value=920;
  const gain=ctx.createGain();
  gain.gain.setValueAtTime(0.001,ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.45,ctx.currentTime+0.6);
  src.connect(filter);filter.connect(gain);gain.connect(ctx.destination);
  src.start();
  return ()=>{
    try{
      gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.25);
      setTimeout(()=>{try{src.stop();void ctx.close();}catch{}},280);
    }catch{try{void ctx.close();}catch{}}
  };
}

export default function WorkbenchFocusMode({tasks,minimized=false,onMinimize,onExpand,onCompleteTask,onClose}:{
  tasks:DeskTask[];
  minimized?:boolean;
  onMinimize?:()=>void;
  onExpand?:()=>void;
  onCompleteTask?:(task:DeskTask)=>void;
  onClose:()=>void;
}){
  const [minutes,setMinutes]=useState<number>(25);
  const [remaining,setRemaining]=useState(25*60);
  const [running,setRunning]=useState(false);
  const [noise,setNoise]=useState(false);
  const [stats,setStats]=useState<FocusStats>(readStats);
  const [nowText,setNowText]=useState(()=>new Date().toTimeString().slice(0,5));
  const finishedRef=useRef(false);
  const stopNoiseRef=useRef<(() => void)|null>(null);

  const activeTask=tasks.find(t=>!t.done&&t.doing)||tasks.find(t=>!t.done&&t.priority===1)||tasks.find(t=>!t.done);

  useEffect(()=>{
    const tick=()=>setNowText(new Date().toTimeString().slice(0,5));
    const t=window.setInterval(tick,15000);
    return ()=>window.clearInterval(t);
  },[]);

  useEffect(()=>{
    if(!noise){stopNoiseRef.current?.();stopNoiseRef.current=null;return;}
    claimAudioChannel('focus-noise',{isAmbient:true});
    try{stopNoiseRef.current=createAmbientNoise();}catch{setNoise(false);}
    const off=onAudioChannelConflict('focus-noise',()=>setNoise(false));
    return ()=>{off();stopNoiseRef.current?.();stopNoiseRef.current=null;};
  },[noise]);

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
            setStats(bumpStats(minutes));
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
      if(e.key==='Escape'){e.preventDefault();if(running&&onMinimize)onMinimize();else onClose();}
      else if(e.key===' '&&(e.target as HTMLElement)?.tagName!=='BUTTON'){e.preventDefault();setRunning(r=>!r);}
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[minimized,running,onMinimize,onClose]);

  const mm=String(Math.floor(remaining/60)).padStart(2,'0');
  const ss=String(remaining%60).padStart(2,'0');

  if(minimized){
    return <div className="desk-focus-mini" role="region" aria-label="番茄专注迷你浮条" data-running={running||undefined}>
      <button type="button" className="desk-focus-mini-time" onClick={onExpand} title="点击展开全屏专注">
        <Flame size={14}/><span>{mm}:{ss}</span>
      </button>
      <button type="button" aria-label={running?'暂停专注':'继续专注'} onClick={()=>{if(remaining===0)setRemaining(minutes*60);setRunning(r=>!r);}}>
        {running?<Pause size={14}/>:<Play size={14}/>}
      </button>
      <button type="button" aria-label={noise?'关闭柔雨白噪音':'开启柔雨白噪音'} data-active={noise||undefined} onClick={()=>setNoise(n=>!n)}>
        {noise?<VolumeX size={14}/>:<CloudRain size={14}/>}
      </button>
      {onExpand&&<button type="button" aria-label="展开全屏" onClick={onExpand}><Maximize2 size={13}/></button>}
      <button type="button" aria-label="结束专注" onClick={onClose}><X size={14}/></button>
    </div>;
  }

  return <div className="desk-focus-overlay" role="dialog" aria-modal="true" aria-label="全屏番茄专注模式">
    <div className="desk-focus-top-actions">
      {onMinimize&&<button type="button" className="desk-focus-exit" onClick={onMinimize} aria-label="最小化到悬浮条"><Minimize2 size={16}/>最小化</button>}
      <button type="button" className="desk-focus-exit" onClick={onClose} aria-label="退出专注模式"><X size={18}/>退出专注</button>
    </div>
    <div className="desk-focus-center">
      <div className="desk-focus-clock">{nowText}</div>
      {stats.count>0&&<div className="desk-focus-stats"><Flame size={14}/>今日已完成 {stats.count} 个番茄 · 共 {stats.minutes} 分钟</div>}
      <div className="desk-focus-timer" aria-live="off">{mm}:{ss}</div>
      <div className="desk-focus-presets" role="group" aria-label="专注时长">
        {PRESETS.map(p=><button key={p} type="button" data-active={minutes===p||undefined}
          onClick={()=>{setRunning(false);setMinutes(p);setRemaining(p*60);}}>{p} 分钟</button>)}
      </div>
      <div className="desk-focus-controls">
        <button type="button" className="desk-focus-primary" onClick={()=>{
          if(remaining===0)setRemaining(minutes*60);
          setRunning(r=>!r);
        }}>{running?<><Pause size={18}/>暂停</>:<><Play size={18}/>{remaining===minutes*60?'开始专注':'继续专注'}</>}</button>
        <button type="button" className="desk-focus-secondary" aria-label="重置倒计时" onClick={()=>{setRunning(false);setRemaining(minutes*60);}}><RotateCcw size={16}/>重置</button>
        <button type="button" className="desk-focus-secondary" data-active={noise||undefined} aria-pressed={noise} aria-label="切换柔雨白噪音" onClick={()=>setNoise(n=>!n)}>
          {noise?<><VolumeX size={16}/>关闭雨声</>:<><CloudRain size={16}/>柔雨白噪音</>}
        </button>
      </div>
      {activeTask&&<div className="desk-focus-task">
        <span>当前聚焦：{activeTask.text}</span>
        {onCompleteTask&&<button type="button" onClick={e=>{const r=e.currentTarget.getBoundingClientRect();burstConfetti(r.left+r.width/2,r.top);onCompleteTask(activeTask);}}><CheckCircle2 size={15}/>完成</button>}
      </div>}
    </div>
  </div>;
}
