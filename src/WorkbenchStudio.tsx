import {advance} from '../server/task-cycle.mjs';
import {mobilePageQuery} from './bodyScrollLock';
import {useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import Calendar from './WorkbenchCalendar';
import DeviceStatus,{type DevicePanel} from './WorkbenchDeviceStatus';
import {
  Ellipsis,Trash2,StickyNote,CalendarDays,CloudSun,Server,Monitor,Heart,ListChecks,Bell,
  Sun,Cloud,CloudRain,CloudSnow,CloudLightning,CloudFog,Wind,Droplets,Thermometer,MapPin,Sunrise,Sunset,Umbrella,
  RefreshCw,Plus,Copy,Check,Download,ListPlus,Pin,X,Layers,History,Shuffle,Eye,Pencil,Hourglass,
} from 'lucide-react';
import {burstConfetti} from './workbenchMotionFx';
import {LiquidToggle,RollingDigits} from './uiCraft';
import {useAccount} from './WorkspaceProvider';
import WorkbenchEditor,{showWorkbenchMenu,useWorkbenchMenu,useWorkbenchLongPress} from './WorkbenchEditor';
import {showSiteToast} from './SiteToast';
import Tasks from './WorkbenchTasks';
import {laneOf,deskId,saveSettings,settingsPath,type DeskCountdown,type DeskData,type DeskNote,type DeskTask,type WidgetPosition,type Widget} from './workbenchPreferences';
import {ToolIcon,type WorkbenchTool as Tool} from './WorkbenchToolActions';
import type {WorkbenchView} from './workbenchView';

type CheckRecord={id:string;reason?:string;state:'reachable'|'unknown'|'error';ms:number;at:number};
type Health={checks:CheckRecord[];home?:{name:string;path:string}[];volume:{total:number;free:number}};

export function useStudio(view:WorkbenchView,manager:boolean){
  const [health,update]=useState<Health>();
  const [healthError,setHealthError]=useState(false);
  const [healthLoading,setHealthLoading]=useState(false);
  const [desk,setDesk]=useState<DeskData>(view.catalog?.preferences?.desk??{});
  const live=useRef(desk);
  const player={audio:null as ReactNode,controls:null as ReactNode};
  const pollHealth=useCallback(async(fresh=false,signal?:AbortSignal)=>{
    if(!manager)return;
    setHealthLoading(true);
    try{
      const r=await fetch(settingsPath+'/status'+(fresh?'?fresh=1':''),{cache:'no-store',signal});
      if(!r.ok)throw Error();
      const value=await r.json();
      if(!signal?.aborted){update(value);setHealthError(false);}
    }catch{
      if(!signal?.aborted)setHealthError(true);
    }finally{
      if(!signal?.aborted)setHealthLoading(false);
    }
  },[manager]);
  useEffect(()=>{
    if(!manager)return;
    const controller=new AbortController();
    const run=()=>{if(!document.hidden)void pollHealth(false,controller.signal);};
    void pollHealth(false,controller.signal);
    const timer=setInterval(run,30000);
    document.addEventListener('visibilitychange',run);
    return ()=>{clearInterval(timer);controller.abort();document.removeEventListener('visibilitychange',run);};
  },[manager,pollHealth]);
  const [sync,setSync]=useState<'ready'|'saving'|'offline'>('ready');
  const revision=useRef(0);
  const saving=useRef(0);
  const lastRefresh=useRef(0);
  const refreshTasks=useCallback(async(minAge=500)=>{
    if(!view.catalog?.taskService||document.hidden||saving.current)return;
    if(Date.now()-lastRefresh.current<minAge)return;
    lastRefresh.current=Date.now();
    const observed=revision.current;
    try{
      const data=await saveSettings(view,{},undefined,{refresh:true});
      if(observed!==revision.current||!view.catalog)return;
      if(JSON.stringify(data.desk?.tasks??[])!==JSON.stringify(live.current.tasks??[])){
        live.current={...live.current,tasks:data.desk?.tasks??[]};
        setDesk(live.current);
      }
      setSync('ready');
    }catch{if(observed===revision.current)setSync('offline');}
  },[view]);
  async function saveTasks(tasks:DeskTask[],changed:string){
    const previous=live.current.tasks??[];
    if(previous.some(t=>t.id===changed&&!t.done))tasks=tasks.map(t=>t.id===changed?advance(t):t);
    const sequence=++revision.current;
    saving.current++;
    live.current={...live.current,tasks};setDesk(live.current);
    setSync('saving');
    try{
      const data=await (view.catalog?.taskService
        ?saveSettings(view,{},undefined,{previous,tasks,changed})
        :saveSettings(view,{desk:live.current}));
      if(sequence===revision.current){
        live.current={...live.current,tasks:data.desk?.tasks??tasks};setDesk(live.current);
        setSync('ready');
      }
      return true;
    }catch(reason){
      if(sequence===revision.current){
        live.current={...live.current,tasks:view.catalog?.preferences?.desk?.tasks??previous};
        setDesk(live.current);setSync('offline');
        showSiteToast({type:'error',text:(reason as Error).message||'待办未同步，请重试。'});
      }
      return false;
    }finally{saving.current--;}
  }
  async function postponeTasks(ids:string[],today:string,at?:number){
    const target=new Set(ids);
    const eligibleNow=(t:DeskTask)=>target.has(t.id)&&!t.done&&!t.recurrence&&
      (t.remindAt?t.remindAt<=Date.now():!!t.date&&t.date<today);
    if(!target.size)return 0;
    const apply=(list:DeskTask[],match:(t:DeskTask)=>boolean)=>list.map(t=>{
      if(!match(t))return t;
      if(t.remindAt&&at)return {...t,date:undefined,remindAt:at,snoozeAt:undefined,reminderOffsets:undefined};
      const {remindAt:_,reminderOffsets:_offsets,snoozeAt:_snooze,...rest}=t;
      return {...rest,date:today};
    });
    if(view.catalog?.taskService){
      let count=0;
      for(const id of ids){
        const current=live.current.tasks??[];
        const item=current.find(t=>t.id===id&&eligibleNow(t));
        if(!item)continue;
        const ok=await saveTasks(apply(current,t=>t.id===id),id);
        if(!ok)break;
        count++;
      }
      return count;
    }
    const current=live.current.tasks??[];
    const eligible=current.filter(eligibleNow);
    if(!eligible.length)return 0;
    const ok=await saveTasks(apply(current,eligibleNow),eligible[0].id);
    return ok?eligible.length:0;
  }
  function change(patch:DeskData){
    const next={...live.current,...patch};
    live.current=next;setDesk(next);
    void saveSettings(view,{desk:view.catalog?.taskService?patch:next}).catch(()=>{
      if(live.current===next){live.current=view.catalog?.preferences?.desk??{};setDesk(live.current);}
      showSiteToast({type:'error',text:'个人设置未同步，请重试。'});
    });
  }
  const used=(id:string)=>change({used:{...live.current.used,[id]:Date.now()}});
  const syncDesk=useCallback((remote?:DeskData)=>{
    if(!remote||saving.current)return;
    const next={...live.current,...remote};
    if(JSON.stringify(next)!==JSON.stringify(live.current)){
      live.current=next;setDesk(next);
    }
  },[]);
  useEffect(()=>{
    const pushed=(event:MessageEvent)=>{if(event.data?.type==='desk-task-changed')void refreshTasks();};
    const onWake=()=>{void refreshTasks();};
    navigator.serviceWorker?.addEventListener('message',pushed);
    window.addEventListener('focus',onWake);
    window.addEventListener('desk-task-changed',onWake);
    return ()=>{navigator.serviceWorker?.removeEventListener('message',pushed);window.removeEventListener('focus',onWake);window.removeEventListener('desk-task-changed',onWake);};
  },[refreshTasks]);
  const [selected,inspect]=useState<string>();
  const [agenda,setAgenda]=useState(()=>new URLSearchParams(location.search).has('calendar'));
  return {agenda,setAgenda,view,manager,desk,change,syncDesk,used,health,healthError,healthLoading,refreshHealth:()=>void pollHealth(true),player,saveTasks,postponeTasks,refreshTasks,sync,selected,inspect,
    native:!!view.catalog?.openTodoApp,connected:!!view.catalog?.taskService};
}
type Studio=ReturnType<typeof useStudio>;
const checkTitle=(c:CheckRecord)=>({reachable:'入口可达',unknown:'暂时无法确认',error:'入口不可达'}[c.state])+(c.reason?' · '+c.reason:'')+
  ' · '+c.ms+' ms · '+new Date(c.at).toLocaleTimeString();
export function Status({check,fallback}:{check?:CheckRecord;fallback?:string}){
  const title=check?checkTitle(check):fallback;
  return title?<span role="img" aria-label={title} title={title} className="desk-status" data-state={check?.state??'unknown'}/>:null;
}

function relativeTime(iso?:string){
  if(!iso)return '';
  const diff=Math.max(0,Date.now()-Date.parse(iso));
  const m=Math.floor(diff/60000);
  if(m<1)return '刚刚';
  if(m<60)return m+' 分钟前';
  const h=Math.floor(m/60);
  if(h<24)return h+' 小时前';
  const d=Math.floor(h/24);
  if(d<7)return d+' 天前';
  return new Date(iso).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'});
}
function openMessageDrawer(id?:string|null){
  window.dispatchEvent(new CustomEvent('desk-open-message',{detail:{id:id??null}}));
}
type MessageRowItem={id:string;title:string;text?:string;createdAt?:string;unread?:boolean;source?:string};
function Messages({active}:{active:boolean}){
  const {summary,refresh}=useAccount().workbenchMessages;
  const [items,setItems]=useState<MessageRowItem[]>([]);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState(false);
  const fetchList=useCallback(async(signal?:AbortSignal)=>{
    setLoading(true);
    try{
      const r=await fetch('/api/workbench/messages?view=groups',{cache:'no-store',signal});
      if(!r.ok)throw Error();
      const data=await r.json();
      if(!signal?.aborted){setItems((data.messages??[]).slice(0,5));setError(false);}
    }catch{
      if(!signal?.aborted)setError(true);
    }finally{
      if(!signal?.aborted)setLoading(false);
    }
  },[]);
  useEffect(()=>{
    if(!active)return;
    const ctrl=new AbortController();
    void fetchList(ctrl.signal);
    return ()=>ctrl.abort();
  },[active,fetchList,summary?.unreadCount,summary?.latest?.id]);
  const unread=summary?.unreadCount??0;
  return <div className="desk-inbox-wrap">
    <div className="desk-inbox-head">
      <button type="button" className="desk-inbox" onClick={()=>openMessageDrawer(null)}>
        <span className="desk-inbox-count"><b>{unread}</b><small>条未读</small></span>
        <span className="desk-inbox-latest">{summary?.latest?.title||'打开消息列表'}</span>
      </button>
      <button type="button" className="desk-widget-mini-btn" aria-label="刷新消息" title="刷新消息" onClick={()=>{refresh();void fetchList();}}>
        <RefreshCw size={13} className={loading?'desk-spin':undefined}/>
      </button>
    </div>
    {error&&!items.length?<div className="desk-widget-empty-inline"><span>消息暂时不可用</span><button type="button" onClick={()=>void fetchList()}>重试</button></div>:
    items.length>0?<ul className="desk-inbox-list">
      {items.map(m=><li key={m.id}><button type="button" data-unread={m.unread||undefined} onClick={()=>openMessageDrawer(m.id)}>
        <i className="desk-inbox-dot" aria-hidden="true"/>
        <span className="desk-inbox-row-text">
          <strong>{m.title}</strong>
          {m.text&&<small>{m.text.replace(/[#*`[\]()]/g,'').replace(/\s+/g,' ').trim().slice(0,72)}</small>}
        </span>
        <time>{relativeTime(m.createdAt)}</time>
      </button></li>)}
    </ul>:<p className="desk-widget-muted">暂无新消息，点击打开收件箱</p>}
  </div>;
}

type WeatherInfo={
  name:string;temp:number;apparent:number;humidity:number;wind:number;code:number;
  sunrise?:string;sunset?:string;uvMax?:number;rainProb?:number;
  daily:{date:string;code:number;max:number;min:number}[];
};
function weatherMeta(code:number):{label:string;Icon:typeof Sun;tone:string}{
  if(code===0)return {label:'晴',Icon:Sun,tone:'clear'};
  if(code<=2)return {label:'多云',Icon:CloudSun,tone:'partly'};
  if(code===3)return {label:'阴',Icon:Cloud,tone:'cloud'};
  if(code===45||code===48)return {label:'雾',Icon:CloudFog,tone:'fog'};
  if((code>=51&&code<=67)||(code>=80&&code<=82))return {label:'雨',Icon:CloudRain,tone:'rain'};
  if((code>=71&&code<=77)||(code>=85&&code<=86))return {label:'雪',Icon:CloudSnow,tone:'snow'};
  if(code>=95)return {label:'雷暴',Icon:CloudLightning,tone:'storm'};
  return {label:'多云',Icon:CloudSun,tone:'partly'};
}
const shortDay=(iso:string,index:number)=>index===0?'今天':'周'+'日一二三四五六'[new Date(iso+'T12:00').getDay()];
function Weather({studio:{desk:{city},change},active}:{studio:Studio;active:boolean}){
  const [data,setData]=useState<WeatherInfo>();
  const [status,setStatus]=useState<'idle'|'loading'|'notfound'|'error'>('idle');
  const [editing,setEditing]=useState(!city);
  const last=useRef({city:'',at:0});
  const load=useCallback(async(target:string,signal?:AbortSignal)=>{
    const get=(url:string)=>fetch(url,{signal,referrerPolicy:'no-referrer',credentials:'omit'}).then(r=>{if(!r.ok)throw Error();return r.json();});
    setStatus('loading');
    try{
      const place=(await get('https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&name='+encodeURIComponent(target))).results?.[0];
      if(!place){if(!signal?.aborted){setData(undefined);setStatus('notfound');}return;}
      const res=await get('https://api.open-meteo.com/v1/forecast?latitude='+place.latitude+'&longitude='+place.longitude+
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max&timezone=auto&forecast_days=4');
      if(signal?.aborted)return;
      last.current={city:target,at:Date.now()};
      const daily=(res.daily?.time??[]).slice(0,4).map((date:string,i:number)=>({
        date,
        code:Number(res.daily.weather_code?.[i]??0),
        max:Math.round(Number(res.daily.temperature_2m_max?.[i]??0)),
        min:Math.round(Number(res.daily.temperature_2m_min?.[i]??0)),
      }));
      const sunrise=typeof res.daily?.sunrise?.[0]==='string'?res.daily.sunrise[0].slice(11,16):undefined;
      const sunset=typeof res.daily?.sunset?.[0]==='string'?res.daily.sunset[0].slice(11,16):undefined;
      const uvMax=typeof res.daily?.uv_index_max?.[0]==='number'?Math.round(res.daily.uv_index_max[0]):undefined;
      const rainProb=typeof res.daily?.precipitation_probability_max?.[0]==='number'?Math.round(res.daily.precipitation_probability_max[0]):undefined;
      setData({
        name:place.name,
        temp:Math.round(Number(res.current.temperature_2m)),
        apparent:Math.round(Number(res.current.apparent_temperature)),
        humidity:Math.round(Number(res.current.relative_humidity_2m)),
        wind:Math.round(Number(res.current.wind_speed_10m)),
        code:Number(res.current.weather_code??0),
        sunrise,sunset,uvMax,rainProb,
        daily,
      });
      setStatus('idle');
    }catch{
      if(!signal?.aborted)setStatus('error');
    }
  },[]);
  useEffect(()=>{
    if(!city){setData(undefined);setStatus('idle');setEditing(true);return;}
    if(!active)return;
    const ctrl=new AbortController();
    const run=()=>{if(!document.hidden)void load(city,ctrl.signal);};
    if(last.current.city!==city){last.current={city,at:0};}
    if(Date.now()-last.current.at>=1800000)queueMicrotask(()=>{if(!ctrl.signal.aborted)run();});
    const timer=setInterval(run,1800000);
    return ()=>{ctrl.abort();clearInterval(timer);};
  },[active,city,load]);
  const meta=data?weatherMeta(data.code):undefined;
  const Icon=meta?.Icon??CloudSun;
  return <div className="desk-weather-wrap">
    {data&&!editing?<>
      <div className="desk-weather-hero">
        <div className="desk-weather-left">
          <div className="desk-weather-city-row">
            <button type="button" className="desk-weather-city" title="更换城市" onClick={()=>setEditing(true)}>
              <MapPin size={12}/><span>{data.name}</span>
            </button>
            <button type="button" className="desk-widget-mini-btn" aria-label="刷新天气" title="刷新天气" onClick={()=>city&&void load(city)}>
              <RefreshCw size={12} className={status==='loading'?'desk-spin':undefined}/>
            </button>
          </div>
          <div className="desk-weather-temp"><b>{data.temp}°</b><span>{meta!.label}</span></div>
          {data.daily[0]&&<span className="desk-weather-range">最高 {data.daily[0].max}° · 最低 {data.daily[0].min}°</span>}
        </div>
        <span className="desk-weather-icon" data-tone={meta?.tone} aria-hidden="true"><Icon size={28} strokeWidth={1.7}/></span>
      </div>
      <div className="desk-weather-metrics">
        <span><Thermometer size={12}/>体感 <b>{data.apparent}°</b></span>
        <span><Droplets size={12}/><b>{data.humidity}%</b></span>
        <span><Wind size={12}/><b>{data.wind} km/h</b></span>
      </div>
      {(data.sunrise||data.rainProb!==undefined||data.uvMax!==undefined)&&<div className="desk-weather-astro">
        {data.sunrise&&data.sunset&&<span><Sunrise size={11} aria-hidden="true"/>{data.sunrise} <Sunset size={11} aria-hidden="true"/>{data.sunset}</span>}
        {data.uvMax!==undefined&&<span>UV {data.uvMax}{data.uvMax>=6?' · 防晒':''}</span>}
        {data.rainProb!==undefined&&data.rainProb>=30&&<span className="is-rain"><Umbrella size={11} aria-hidden="true"/>降水 {data.rainProb}%</span>}
      </div>}
      {data.daily.length>1&&<div className="desk-weather-forecast" aria-label="未来天气预报">
        {data.daily.map((d,i)=>{
          const m=weatherMeta(d.code);
          const DayIcon=m.Icon;
          return <div key={d.date} className="desk-weather-day">
            <span>{shortDay(d.date,i)}</span>
            <DayIcon size={14} strokeWidth={1.8} aria-hidden="true"/>
            <b>{d.max}°/{d.min}°</b>
          </div>;
        })}
      </div>}
    </>:<>
      {city&&status==='loading'&&<p className="desk-widget-muted">正在获取「{city}」天气…</p>}
      {status==='notfound'&&<div className="desk-widget-empty-inline"><span>未找到城市「{city}」</span></div>}
      {status==='error'&&<div className="desk-widget-empty-inline"><span>天气暂不可用</span>{city&&<button type="button" onClick={()=>void load(city)}>重试</button>}</div>}
      <form className="desk-weather-form" onSubmit={e=>{
        e.preventDefault();
        const next=String(new FormData(e.currentTarget).get('city')).trim();
        change({city:next});
        if(next)setEditing(false);
      }}>
        <div className="desk-weather-form-row">
          <input name="city" aria-label="天气城市" defaultValue={city} maxLength={32} placeholder="输入城市名称，如深圳"/>
          <button type="submit">查询</button>
          {data&&<button type="button" onClick={()=>setEditing(false)}>取消</button>}
        </div>
        <small>数据来自 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>，清空城市即停止查询</small>
      </form>
    </>}
  </div>;
}

type Result={id:string;title:string;createdAt?:string;attachments:{name:string;url:string}[]};
function useResults(q:string,files=false){
  const [rows,set]=useState<Result[]>([]);
  useEffect(()=>{
    const abort=new AbortController();
    set([]);
    if(!files&&!q)return;
    const timer=setTimeout(async()=>{
      try{
        const res=await fetch('/api/workbench/messages?'+new URLSearchParams({q,files:files?'1':'0'}),{cache:'no-store',signal:abort.signal});
        if(!res.ok)return;
        const {messages}=await res.json();
        if(!abort.signal.aborted)set(messages);
      }catch{/* The regular inbox remains available. */}
    },200);
    return ()=>{clearTimeout(timer);abort.abort();};
  },[q,files]);
  return rows;
}
type AskDesk=(query:string)=>void;

function initialNotes(desk:DeskData):DeskNote[]{
  if(desk.notes?.length)return desk.notes;
  return [{id:'note-main',text:desk.note??'',updatedAt:Date.now()}];
}
function noteLabel(text:string,index:number){
  const line=text.trim().split('\n')[0]?.trim()||'';
  return line?line.slice(0,10)+(line.length>10?'…':''):'便签 '+(index+1);
}
function Note({studio}:{studio:Studio}){
  const [notes,setNotes]=useState<DeskNote[]>(()=>initialNotes(studio.desk));
  const [activeId,setActiveId]=useState<string>(()=>initialNotes(studio.desk)[0].id);
  const [copied,setCopied]=useState(false);
  const pending=useRef(false);
  useEffect(()=>{
    if(pending.current)return;
    const remote=initialNotes(studio.desk);
    setNotes(remote);
    setActiveId(cur=>remote.some(n=>n.id===cur)?cur:remote[0].id);
  },[studio.desk.notes,studio.desk.note]);
  const activeNote=notes.find(n=>n.id===activeId)??notes[0];
  const commitNotes=useCallback((list:DeskNote[])=>{
    pending.current=false;
    studio.change({notes:list,note:list[0]?.text??''});
  },[studio]);
  useEffect(()=>{
    if(!pending.current)return;
    const timer=setTimeout(()=>commitNotes(notes),600);
    return ()=>clearTimeout(timer);
  },[notes,commitNotes]);
  function updateText(val:string){
    pending.current=true;
    setNotes(cur=>cur.map(n=>n.id===activeNote.id?{...n,text:val,updatedAt:Date.now()}:n));
  }
  function addNote(){
    if(notes.length>=8){showSiteToast({type:'info',text:'最多保存 8 条便签。'});return;}
    const nextNote:DeskNote={id:'note-'+deskId().slice(0,12),text:'',updatedAt:Date.now()};
    const next=[...notes,nextNote];
    setNotes(next);setActiveId(nextNote.id);
    commitNotes(next);
  }
  function deleteNote(){
    if(notes.length<=1){updateText('');commitNotes([{...activeNote,text:'',updatedAt:Date.now()}]);return;}
    const next=notes.filter(n=>n.id!==activeNote.id);
    setNotes(next);setActiveId(next[0].id);
    commitNotes(next);
  }
  async function toTask(){
    const trimmed=activeNote.text.trim();
    if(!trimmed)return;
    const lines=trimmed.split('\n').map(l=>l.trim()).filter(Boolean);
    const title=(lines[0]||trimmed).slice(0,120);
    const description=trimmed.length>title.length?trimmed:undefined;
    const id=deskId();
    if(await studio.saveTasks([{id,text:title,description,done:false},...studio.desk.tasks??[]],id))
      showSiteToast({type:'success',text:'已添加到待办，便签已保留。'});
  }
  async function copyNote(){
    if(!activeNote.text.trim())return;
    try{
      await navigator.clipboard.writeText(activeNote.text);
      setCopied(true);setTimeout(()=>setCopied(false),1500);
    }catch{showSiteToast({type:'error',text:'复制失败，请手动复制。'});}
  }
  const [previewMode,setPreviewMode]=useState(false);
  function renderInline(line:string){
    const parts:ReactNode[]=[];
    const regex=/(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+)/g;
    let last=0,m:RegExpExecArray|null,idx=0;
    while((m=regex.exec(line))!==null){
      if(m.index>last)parts.push(line.slice(last,m.index));
      const token=m[0];
      if(token.startsWith('**'))parts.push(<strong key={idx++}>{token.slice(2,-2)}</strong>);
      else if(token.startsWith('`'))parts.push(<code key={idx++}>{token.slice(1,-1)}</code>);
      else parts.push(<a key={idx++} href={token} target="_blank" rel="noopener noreferrer">{token}</a>);
      last=regex.lastIndex;
    }
    if(last<line.length)parts.push(line.slice(last));
    return parts;
  }
  function toggleChecklistLine(lineIndex:number,e:React.ChangeEvent<HTMLInputElement>){
    const lines=activeNote.text.split(/\r?\n/);
    const line=lines[lineIndex];
    if(!line)return;
    const checked=e.target.checked;
    if(checked){const r=e.target.getBoundingClientRect();burstConfetti(r.left+r.width/2,r.top+r.height/2);}
    lines[lineIndex]=line.replace(/^(\s*[-*]\s*)\[([ xX])\]/,`$1[${checked?'x':' '}]`);
    const nextNotes=notes.map(n=>n.id===activeNote.id?{...n,text:lines.join('\n'),updatedAt:Date.now()}:n);
    setNotes(nextNotes);commitNotes(nextNotes);
  }
  function togglePin(id:string){
    const next=notes.map(n=>n.id===id?{...n,pinned:!n.pinned,updatedAt:Date.now()}:n);
    next.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));
    setNotes(next);commitNotes(next);
  }
  function exportMarkdown(){
    if(!activeNote.text.trim())return;
    const title=(activeNote.text.trim().split(/\r?\n/)[0]||'deskflow-note').replace(/[\\/:*?"<>|]/g,'').slice(0,28)||'note';
    const url=URL.createObjectURL(new Blob([activeNote.text],{type:'text/markdown;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=`${title}.md`;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    showSiteToast({type:'success',text:`已导出 ${title}.md`});
  }
  const checklistStats=(()=>{
    const matches=activeNote.text.match(/^\s*[-*]\s*\[([ xX])\]/gm);
    if(!matches?.length)return null;
    const done=matches.filter(m=>/\[[xX]\]/.test(m)).length;
    return {done,total:matches.length};
  })();
  return <div className="desk-note-wrap">
    <div className="desk-note-tabs" role="tablist" aria-label="便签列表">
      {notes.map((n,i)=><button key={n.id} type="button" role="tab" aria-selected={n.id===activeNote.id}
        onClick={()=>{if(pending.current)commitNotes(notes);setActiveId(n.id);}}>{n.pinned&&<Pin size={10} className="desk-note-pin-mark" aria-hidden="true"/>}{noteLabel(n.text,i)}</button>)}
      {notes.length<8&&<button type="button" className="desk-note-add" aria-label="新建便签" title="新建便签" onClick={addNote}><Plus size={12}/></button>}
    </div>
    {previewMode?<div className="desk-note-preview">
      {activeNote.text.trim()?activeNote.text.split(/\r?\n/).map((line,i)=>{
        const chk=/^\s*[-*]\s*\[([ xX])\]\s*(.*)$/.exec(line);
        if(chk){
          const done=chk[1].toLowerCase()==='x';
          return <label key={i} className="desk-note-check" data-done={done||undefined}>
            <input type="checkbox" checked={done} onChange={e=>toggleChecklistLine(i,e)}/>
            <span>{renderInline(chk[2])}</span>
          </label>;
        }
        return line.trim()?<div key={i}>{renderInline(line)}</div>:<div key={i} style={{height:6}}/>;
      }):<span className="desk-widget-muted">暂无内容，点击编辑开始记录（支持 - [ ] 清单、**加粗**、链接）</span>}
    </div>:<textarea value={activeNote.text} aria-label="工作台便签" placeholder="随手记点灵感、清单或临时片段…（支持 - [ ] 勾选清单）" maxLength={4000}
      onBlur={()=>{if(pending.current)commitNotes(notes);}} onChange={e=>updateText(e.target.value)}/>}
    <div className="desk-note-foot">
      <small>{checklistStats?`${checklistStats.done}/${checklistStats.total} 清单 · `:''}{activeNote.text.length}/4000</small>
      <div className="desk-note-actions">
        <button type="button" aria-pressed={!!activeNote.pinned} aria-label={activeNote.pinned?'取消置顶':'置顶此便签'} title={activeNote.pinned?'取消置顶':'置顶到最前'} onClick={()=>togglePin(activeNote.id)}>
          <Pin size={12}/>
        </button>
        <button type="button" aria-pressed={previewMode} title={previewMode?'切换编辑模式':'切换 Markdown 清单预览'} onClick={()=>{if(pending.current)commitNotes(notes);setPreviewMode(v=>!v);}}>
          {previewMode?<><Pencil size={12}/>编辑</>:<><Eye size={12}/>预览</>}
        </button>
        {activeNote.text.trim()&&<button type="button" className="desk-widget-mini-btn" aria-label="导出 Markdown" title="导出为 .md 文件" onClick={exportMarkdown}><Download size={12}/></button>}
        <button type="button" className="desk-widget-mini-btn" disabled={!activeNote.text.trim()} title="复制内容" aria-label="复制便签" onClick={()=>void copyNote()}>
          {copied?<Check size={13}/>:<Copy size={13}/>}
        </button>
        <button type="button" disabled={!activeNote.text.trim()} onClick={()=>void toTask()}>
          <ListPlus size={13}/>转为待办
        </button>
        <button type="button" className="desk-widget-mini-btn" title={notes.length>1?'删除这条便签':'清空内容'} aria-label={notes.length>1?'删除这条便签':'清空内容'} onClick={deleteNote}>
          <Trash2 size={13}/>
        </button>
      </div>
    </div>
  </div>;
}

function CountdownWidget({studio}:{studio:Studio}){
  const items=studio.desk.countdowns??[];
  const [title,setTitle]=useState('');
  const [date,setDate]=useState('');
  const now=new Date();
  const year=now.getFullYear();
  const yearStart=new Date(year,0,1).getTime();
  const yearEnd=new Date(year+1,0,1).getTime();
  const yearPct=Math.min(100,Math.max(0,Math.round(((now.getTime()-yearStart)/(yearEnd-yearStart))*100)));
  const monthStart=new Date(year,now.getMonth(),1).getTime();
  const monthEnd=new Date(year,now.getMonth()+1,1).getTime();
  const monthPct=Math.min(100,Math.max(0,Math.round(((now.getTime()-monthStart)/(monthEnd-monthStart))*100)));
  const todayMid=new Date(year,now.getMonth(),now.getDate()).getTime();
  function add(e:React.FormEvent){
    e.preventDefault();
    const t=title.trim().slice(0,60);
    if(!t||!/^\d{4}-\d\d-\d\d$/.test(date))return;
    const next:DeskCountdown[]=[...items,{id:'cd-'+deskId(),title:t,date}].slice(0,12);
    studio.change({countdowns:next});
    setTitle('');setDate('');
  }
  return <div className="desk-countdown-wrap">
    <div className="desk-progress-bars">
      <div className="desk-progress-row"><div><span>{year} 年度进度</span><span>{yearPct}%</span></div><div className="desk-progress-track"><i style={{width:`${yearPct}%`}}/></div></div>
      <div className="desk-progress-row"><div><span>{now.getMonth()+1} 月进度</span><span>{monthPct}%</span></div><div className="desk-progress-track"><i style={{width:`${monthPct}%`}}/></div></div>
    </div>
    <div className="desk-countdown-list">
      {items.length?items.map(item=>{
        const target=Date.parse(item.date+'T00:00:00');
        const diff=Math.round((target-todayMid)/86400000);
        return <div key={item.id} className="desk-countdown-item">
          <strong title={`${item.title} · ${item.date}`}>{item.title}</strong>
          <span className="desk-countdown-days">
            {diff>0?<>还有 <RollingDigits value={diff} className="craft-rolling-compact"/> 天</>:diff===0?'就是今天 🎉':<>已过 <RollingDigits value={Math.abs(diff)} className="craft-rolling-compact"/> 天</>}
          </span>
          <button type="button" className="desk-countdown-del" aria-label={`移除 ${item.title}`} onClick={()=>studio.change({countdowns:items.filter(x=>x.id!==item.id)})}><X size={12}/></button>
        </div>;
      }):<span className="desk-widget-muted">在下方添加重要日期或目标里程碑</span>}
    </div>
    {items.length<12&&<form className="desk-countdown-form" onSubmit={add}>
      <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="里程碑名称" maxLength={60} aria-label="倒数日名称"/>
      <input type="date" value={date} onChange={e=>setDate(e.target.value)} aria-label="目标日期"/>
      <button type="submit" disabled={!title.trim()||!date}>添加</button>
    </form>}
  </div>;
}

export const widgetIcons={天气:CloudSun,日历:CalendarDays,待办:ListChecks,服务:Server,设备状态:Monitor,消息:Bell,收藏:Heart,便签:StickyNote,倒数日:Hourglass};
type WidgetCardProps={
 capacity:number; position?:WidgetPosition; mobileFull?:boolean;
 id:string;kind:Widget;size:string;resize:(size:string)=>void;remove:()=>void;onMovePage?:()=>void;
 dragging:boolean;insert?:'before'|'after';children:ReactNode;
};

export function useCardSize(label:string,size:string,capacity:number,save:(s:string)=>void,position?:WidgetPosition,open?:(button:HTMLButtonElement)=>void){
  const [columns,rows]=size.split('x').map(Number);
  const width=Math.min(columns,capacity||columns);
  const drag=useRef<{id:number;x:number;y:number;dx:number;dy:number;value:string;handle:HTMLButtonElement}|null>(null);
  const [draft,preview]=useState<string>();
  const moved=useRef(false);
  function cancel(){
    if(!drag.current)return;
    const {handle,id}=drag.current;
    drag.current=null;
    if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
    moved.current=true;preview(undefined);
  }
  useEffect(()=>{
    function escape(e:KeyboardEvent){if(e.key==='Escape')cancel();}
    window.addEventListener('keydown',escape);
    window.addEventListener('blur',cancel);
    return ()=>{window.removeEventListener('keydown',escape);window.removeEventListener('blur',cancel);};
  },[]);
  function resolve(x:number,y:number){
    const w=x?Math.max(1,Math.min(capacity||1,width+x)):columns;
    return w+'x'+Math.max(1,Math.min(2000,rows+y));
  }
  const display=draft??size;
  const [w,h]=display.split('x').map(Number);
  const span=Math.min(capacity||1,w);
  const placement={gridColumn:(position?Math.min(position.column,position.columns-span+1)+' / ':'')+'span '+span,
    gridRow:(position?position.row+' / ':'')+'span '+h};
  const grip=<button type="button" className="desk-height" aria-label={'调整'+label+'大小'}
    title="拖动调整宽度和高度，或使用方向键" onPointerDown={e=>{
      e.stopPropagation();
      if(!e.isPrimary||e.button!==0||e.pointerType==='touch'||matchMedia(mobilePageQuery).matches)return;
      const css=getComputedStyle(e.currentTarget.closest('.workbench-grid')!);
      const dx=parseFloat(css.gridTemplateColumns)+parseFloat(css.columnGap),dy=parseFloat(css.gridAutoRows)+parseFloat(css.rowGap);
      if(!dx||!dy)return;
      moved.current=false;
      drag.current={id:e.pointerId,x:e.clientX,y:e.clientY+scrollY,dx,dy,value:size,handle:e.currentTarget};
      e.currentTarget.setPointerCapture(e.pointerId);
    }} onPointerMove={e=>{
      const d=drag.current;
      if(!d||d.id!==e.pointerId)return;
      if(!moved.current&&Math.hypot(e.clientX-d.x,e.clientY+scrollY-d.y)<5)return;
      moved.current=true;
      if(e.clientY>innerHeight-35||e.clientY<50){
        const scroller=d.handle.closest<HTMLElement>('#site-content');
        const step=e.clientY<50?-14:14;
        if(scroller&&scroller.scrollHeight>scroller.clientHeight+1)scroller.scrollTop+=step;
        else window.scrollBy({top:step,behavior:'instant'});
      }
      d.value=resolve(Math.round((e.clientX-d.x)/d.dx),Math.round((e.clientY+scrollY-d.y)/d.dy));
      preview(d.value);
    }} onPointerCancel={cancel} onLostPointerCapture={cancel} onPointerUp={e=>{
      const d=drag.current;
      if(!d||d.id!==e.pointerId)return;
      drag.current=null;preview(undefined);
      if(d.value!==size)save(d.value);
    }} onKeyDown={e=>{
      if(!e.key.startsWith('Arrow'))return;
      e.preventDefault();e.stopPropagation();
      const value=resolve(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'));
      if(size!==value)save(value);
    }} onClick={e=>{e.stopPropagation();if(!e.detail||!moved.current)open?.(e.currentTarget);}}/>;
  return {placement,display,grip};
}

export function WidgetCard({id,kind,size,capacity,position,mobileFull,resize,remove,onMovePage,dragging,insert,children}:WidgetCardProps){
  const [columns,rows]=size.split('x').map(Number);
  const {menu,trigger,panel}=useWorkbenchMenu();
  const press=useWorkbenchLongPress((x,y)=>{if(menu.current)showWorkbenchMenu(menu.current,x,y);},
    target=>target instanceof Element&&!!target.closest('[data-widget-grip]'));
  const {placement,display,grip}=useCardSize(kind,size,capacity,resize,position,open);
  const widthChoices=capacity>=4?[1,2,3,4]:capacity===3?[1,2,3]:[1,2];
  const choose=(x:number,y:number)=>{
    menu.current?.hidePopover();
    const value=x+'x'+y;
    if(size!==value)resize(value);
  };
  function open(button:HTMLButtonElement){
    const rect=button.getBoundingClientRect();
    const panel=menu.current!;
    if(panel.matches(':popover-open')){panel.hidePopover();return;}
    showWorkbenchMenu(panel,rect.right,rect.bottom+5);
    panel.style.left=Math.max(8,rect.right-panel.offsetWidth)+'px';
    if(rect.bottom+5+panel.offsetHeight>innerHeight-8)panel.style.top=Math.max(8,rect.top-panel.offsetHeight-5)+'px';
  }
  return <div className="workbench-tool-shell" style={placement} data-size={display} data-resizing={display!==size?display.replace('x',' × '):undefined}>
    <div className="workbench-card desk-widget site-card site-card-neutral" data-workbench-tool={id}
      {...press.pointerEvents} data-widget={kind} data-drag-source={dragging||undefined} data-insert={insert} tabIndex={0}
      aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight"
      onContextMenu={e=>{
        if(e.defaultPrevented||(e.target as Element).closest('input,textarea,dialog,[popover]'))return;
        e.preventDefault();if(!press.claimContext())showWorkbenchMenu(menu.current!,e.clientX,e.clientY);
      }}>
      {children}
      {kind!=='待办'&&<button type="button" className="desk-widget-options" {...trigger} aria-label={kind+'组件设置'} title="调整尺寸或移除组件"
        onPointerDown={e=>e.stopPropagation()} onClick={e=>open(e.currentTarget)}><Ellipsis size={17}/></button>}
      {grip}
    </div>
    <div {...panel} popover="manual" className="workbench-tool-menu desk-widget-settings" role="group" aria-label={kind+'组件尺寸'}>
      <div className="desk-sizes"><b>宽度</b>{widthChoices.map(n=>
        <button type="button" key={n} disabled={mobileFull} aria-pressed={columns===n} onClick={()=>choose(n,rows)}>{n} 列</button>)}</div>
      <div className="desk-sizes"><b>高度</b>{[1,2,3,4].map(n=>
        <button type="button" key={n} aria-pressed={rows===n}
          onClick={()=>choose(columns,n)}>{n} 行</button>)}</div>
      <hr/>
      <button type="button" className="workbench-menu-danger" onClick={remove}><Trash2 size={16}/>移除组件</button>
      {onMovePage&&<button type="button" className="desk-touch-action" onClick={()=>{menu.current?.hidePopover();onMovePage();}}><Layers size={16}/>移动到分页…</button>}
    </div>
  </div>;
}

export function WidgetBody({kind,studio,tools,pins,unpin,id,drafts,active}:{ask?:AskDesk;id:string;drafts:Map<string,string>;active:boolean;kind:Widget;studio:Studio;tools:Tool[];pins:string[];unpin?:(id:string)=>void}){
  const list=tools.filter(t=>pins.includes(t.id));
  const {checks=[],volume}=studio.health??{};
  const [details,setDetails]=useState<DevicePanel>(null);
  const Icon=widgetIcons[kind];
  const body:Record<Widget,()=>ReactNode>={
    消息:()=><Messages active={active}/>,
    日历:()=><Calendar studio={studio} active={active}/>,
    便签:()=><Note studio={studio}/>,
    倒数日:()=><CountdownWidget studio={studio}/>,
    待办:()=><Tasks view={studio.view} calendar={()=>studio.setAgenda(true)} id={id} drafts={drafts} visible={active} native={studio.native} tasks={studio.desk.tasks??[]} save={studio.saveTasks} postpone={studio.postponeTasks} refresh={studio.refreshTasks} sync={studio.sync} connected={studio.connected}/>,
    天气:()=><Weather studio={studio} active={active}/>,
    设备状态:()=>studio.manager?<DeviceStatus details={details} setDetails={setDetails} active={active} tools={tools}/>:<span>仅管理员可查看设备状态</span>,
    服务:()=>{
      if(!volume){
        return <div className="desk-widget-empty-inline">
          <span>{studio.healthError?'服务状态刷新失败':'正在取得服务状态…'}</span>
          <button type="button" onClick={studio.refreshHealth}>{studio.healthLoading?'刷新中…':'重试'}</button>
        </div>;
      }
      const totalGb=Math.round(volume.total/1073741824);
      const freeGb=Math.round(volume.free/1073741824);
      const usedGb=Math.max(0,totalGb-freeGb);
      const pct=volume.total?Math.min(100,Math.round((volume.total-volume.free)/volume.total*100)):0;
      return <div className="desk-service-wrap">
        <div className="desk-service-storage">
          <div className="desk-service-storage-head">
            <span>数据卷可用 · {freeGb} GB</span>
            <small>{usedGb}/{totalGb} GB ({pct}%)</small>
          </div>
          <progress value={volume.total-volume.free} max={volume.total}/>
        </div>
        <div className="desk-service-controls">
          <LiquidToggle compact checked={!!studio.desk.alerts} onChange={next=>studio.change({alerts:next})} label="服务异常提醒"/>
          <button type="button" className="desk-widget-mini-btn" aria-label="刷新服务状态" title={studio.healthError?'上次刷新失败，点击重试':'刷新服务状态'} onClick={studio.refreshHealth}>
            <RefreshCw size={12} className={studio.healthLoading?'desk-spin':undefined}/>
          </button>
        </div>
        {studio.healthError&&<small className="desk-service-stale">上次刷新失败，显示缓存结果</small>}
        <div className="desk-service-list">
          {checks.map(c=>{
            const tool=tools.find(t=>t.id===c.id);
            const label=tool?.title??c.id;
            const detail=c.state==='reachable'?c.ms+' ms':c.reason||'入口不可达';
            return tool?.url?<a key={c.id} className="desk-service-row" href={tool.url} target="_blank" rel="noreferrer" title={checkTitle(c)} onClick={()=>studio.used(tool.id)}>
              <Status check={c}/><span className="desk-service-name">{label}</span><small data-state={c.state}>{detail}</small>
            </a>:<span key={c.id} className="desk-service-row" title={checkTitle(c)}>
              <Status check={c}/><span className="desk-service-name">{label}</span><small data-state={c.state}>{detail}</small>
            </span>;
          })}
        </div>
      </div>;
    },
    收藏:()=>list.length?<div className="desk-fav-grid">
      {list.map(t=>{
        const check=studio.manager?studio.health?.checks.find(c=>c.id===t.id):undefined;
        return <div key={t.id} className="desk-fav-item">
          <a href={t.url} onClick={()=>studio.used(t.id)} target="_blank" rel="noreferrer" title={t.title}>
            <span className="desk-fav-icon"><ToolIcon src={t.icon} title={t.title} bookmarkUrl={t.revision==='bookmark'?t.url:undefined}/></span>
            <span className="desk-fav-title">{t.title}</span>
            {check&&<Status check={check}/>}
          </a>
          {unpin&&<button type="button" className="desk-fav-remove" aria-label={'取消收藏 '+t.title} title="取消收藏" onClick={()=>unpin(t.id)}><X size={11}/></button>}
        </div>;
      })}
    </div>:<p className="desk-widget-muted">右键工具卡片选择「加入收藏」</p>,
  };
  return <><strong data-widget-grip title="拖动标题移动组件"><Icon size={16}/>{kind}
      {kind==='设备状态'&&studio.manager&&<button type="button" className="desk-device-details" aria-haspopup="dialog" onPointerDown={e=>e.stopPropagation()} onClick={()=>setDetails('logs')}>详情</button>}
    </strong>
    <div className="desk-widget-body" onPointerDown={e=>{
      const target=e.target as Element;
      if(e.pointerType==='touch'){
        if(target.closest('dialog,[popover],input,textarea,select,[contenteditable=true],[role=slider]'))e.stopPropagation();
        return;
      }
      if(target.closest('button,a,input,label,textarea,select,form,dialog,[popover],[contenteditable],[draggable=true]'))e.stopPropagation();
    }} onClick={e=>e.stopPropagation()}>{body[kind]()}</div></>;
}

const normalize=(q:string)=>q.toLowerCase().replace(/[\s·，。？?、_-]/g,'');
const media=/影视|电影|视频|影音|剧集|音乐|播放|歌单|music|emby|plex|jellyfin|moviepilot|symedia/i;
function intent(q:string){
  return normalize(q).replace(/^(请|帮我|想|请帮我|把|打开|查找|找|启动|一下|之前部署|查询|看看|我的|切换到|切换|的)+/g,'')
    .replace(/(现在|目前|的|相关|正常吗|在线吗|状态|是否|服务器|服务|工具|应用|运行|怎么样|整理到一个文件夹)/g,'');
}
function match(text:string,key:string){
  if(!key)return true;
  let at=0;
  for(const c of key){at=text.indexOf(c,at)+1;if(!at)return false;}
  return true;
}
export function useToolMatches(q:string,tools:Tool[],aliases:Record<string,string>,commands?:DeskData){
  const used=commands?.used;
  const [phonetic,index]=useState<Record<string,string>>({});
  const titles=q.trim()?JSON.stringify(tools.map(t=>[t.id,t.title,aliases[t.id]])):'';
  useEffect(()=>{
    if(!titles)return;
    let live=true;
    void import('pinyin-pro').then(({pinyin})=>{
      if(!live)return;
      index(Object.fromEntries((JSON.parse(titles) as string[][]).map(([id,title,alias])=>{
        const words=pinyin(title+' '+(alias||''),{toneType:'none',type:'array'});
        return [id,normalize(words.join('')+' '+words.map(w=>w[0]).join(''))];
      })));
    }).catch(()=>{});
    return ()=>{live=false;};
  },[titles]);
  const key=normalize(q),terms=intent(q),check=/状态|正常|在线|怎么样/.test(q);
  const unused=/没用|没使用|未使用|不常用/.test(q);
  const group=/整理|归类|文件夹/.test(q)&&/影视|影音|音乐/.test(q);
  const candidates=tools.filter(t=>{
    if(!commands&&!key)return false;
    if(commands&&unused)return !used?.[t.id]||Date.now()-used[t.id]>30*86400000;
    if(commands&&group)return media.test(t.title+' '+t.description);
    const device=t.device||'';
    const field=normalize(device+t.title+' '+(aliases[t.id]||'')+t.group+t.description);
    return !key||field.includes(key)||match(phonetic[t.id]||'',key)||match(normalize(t.title),key)||
      (!!terms&&(match(field,terms)||terms==='音乐'&&media.test(t.title)))||
      commands&&check&&!terms&&!!t.device;
  });
  return {key,terms,check,unused,group,candidates};
}
export function Highlight({text,term}:{text:string;term:string}){
  const at=term?text.toLowerCase().indexOf(term.toLowerCase()):-1;
  return at<0?<span>{text}</span>:<span>{text.slice(0,at)}<mark>{text.slice(at,at+term.length)}</mark>{text.slice(at+term.length)}</span>;
}

export function DeskLauncher({create,initial,studio,tools,aliases,current,names,close,choose,organize,openTool,randomWallpaper}:{
  create:(text:string)=>void;initial:string;studio:Studio;tools:Tool[];aliases:Record<string,string>;current:string;names:string[];close:()=>void;
  choose:(name:string)=>void;organize:(ids:string[],name:string)=>void;openTool:(t:Tool)=>void;
  randomWallpaper?:()=>void;
}){
  const [q,type]=useState(initial),[cursor,move]=useState(0),[confirm,request]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  useEffect(()=>{input.current?.focus();},[]);
  const scope=q.trim().match(/^(?:查找|搜索|查看)?(待办|消息|文件|附件)[：: ]*/);
  const localQuery=q.trim().slice(scope?.[0].length??0);
  const {key,check,unused,group,candidates}=useToolMatches(scope?'':q,tools,aliases,studio.desk);
  const tasks=scope?.[1]==='待办';
  const files=scope?.[1]==='文件'||scope?.[1]==='附件';
  const results=useResults(tasks||check||group||unused?'':localQuery,files);
  const inbox=scope?.[1]==='消息'&&!localQuery;
  const needle=normalize(localQuery);
  const rows:{section:string;label:string;note:string;tool?:Tool;icon?:ReactNode;run:()=>void}[]=[];
  function filterBy(name:string){
    type((name?name+' ':'')+localQuery);
    move(0);request(false);input.current?.focus();
  }
  if(inbox)rows.push({section:'消息',label:'查看工作台消息',note:'消息',run:()=>{close();openMessageDrawer(null);}});
  if((scope||key)&&!group&&!check&&!unused){
    for(const t of studio.desk.tasks??[])if((!scope||tasks)&&normalize(t.text).includes(needle))
      rows.push({section:'待办',label:t.text,note:!t.done&&t.remindAt?new Date(t.remindAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):laneOf(t),run:()=>{close();studio.inspect(t.id);}});
    if(!scope){
      const allNotes=initialNotes(studio.desk).filter(n=>n.text.trim());
      for(const n of allNotes)if(normalize(n.text).includes(needle))
        rows.push({section:'便签',label:n.text.trim().split('\n')[0].slice(0,48),note:'便签',icon:<StickyNote size={15}/>,run:()=>{void navigator.clipboard?.writeText(n.text).then(()=>showSiteToast({type:'success',text:'已复制便签内容'}));close();}});
    }
    for(const r of results){
      for(const a of r.attachments)if(scope?.[1]!=='消息'&&normalize(a.name).includes(needle))rows.push({section:'文件',label:a.name,note:a.name.match(/\.([a-z0-9]{1,6})$/i)?.[1].toUpperCase()||'文件',run:()=>{window.open(a.url,'_blank','noopener,noreferrer');close();}});
      if(!files)rows.push({section:'消息',label:r.title,note:'消息',run:()=>{close();openMessageDrawer(r.id);}});
    }
  }
  if(group&&candidates.length)rows.push({section:'整理',label:confirm?'确认整理到「影音」':'预览整理到「影音」',note:'共 '+candidates.length+' 项 · '+current,
    run:()=>{if(!confirm){request(true);return;}organize(candidates.map(t=>t.id),'影音');close();}});
  if(!group&&!check&&!unused){
    for(const name of names)if(key&&normalize(name).includes(key))rows.push({section:'分页',label:name,note:'分类',run:()=>{choose(name);close();}});
    if(key&&/历史|完成记录|归档/.test(q))
      rows.push({section:'快捷操作',label:'打开待办完成记录',note:'历史与导出',icon:<History size={15}/>,run:()=>{close();window.dispatchEvent(new Event('desk-open-task-history'));}});
    if(key&&randomWallpaper&&/随机壁纸|换壁纸|切换壁纸/.test(q))
      rows.push({section:'快捷操作',label:'随机切换一张壁纸',note:'外观',icon:<Shuffle size={15}/>,run:()=>{close();randomWallpaper();}});
    if(key&&/日历|日程/.test(q))
      rows.push({section:'快捷操作',label:'打开工作台日历',note:'日程与待办',icon:<CalendarDays size={15}/>,run:()=>{close();studio.setAgenda(true);}});
  }
  if(!scope)for(const t of candidates){
    const record=studio.health?.checks.find(c=>c.id===t.id);
    const last=studio.desk.used?.[t.id];
    const note=check?(record?checkTitle(record):'没有可用检测记录'):unused?(last?'上次打开 '+new Date(last).toLocaleDateString():'暂无打开记录'):
      [t.device,t.group].filter(Boolean).join(' · ');
    rows.push({section:'工具',label:t.title,note,tool:t,run:()=>{if(!group){openTool(t);close();}}});
  }
  const sections=[...new Set(rows.map(r=>r.section))];
  rows.sort((a,b)=>sections.indexOf(a.section)-sections.indexOf(b.section));
  const count=group?rows.filter(row=>!row.tool).length:rows.length;
  const selected=Math.min(cursor,Math.max(0,count-1));
  useEffect(()=>{document.getElementById('desk-option-'+selected)?.scrollIntoView({block:'nearest'});},[selected]);
  return <WorkbenchEditor browse title="快速启动" close={close} done="" save={async()=>{}}>
    <div className="desk-launch" onKeyDown={e=>{
      if(e.nativeEvent.isComposing||e.target!==input.current)return;
      if(e.key==='Enter'){e.preventDefault();rows[selected]?.run();}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();move((selected+(e.key==='ArrowDown'?1:-1)+count)%Math.max(count,1));}
    }}>
      <input ref={input} placeholder="搜索书签、待办、便签或消息" aria-label="工作台搜索" autoComplete="off"
        role="combobox" aria-expanded="true" aria-controls="desk-options" aria-activedescendant={rows.length?'desk-option-'+selected:undefined}
        value={q} onChange={e=>{type(e.target.value);move(0);request(false);}}/>
      <div className="desk-scope" aria-label="搜索范围">
        {['','待办','文件','消息'].map(name=><button type="button" key={name} aria-pressed={(scope?.[1]||'')===name} onClick={()=>filterBy(name)}>{name||'全部'}</button>)}
      </div>
      {!q&&<div className="desk-folder-controls">{['GitHub','服务状态','最近没使用工具','待办','完成记录'].map(hint=>
        <button key={hint} type="button" onClick={()=>{type(hint);move(0);input.current?.focus();}}>{hint}</button>)}</div>}
      {confirm&&<small>移入本页新文件夹，仅影响你的布局，可撤销。</small>}
      <div id="desk-options" role="listbox">{rows.map(({label,note,tool,icon,run,section},i)=>
        <div key={section+i} role="presentation">
          {(i===0||section!==rows[i-1].section)&&<strong className="desk-result-heading">{section}</strong>}
        <button id={'desk-option-'+i} key={i} type="button" role="option" aria-selected={selected===i}
          onClick={run} disabled={group&&!!tool}>
          {tool?<span className="workbench-drag-icon"><ToolIcon src={tool.icon} title={tool.title} bookmarkUrl={tool.revision==='bookmark'?tool.url:undefined}/></span>:icon&&<span className="desk-launch-ico">{icon}</span>}
          <Highlight text={label} term={localQuery}/>{note&&note!==section&&<small>{note}</small>}
        </button></div>)}
        {!rows.length&&<p role="status">{!localQuery&&tasks?'还没有待办':'没有匹配的结果'}<br/><small>换个关键词，或切换搜索范围</small></p>}
      </div>
      {localQuery&&!group&&!unused&&!check&&<div className="desk-scope desk-launch-actions">
        {(!scope||tasks)&&localQuery.length<=160&&<button type="button" onClick={()=>create(localQuery)}>＋ 新建待办</button>}
        {scope&&<button type="button" onClick={()=>filterBy('')}>搜索全部</button>}
      </div>}
      <small className="desk-launch-keys"><kbd>↑</kbd><kbd>↓</kbd>选择<kbd>Enter</kbd>{group?confirm?'确认整理':'预览':rows[selected]?.section==='分页'?'切换':rows[selected]?.section==='待办'?'编辑':'打开'}<kbd>Esc</kbd>关闭</small>
    </div>
  </WorkbenchEditor>;
}
