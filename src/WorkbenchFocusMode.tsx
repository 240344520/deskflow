import {useEffect,useRef,useState} from 'react';
import {CheckCircle2,Pause,Play,RotateCcw,X} from 'lucide-react';
import type {DeskTask} from './workbenchPreferences';

const PRESETS=[15,25,45] as const;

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

export default function WorkbenchFocusMode({tasks,onCompleteTask,onClose}:{
  tasks:DeskTask[];
  onCompleteTask?:(task:DeskTask)=>void;
  onClose:()=>void;
}){
  const [minutes,setMinutes]=useState<number>(25);
  const [remaining,setRemaining]=useState(25*60);
  const [running,setRunning]=useState(false);
  const [nowText,setNowText]=useState(()=>new Date().toTimeString().slice(0,5));
  const finishedRef=useRef(false);

  const activeTask=tasks.find(t=>!t.done&&t.doing)||tasks.find(t=>!t.done&&t.priority===1)||tasks.find(t=>!t.done);

  useEffect(()=>{
    const tick=()=>setNowText(new Date().toTimeString().slice(0,5));
    const t=window.setInterval(tick,15000);
    return ()=>window.clearInterval(t);
  },[]);

  useEffect(()=>{
    if(!running)return;
    finishedRef.current=false;
    const timer=window.setInterval(()=>{
      setRemaining(prev=>{
        if(prev<=1){
          setRunning(false);
          if(!finishedRef.current){finishedRef.current=true;playGentleChime();}
          return 0;
        }
        return prev-1;
      });
    },1000);
    return ()=>window.clearInterval(timer);
  },[running]);

  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){e.preventDefault();onClose();}
      else if(e.key===' '&&(e.target as HTMLElement)?.tagName!=='BUTTON'){e.preventDefault();setRunning(r=>!r);}
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[onClose]);

  const mm=String(Math.floor(remaining/60)).padStart(2,'0');
  const ss=String(remaining%60).padStart(2,'0');

  return <div className="desk-focus-overlay" role="dialog" aria-modal="true" aria-label="全屏番茄专注模式">
    <button type="button" className="desk-focus-exit" onClick={onClose} aria-label="退出专注模式"><X size={18}/>退出专注</button>
    <div className="desk-focus-center">
      <div className="desk-focus-clock">{nowText}</div>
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
      </div>
      {activeTask&&<div className="desk-focus-task">
        <span>当前聚焦：{activeTask.text}</span>
        {onCompleteTask&&<button type="button" onClick={()=>onCompleteTask(activeTask)}><CheckCircle2 size={15}/>完成</button>}
      </div>}
    </div>
  </div>;
}
