// Lightweight global audio coordination bus across News TTS, Focus ambient noise,
// media viewer playback, workbench music widget, and Dudu speech replay.
export type AudioChannel='news-tts'|'dudu-speech'|'workbench-music'|'media-viewer'|'focus-noise';

const BUS_EVENT='deskflow-audio-claim';

export function claimAudioChannel(channel:AudioChannel,options?:{allowAmbient?:boolean}){
  if(typeof window==='undefined')return;
  window.dispatchEvent(new CustomEvent(BUS_EVENT,{detail:{channel,allowAmbient:!!options?.allowAmbient}}));
}

export function onAudioChannelConflict(myChannel:AudioChannel,pauseFn:()=>void,options?:{isAmbient?:boolean}){
  if(typeof window==='undefined')return ()=>{};
  const handler=(event:Event)=>{
    const detail=(event as CustomEvent<{channel:AudioChannel;allowAmbient?:boolean}>).detail;
    if(!detail||detail.channel===myChannel)return;
    if(options?.isAmbient&&detail.allowAmbient)return;
    pauseFn();
  };
  window.addEventListener(BUS_EVENT,handler);
  return ()=>window.removeEventListener(BUS_EVENT,handler);
}
