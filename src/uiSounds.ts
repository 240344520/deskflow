/* Synthesised tactile micro-interaction sounds via Web Audio API (0 external audio files).
 * Sound recipes adapted from Bencho (MIT, https://bencho.dev/sounds) and cuelume (MIT). */

type Note={
  hz:number;
  to?:number;
  glide?:number;
  ms:number;
  gain?:number;
  wave?:OscillatorType;
  cut?:number;
  at?:number;
  atk?:number;
  noise?:'bandpass'|'lowpass';
  q?:number;
  lin?:true;
};

const SOUNDS={
  tick:[{hz:196,to:130,ms:120,gain:0.055,wave:'sine',cut:900}],
  latch:[{hz:256,ms:75,gain:0.048,wave:'square',cut:2200,atk:8}],
  glint:[
    {hz:2270,to:2080,ms:30,gain:0.032,atk:1,glide:10},
    {hz:3370,to:3100,ms:26,gain:0.025,atk:1},
    {hz:4200,ms:18,gain:0.028,noise:'bandpass',q:1.2,atk:1},
  ],
  plop:[
    {hz:480,to:300,glide:18,ms:23,gain:0.052,atk:1},
    {hz:600,to:900,glide:40,ms:56,gain:0.015,atk:12},
    {hz:960,to:600,glide:18,ms:18,gain:0.015,atk:1},
  ],
  landed:[
    {hz:330,to:620,ms:110,gain:0.015,wave:'triangle',cut:1400,atk:26},
    {hz:784,ms:110,gain:0.034,wave:'sine',cut:2600,atk:4,at:65},
    {hz:1047,ms:120,gain:0.034,wave:'sine',cut:2800,atk:4,at:130},
    {hz:1319,ms:380,gain:0.036,wave:'sine',cut:3000,atk:5,at:195},
  ],
  wisp:[{hz:660,to:720,ms:38,gain:0.022,wave:'sine'}],
  sigh:[{hz:262,to:131,ms:30,gain:0.048,wave:'triangle',cut:1700,atk:8}],
  bump:[{hz:208,to:165,ms:100,gain:0.026,wave:'sine',cut:520,atk:10}],
} satisfies Record<string,Note[]>;

export type UiSoundName=keyof typeof SOUNDS;

const STORAGE_KEY='deskflow-ui-sounds-v1';
const SOUND_EVENT='deskflow-ui-sounds-change';

let audioCtx:AudioContext|null=null;
const noiseMap=new WeakMap<BaseAudioContext,AudioBuffer>();

function noiseBuffer(ctx:BaseAudioContext){
  let buf=noiseMap.get(ctx);
  if(!buf){
    buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*1.5),ctx.sampleRate);
    const data=buf.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    noiseMap.set(ctx,buf);
  }
  return buf;
}

export function isUiSoundsEnabled():boolean{
  if(typeof window==='undefined')return false;
  try{return localStorage.getItem(STORAGE_KEY)==='1';}catch{return false;}
}

export function setUiSoundsEnabled(enabled:boolean){
  if(typeof window==='undefined')return;
  try{
    if(enabled)localStorage.setItem(STORAGE_KEY,'1');
    else localStorage.removeItem(STORAGE_KEY);
  }catch{}
  window.dispatchEvent(new CustomEvent(SOUND_EVENT,{detail:enabled}));
  if(enabled)playUiSound('latch',{force:true,volume:0.9});
}

export function onUiSoundsChange(listener:(enabled:boolean)=>void){
  if(typeof window==='undefined')return ()=>{};
  const onEvt=(e:Event)=>listener(Boolean((e as CustomEvent<boolean>).detail));
  const onStorage=(e:StorageEvent)=>{if(e.key===STORAGE_KEY)listener(e.newValue==='1');};
  window.addEventListener(SOUND_EVENT,onEvt);
  window.addEventListener('storage',onStorage);
  return ()=>{
    window.removeEventListener(SOUND_EVENT,onEvt);
    window.removeEventListener('storage',onStorage);
  };
}

export function playUiSound(name:UiSoundName,opts:{volume?:number;pitch?:number;force?:boolean}={}){
  if(typeof window==='undefined')return;
  if(!opts.force&&!isUiSoundsEnabled())return;
  if(typeof document!=='undefined'&&document.visibilityState==='hidden')return;
  try{
    const AudioCtor=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!AudioCtor)return;
    audioCtx??=new AudioCtor();
    if(audioCtx.state==='suspended')void audioCtx.resume().catch(()=>{});
    const notes:readonly Note[]=SOUNDS[name];
    const when=audioCtx.currentTime+0.004;
    const volume=opts.volume??0.85;
    const bend=opts.pitch??1;
    for(const n of notes){
      const t0=when+(n.at??0)/1000;
      const t1=t0+n.ms/1000;
      const tg=n.glide?t0+n.glide/1000:t1;
      let src:AudioScheduledSourceNode;
      let head:AudioNode;
      if(n.noise){
        const s=audioCtx.createBufferSource();
        s.buffer=noiseBuffer(audioCtx);
        s.loop=true;
        const f=audioCtx.createBiquadFilter();
        f.type=n.noise;
        f.frequency.setValueAtTime(n.hz*bend,t0);
        if(n.to)f.frequency.exponentialRampToValueAtTime(n.to*bend,tg);
        if(n.q!==undefined)f.Q.value=n.q;
        s.connect(f);
        src=s;head=f;
      }else{
        const o=audioCtx.createOscillator();
        o.type=n.wave??'sine';
        o.frequency.setValueAtTime(n.hz*bend,t0);
        if(n.to)o.frequency.exponentialRampToValueAtTime(n.to*bend,tg);
        src=o;head=o;
      }
      const g=audioCtx.createGain();
      const atk=Math.min((n.atk??4)/1000,(n.ms/1000)*0.6);
      const peak=(n.gain??0.04)*volume;
      g.gain.setValueAtTime(0.0001,t0);
      if(n.lin)g.gain.linearRampToValueAtTime(peak,t0+atk);
      else g.gain.exponentialRampToValueAtTime(peak,t0+atk);
      g.gain.exponentialRampToValueAtTime(0.0001,t1);
      let tail:AudioNode=head;
      if(n.cut){
        const f=audioCtx.createBiquadFilter();
        f.type='lowpass';
        f.frequency.value=n.cut;
        head.connect(f);
        tail=f;
      }
      tail.connect(g).connect(audioCtx.destination);
      if(n.noise)(src as AudioBufferSourceNode).start(t0,Math.random()*1.2);
      else src.start(t0);
      src.stop(t1+0.02);
    }
  }catch{}
}
